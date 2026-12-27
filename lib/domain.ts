import { z } from "zod";
export const zone = process.env.NEXT_PUBLIC_CARE_TZ || "Asia/Kolkata";
const clockFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: zone,
  dateStyle: "short",
  timeStyle: "short",
  hourCycle: "h23",
});
export const now = () => clockFormat.format(new Date());
export const today = () => now().slice(0, 10);
export const add = (day: string, n: number) =>
  new Date(Date.parse(day + "T00:00Z") + 86400000 * n)
    .toISOString()
    .slice(0, 10);
export const dateText = (
  day: string,
  opts: Intl.DateTimeFormatOptions = {
    weekday: "short",
    day: "numeric",
    month: "short",
  },
) =>
  new Date(day + "T00:00Z").toLocaleDateString("en-GB", {
    ...opts,
    timeZone: "UTC",
  });
export const hour = (t: string) =>
  (+t.slice(0, 2) % 12 || 12) +
  t.slice(2) +
  (+t.slice(0, 2) < 12 ? " am" : " pm");
export const money = (n: number) => "₹" + n.toLocaleString("en-IN");
export const statuses = [
  "Booked",
  "Checked in",
  "Completed",
  "No-show",
  "Cancelled",
] as const;
const field = z
  .string()
  .trim()
  .min(2)
  .max(55)
  .regex(/^[^\x00-\x1f]+$/);
const email = z.string().trim().toLowerCase().email().max(100);
const person = z.object({ name: field, email });
const key = z.string().min(1).max(64);
const day = z.iso.date();
const time = z.string().regex(/^([01]\d|2[0-3]):(00|30)$/);
const doctor = z.object({
  name: field,
  dept: key,
  photo: z.number().int().min(0).max(11),
  qualification: field,
  languages: field,
  fee: z.number().int().min(0).max(99999),
  location: field,
  start: time,
  end: time,
  pause: time,
  resume: time,
  active: z.boolean(),
});
const dept = z.object({
  name: field,
  art: z.number().int().min(0).max(7),
  description: z.string().trim().min(3).max(170),
});
const slot = { day, time, doctor: key };
const id = z.string().trim().toUpperCase().max(64);
const secret = z.string().min(1).max(128);
export const schema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("view") }),
  z.object({ op: z.literal("logout") }),
  z.object({
    op: z.literal("register"),
    ...person.shape,
    password: secret.min(10).optional(),
  }),
  z.object({ op: z.literal("login"), email, password: secret }),
  z.object({ op: z.literal("admin"), password: secret }),
  z.object({ op: z.literal("patient"), id: key.optional(), ...person.shape }),
  z.object({ op: z.literal("doctor"), id: key.optional(), ...doctor.shape }),
  z.object({ op: z.literal("department"), id: key.optional(), ...dept.shape }),
  z.object({ op: z.literal("lookup"), id }),
  z.object({ op: z.literal("export"), id }),
  z.object({ op: z.literal("book"), patient: key, ...slot }),
  z.object({ op: z.literal("move"), id, ...slot }),
  z.object({ op: z.literal("status"), id, status: z.enum(statuses) }),
]);
export type Action = z.infer<typeof schema>;
export const envelope = z.object({ action: schema, request: z.uuid() });
export type Message = z.infer<typeof envelope>;
export type Doctor = z.infer<typeof doctor> & { id: string };
export type Dept = z.infer<typeof dept> & { id: string };
export type Patient = z.infer<typeof person> & { id: string };
export type Visit = {
  id: string;
  doctor: string;
  patient: string;
  day: string;
  time: string;
  status: (typeof statuses)[number];
  fee: number;
};
export type State = {
  version: 1;
  doctors: Doctor[];
  departments: Dept[];
  patients: Patient[];
  visits: Visit[];
  receipts: { key: string; actor: string; op: string; id: string }[];
  sessions: { digest: string; actor: string; expires: number }[];
  passwords: Record<string, string>;
};
export type View = {
  doctors: Doctor[];
  departments: Dept[];
  me?: Patient;
  roster?: Patient[];
  visits: Visit[];
  busy: string[];
  result?: string;
};
export class Problem extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function fail(code: string, msg: string, status = 400): never {
  throw new Problem(code, msg, status);
}
export const parse = (input: unknown) => {
  const x = envelope.safeParse(input);
  if (!x.success)
    fail(
      "INVALID_INPUT",
      "Check your details, date and time. Use a valid email and complete all required fields.",
    );
  return x.data;
};
export function byId<T extends { id: string }>(list: T[], id: string) {
  return (
    list.find((x) => x.id === id) ??
    fail(
      "UNKNOWN_RECORD",
      "This record could not be found. Refresh and try again.",
      404,
    )
  );
}
export function reference() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return (
    "CARE-" +
    Array.from(
      crypto.getRandomValues(new Uint8Array(8)),
      (n) => chars[n % 32],
    ).join("")
  );
}
export function times(d: Doctor) {
  const out: string[] = [];
  for (let i = 0; i < 48; i++) {
    const t =
      String(Math.floor(i / 2)).padStart(2, "0") + (i % 2 ? ":30" : ":00");
    if (d.active && t >= d.start && t < d.end && (t < d.pause || t >= d.resume))
      out.push(t);
  }
  return out;
}
export const stamp = (v: Pick<Visit, "day" | "time">) => v.day + " " + v.time;
export const taken = (v: Pick<Visit, "day" | "time" | "doctor">) =>
  v.doctor + " " + stamp(v);
