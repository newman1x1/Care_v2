import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import {
  apply,
  parse,
  State,
  Action,
  add,
  today,
  Problem,
  project,
  available,
  byId,
} from "../lib/domain";
import { seed } from "../lib/seed";
import { local } from "../lib/local";
import { execute, Store } from "../lib/shared";
import { ics } from "../lib/export";
const msg = (action: Action) => parse({ action, request: crypto.randomUUID() });
const slot = { time: "10:00", day: add(today(), 21), doctor: "d0" };
const book = (patient = "p0") => msg({ op: "book", patient, ...slot });
const code = (c: string) => (e: unknown) =>
  e instanceof Problem && e.code === c;
test("seed and visibility", () => {
  const s = seed();
  assert.deepEqual(
    [s.doctors.length, s.departments.length, s.patients.length],
    [12, 8, 30],
  );
  assert.equal(project(s, "").visits.length, 0);
  assert.ok(project(s, "p0").visits.every((x) => x.patient === "p0"));
  assert.equal(project(s, "p0").roster, undefined);
  assert.equal(project(s, "staff").roster?.length, 30);
  assert.equal(new Set(s.visits.map((x) => x.id)).size, s.visits.length);
});
test("schema, IDs, time and permission exceptions", () => {
  const s = seed(),
    run = (a: Action) => apply(s, "p0", msg(a));
  assert.throws(() => parse({ action: { op: "book" } }), code("INVALID_INPUT"));
  assert.throws(() => run({ op: "lookup", id: "xx" }), code("INVALID_ID"));
  assert.throws(
    () => run({ op: "lookup", id: "CARE-00000000" }),
    code("NOT_FOUND"),
  );
  assert.throws(
    () =>
      run({ op: "export", id: s.visits.find((x) => x.patient !== "p0")!.id }),
    code("NOT_FOUND"),
  );
  assert.throws(() => apply(s, "", book()), code("SIGN_IN"));
  assert.throws(() => apply(s, "p0", book("p1")), code("FORBIDDEN"));
  for (const [time, reason] of [
    ["13:00", "OUT_OF_HOURS"],
    ["18:00", "OUT_OF_HOURS"],
    ["11:17", "INVALID_INPUT"],
  ])
    assert.throws(
      () => run({ op: "book", patient: "p0", ...slot, time }),
      code(reason),
    );
  assert.throws(
    () => run({ op: "book", patient: "p0", ...slot, day: add(today(), -1) }),
    code("PAST_SLOT"),
  );
  assert.throws(
    () => run({ op: "book", patient: "p0", ...slot, doctor: "missing" }),
    code("UNKNOWN_RECORD"),
  );
});
test("idempotence, overlaps, reschedule rollback and release", () => {
  const s = seed(),
    one = book(),
    id = apply(s, "p0", one).result!;
  assert.equal(apply(s, "p0", one).result, id);
  assert.throws(() => apply(s, "p1", book("p1")), code("SLOT_TAKEN"));
  assert.throws(
    () =>
      apply(s, "p0", msg({ op: "book", patient: "p0", ...slot, doctor: "d1" })),
    code("PATIENT_BUSY"),
  );
  const other = apply(
    s,
    "p1",
    msg({ op: "book", patient: "p1", ...slot, time: "11:00" }),
  ).result!;
  assert.throws(
    () => apply(s, "p0", msg({ op: "move", id, ...slot, time: "11:00" })),
    code("SLOT_TAKEN"),
  );
  assert.equal(byId(s.visits, id).time, slot.time);
  assert.throws(
    () => apply(s, "p0", msg({ op: "status", id, status: "Completed" })),
    code("FORBIDDEN"),
  );
  assert.throws(
    () => apply(s, "staff", msg({ op: "status", id, status: "Checked in" })),
    code("INVALID_STATUS"),
  );
  apply(s, "staff", msg({ op: "status", id: other, status: "Cancelled" }));
  apply(s, "p0", msg({ op: "move", id, ...slot, time: "11:00" }));
  assert.ok(
    available(project(s, "p0"), s.doctors[0], slot.day).includes("10:00"),
  );
  apply(s, "p0", msg({ op: "status", id, status: "Cancelled" }));
  assert.equal(
    apply(s, "p0", msg({ op: "lookup", id })).visits.find((x) => x.id === id)
      ?.status,
    "Cancelled",
  );
  assert.throws(
    () => apply(s, "p0", msg({ op: "status", id, status: "Cancelled" })),
    code("INVALID_STATUS"),
  );
});
test("atomic IndexedDB transactions across independent connections", async () => {
  const results = await Promise.allSettled([
    local("p0", book()),
    local("p1", book("p1")),
  ]);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(
    (results.find((x) => x.status === "rejected") as PromiseRejectedResult)
      .reason.code,
    "SLOT_TAKEN",
  );
  const a = msg({ op: "register", name: "Jai Roy", email: "jai@example.test" });
  await local("", a);
  await assert.rejects(local("", a), code("DUPLICATE_PATIENT"));
});
class Memory implements Store {
  json = "";
  rev = 0;
  conflicts = 0;
  async read() {
    return this.json
      ? { state: JSON.parse(this.json) as State, etag: String(this.rev) }
      : null;
  }
  async create(body: string) {
    if (!this.json) {
      this.json = body;
      this.rev++;
    }
  }
  async replace(body: string, etag: string) {
    if (etag !== String(this.rev)) {
      this.conflicts++;
      return false;
    }
    this.json = body;
    this.rev++;
    return true;
  }
}
test("private-store simulation, concurrent seed, server sessions, CAS and expiry", async () => {
  const m = new Memory(),
    view = msg({ op: "view" });
  await Promise.all([execute(m, view), execute(m, view)]);
  assert.equal(m.rev, 1);
  const password = crypto.randomUUID(),
    email = "guest@care.test";
  const a = await execute(
    m,
    msg({ op: "register", name: "Guest Patient", email, password }),
  );
  assert.ok(a.token && !m.json.includes(password) && !m.json.includes(a.token));
  await assert.rejects(
    execute(m, msg({ op: "register", name: "Guest Patient", email, password })),
    code("DUPLICATE_PATIENT"),
  );
  const b = await execute(
    m,
    msg({
      op: "register",
      name: "Second Patient",
      email: "second@care.test",
      password,
    }),
  );
  const results = await Promise.allSettled([
    execute(m, book(a.view.me!.id), a.token),
    execute(m, book(b.view.me!.id), b.token),
  ]);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(m.conflicts, 1);
  assert.equal(
    (results.find((x) => x.status === "rejected") as PromiseRejectedResult)
      .reason.code,
    "SLOT_TAKEN",
  );
  const record = (await m.read())!.state.visits.at(-1)!;
  await assert.rejects(
    execute(
      m,
      msg({ op: "export", id: record.id }),
      record.patient === a.view.me?.id ? b.token : a.token,
    ),
    code("NOT_FOUND"),
  );
  await assert.rejects(
    execute(
      m,
      msg({ op: "department", name: "New", description: "Testing", art: 1 }),
      a.token,
    ),
    code("FORBIDDEN"),
  );
  delete process.env.CARE_ADMIN_PASSWORD;
  await assert.rejects(
    execute(m, msg({ op: "admin", password })),
    code("STAFF_DISABLED"),
  );
  process.env.CARE_ADMIN_PASSWORD = password;
  const staff = await execute(m, msg({ op: "admin", password }));
  assert.equal(staff.view.roster?.length, 32);
  await execute(m, msg({ op: "logout" }), a.token);
  await assert.rejects(execute(m, book(), a.token), code("SIGN_IN"));
  const login = await execute(m, msg({ op: "login", email, password }));
  assert.equal(login.view.me?.email, email);
  const s = (await m.read())!.state;
  s.sessions.forEach((x) => (x.expires = 0));
  m.json = JSON.stringify(s);
  await assert.rejects(execute(m, book(), login.token), code("SIGN_IN"));
  m.replace = async () => false;
  await assert.rejects(execute(m, msg({ op: "logout" })), code("CONFLICT"));
});
test("calendar uses UTC, local duration and opaque reference", () => {
  const s = seed(),
    id = apply(s, "p0", book()).result!;
  const text = ics({
    visit: byId(s.visits, id),
    doc: s.doctors[0],
    dept: "Cardiology",
    patient: "Hidden",
  });
  assert.ok(text.includes(id) && !text.includes("Hidden"));
  if (!process.env.NEXT_PUBLIC_CARE_TZ)
    assert.ok(text.includes("T043000Z") && text.includes("T050000Z"));
});