export function available(
  view: View,
  d: Doctor,
  day: string,
  patient?: string,
) {
  if (day < today() || day > add(today(), 60)) return [];
  const blocked = new Set(view.busy);
  return times(d).filter(
    (time) =>
      day + " " + time > now() &&
      !blocked.has(taken({ doctor: d.id, day, time })) &&
      !view.visits.some(
        (v) =>
          v.patient === patient &&
          v.status !== "Cancelled" &&
          v.day === day &&
          v.time === time,
      ),
  );
}
export function nearest(
  view: View,
  d: Doctor,
  day = today(),
  patient?: string,
) {
  for (
    let i = day < today() ? today() : day;
    i <= add(today(), 60);
    i = add(i, 1)
  ) {
    const time = available(view, d, i, patient)[0];
    if (time) return { day: i, time };
  }
}
export function lookup(s: State, actor: string, id: string) {
  if (!/^CARE-[A-Z0-9]{8}$/.test(id))
    fail("INVALID_ID", "Use CARE- followed by eight letters or digits.");
  return (
    s.visits.find(
      (v) => v.id === id && (actor === "staff" || actor === v.patient),
    ) ??
    fail(
      "NOT_FOUND",
      "No appointment with this ID was found for this account.",
      404,
    )
  );
}
export function project(s: State, actor: string, result?: string): View {
  const staff = actor === "staff";
  return {
    doctors: s.doctors,
    departments: s.departments,
    me: s.patients.find((p) => p.id === actor),
    roster: staff ? s.patients : undefined,
    visits: s.visits.filter((v) => staff || v.patient === actor),
    busy: s.visits
      .filter((v) => v.day >= today() && v.status !== "Cancelled")
      .map(taken),
    result,
  };
}
export function register(s: State, p: Omit<Patient, "id">) {
  if (s.patients.some((x) => x.email === p.email))
    fail(
      "DUPLICATE_PATIENT",
      "This email is already registered. Use another fictional address or sign in.",
      409,
    );
  const id = crypto.randomUUID();
  s.patients.push({ id, name: p.name, email: p.email });
  return id;
}
export const reading = (a: Action) =>
  ["view", "lookup", "export"].includes(a.op);
// Mutate only an isolated transactional snapshot. Discard on any exception.
export function apply(
  s: State,
  actor: string,
  { action: a, request }: Message,
): View {
  if (a.op === "view") return project(s, actor);
  const staff = actor === "staff";
  if (!staff && !s.patients.some((p) => p.id === actor))
    fail("SIGN_IN", "Sign in again to continue.", 401);
  if (a.op === "lookup" || a.op === "export")
    return project(s, actor, lookup(s, actor, a.id).id);
  const denied = () =>
    fail("FORBIDDEN", "You do not have permission for this action.", 403);
  const old = s.receipts.find((r) => r.actor === actor && r.key === request);
  if (old) {
    if (old.op !== a.op) fail("REUSED_KEY", "Please start a new request.", 409);
    return project(s, actor, old.id);
  }
  let result = "";
  if (a.op === "book" || a.op === "move") {
    const prior = a.op === "move" ? lookup(s, actor, a.id) : undefined;
    const patient = a.op === "book" ? a.patient : prior!.patient;
    if (!staff && patient !== actor) denied();
    byId(s.patients, patient);
    if (prior && (prior.status !== "Booked" || stamp(prior) <= now()))
      fail("CANNOT_MOVE", "Only upcoming bookings can be moved.", 409);
    const d = byId(s.doctors, a.doctor);
    if (stamp(a) <= now())
      fail("PAST_SLOT", "This time has passed. Choose a later visit.", 409);
    if (a.day > add(today(), 60) || !times(d).includes(a.time))
      fail(
        "OUT_OF_HOURS",
        "Select an available half-hour within the next 60 days.",
        409,
      );
    const overlaps = s.visits.filter(
      (v) => v !== prior && v.status !== "Cancelled" && stamp(v) === stamp(a),
    );
    if (overlaps.some((v) => v.doctor === a.doctor))
      fail(
        "SLOT_TAKEN",
        "That time was just taken. Choose another available time.",
        409,
      );
    if (overlaps.some((v) => v.patient === patient))
      fail(
        "PATIENT_BUSY",
        "This patient already has a visit then. Choose another time.",
        409,
      );
    result = prior?.id || reference();
    while (!prior && s.visits.some((v) => v.id === result))
      result = reference();
    const v: Visit = {
      id: result,
      patient,
      doctor: a.doctor,
      day: a.day,
      time: a.time,
      status: "Booked",
      fee: d.fee,
    };
    if (prior) Object.assign(prior, v);
    else s.visits.push(v);
  } else if (a.op === "status") {
    const v = lookup(s, actor, a.id);
    if (a.status !== "Cancelled" && !staff) denied();
    const valid =
      (v.status === "Booked" &&
        ((a.status === "Cancelled" && (staff || stamp(v) > now())) ||
          (a.status === "Checked in" && v.day === today()) ||
          (a.status === "No-show" && stamp(v) <= now()))) ||
      (v.status === "Checked in" && a.status === "Completed");
    if (!valid)
      fail(
        "INVALID_STATUS",
        "This change is unavailable. Check the visit date and current status.",
        409,
      );
    v.status = a.status;
    result = v.id;
  } else if (a.op === "patient") {
    if (!staff && a.id !== actor) denied();
    if (a.id) {
      const p = byId(s.patients, a.id);
      if (s.patients.some((x) => x !== p && x.email === a.email))
        fail(
          "DUPLICATE_PATIENT",
          "Another patient already uses that address.",
          409,
        );
      Object.assign(p, { name: a.name, email: a.email });
      result = p.id;
    } else result = register(s, a);
  } else if (a.op === "doctor") {
    if (!staff) denied();
    const { op, id, ...data } = a;
    byId(s.departments, a.dept);
    if (!(
      a.start <= a.pause &&
      a.pause <= a.resume &&
      a.resume <= a.end &&
      times({ ...data, id: "", active: true }).length
    ))
      fail(
        "BAD_HOURS",
        "Keep the break within working hours and leave at least one slot.",
      );
    if (
      id &&
      s.visits.some(
        (v) =>
          v.doctor === id &&
          stamp(v) > now() &&
          v.status === "Booked" &&
          !times({ ...data, id }).includes(v.time),
      )
    )
      fail(
        "ACTIVE_VISITS",
        "Move or cancel affected upcoming visits first.",
        409,
      );
    result = id || crypto.randomUUID();
    if (id) Object.assign(byId(s.doctors, id), data);
    else s.doctors.push({ ...data, id: result });
  } else if (a.op === "department") {
    if (!staff) denied();
    const { id, op, ...data } = a;
    if (
      s.departments.some(
        (x) => x.id !== id && x.name.toLowerCase() === a.name.toLowerCase(),
      )
    )
      fail("DUPLICATE_DEPARTMENT", "This department already exists.", 409);
    result = id || crypto.randomUUID();
    if (id) Object.assign(byId(s.departments, id), data);
    else s.departments.push({ ...data, id: result });
  } else denied();
  s.receipts.push({ key: request, actor, op: a.op, id: result });
  return project(s, actor, result);
}
export function bounded(s: State) {
  const json = JSON.stringify(s);
  if (new TextEncoder().encode(json).length > 2_000_000)
    fail(
      "CAPACITY",
      "The academic store is full. Contact the demo owner.",
      507,
    );
  return json;
}
