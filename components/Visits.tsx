import { useState, useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Download,
  CalendarPlus,
  Printer,
  ScanLine,
  Check,
} from "lucide-react";
import {
  Patient,
  Doctor,
  Visit,
  dateText,
  hour,
  money,
  zone,
  stamp,
  now,
  today,
} from "../lib/domain";
import { useCare, Logo, nameOf, Face, Empty, readForm } from "./ui";
export function Pass({
  d,
  day,
  time,
  person,
  visit,
}: {
  d: Doctor;
  day: string;
  time?: string;
  person?: Patient;
  visit?: Visit;
}) {
  const { v, notify } = useCare(),
    [qr, image] = useState("");
  const id = visit?.id;
  useEffect(() => {
    if (id)
      import("qrcode")
        .then((q) => q.toDataURL(id, { width: 240, margin: 3 }))
        .then(image)
        .catch(() => notify("QR unavailable · Use the reference instead"));
  }, [id]);
  return (
    <aside className="pass">
      <div className="spread">
        <Logo />
        <span>{visit?.status || "Draft"}</span>
      </div>
      <hr />
      <small>Appointment pass</small>
      <h3>{d.name}</h3>
      <p>{nameOf(v.departments, d.dept)}</p>
      <div className="details">
        {[
          [
            "Date",
            dateText(day, { day: "numeric", month: "short", year: "numeric" }),
          ],
          ["Time", time ? hour(time) : "Select time"],
          ["Location", d.location],
          ["Consultation", money(visit?.fee ?? d.fee)],
        ].map(([label, val]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{val}</strong>
          </div>
        ))}
      </div>
      <small>Patient</small>
      <strong>{person?.name || "Pending"}</strong>
      <p>{zone} · 30 minutes</p>
      <div className="stub">
        {id ? (
          <div className="spread">
            <div>
              <small>Appointment ID</small>
              <button
                aria-label="Copy ID"
                onClick={() =>
                  navigator.clipboard
                    .writeText(id)
                    .then(() => notify("ID copied"))
                    .catch(() => notify("Select and copy " + id))
                }
              >
                {id} <Copy />
              </button>
            </div>
            {qr && <img src={qr} alt={"Reference " + id} />}
          </div>
        ) : (
          <small>ID and QR appear after confirmation</small>
        )}
      </div>
    </aside>
  );
}
export function PassPage({ id }: { id: string }) {
  const { v, staff, go, run, open, start, notify, busy } = useCare();
  const a = v.visits.find((x) => x.id === id),
    d = v.doctors.find((x) => x.id === a?.doctor),
    p = v.me || v.roster?.find((x) => x.id === a?.patient);
  const [working, lock] = useState(false);
  if (!a || !p || !d)
    return (
      <Empty>
        Visit unavailable.{" "}
        <button onClick={() => open({ kind: "lookup" })}>Look up an ID</button>
      </Empty>
    );
  async function download(kind: "pdf" | "ics") {
    lock(true);
    try {
      const fresh = await run({ op: "export", id });
      if (!fresh) return;
      const visit = fresh.visits.find((x) => x.id === id)!,
        doc = fresh.doctors.find((x) => x.id === visit.doctor)!;
      const mod = await import("../lib/export");
      await mod.save(kind, {
        visit,
        doc,
        dept: nameOf(fresh.departments, doc.dept),
        patient: fresh.me?.name || nameOf(fresh.roster || [], visit.patient),
      });
    } catch {
      notify("Export failed · Refresh and try again");
    } finally {
      lock(false);
    }
  }
  const booked = a.status === "Booked",
    future = stamp(a) > now();
  return (
    <section className="wrap section receipt">
      <button className="link" onClick={() => go(staff ? "staff" : "visits")}>
        <ArrowLeft />
        {staff ? "Hospital dashboard" : "My appointments"}
      </button>
      <div className="columns">
        <div>
          <div className="kicker">{a.status}</div>
          <h2>{booked ? "Appointment confirmed" : a.status}</h2>
          <p>
            {p.name} · {dateText(a.day, { dateStyle: "long" })} at{" "}
            {hour(a.time)}
          </p>
          <div className="actions">
            <button
              className="btn"
              disabled={working || busy}
              onClick={() => download("pdf")}
            >
              <Download />
              Download PDF
            </button>
            {booked && (
              <button
                className="btn secondary"
                disabled={working || busy}
                onClick={() => download("ics")}
              >
                <CalendarPlus />
                Add to calendar
              </button>
            )}
            <button
              className="round"
              aria-label="Print pass"
              onClick={async () => {
                if (await run({ op: "export", id })) window.print();
              }}
            >
              <Printer />
            </button>
          </div>
          <hr />
          <div className="actions">
            {staff && booked && a.day === today() && (
              <button
                disabled={busy}
                className="btn"
                onClick={() => run({ op: "status", id, status: "Checked in" })}
              >
                <Check />
                Check in
              </button>
            )}
            {staff && booked && !future && (
              <button
                disabled={busy}
                className="btn secondary"
                onClick={() => run({ op: "status", id, status: "No-show" })}
              >
                Mark no-show
              </button>
            )}
            {staff && a.status === "Checked in" && (
              <button
                disabled={busy}
                className="btn"
                onClick={() => run({ op: "status", id, status: "Completed" })}
              >
                Mark completed
              </button>
            )}
            {booked && future && (
              <button
                className="btn secondary"
                onClick={() =>
                  start({ doc: d.id, patient: p.id, day: a.day, move: id })
                }
              >
                Reschedule
              </button>
            )}
            {booked && (future || staff) && (
              <button
                className="link red"
                onClick={() => open({ kind: "cancel", id })}
              >
                Cancel appointment
              </button>
            )}
          </div>
          <p>
            Use your ID or QR to check the latest status. No payment is
            collected.
          </p>
        </div>
        <Pass visit={a} d={d} person={p} day={a.day} time={a.time} />
      </div>
    </section>
  );
}
export function Lookup() {
  const { run, go, busy } = useCare(),
    [value, write] = useState(""),
    [issue, error] = useState("");
  async function find(id: string) {
    const r = await run({ op: "lookup", id });
    if (r) go("pass/" + r.result);
  }
  async function decode(file: File) {
    try {
      const pic = await createImageBitmap(file),
        canvas = document.createElement("canvas"),
        ctx = canvas.getContext("2d")!;
      const scale = Math.min(1, 2400 / Math.max(pic.width, pic.height));
      canvas.width = pic.width * scale;
      canvas.height = pic.height * scale;
      ctx.drawImage(pic, 0, 0, canvas.width, canvas.height);
      pic.close();
      const scan = (await import("jsqr")).default(
        ctx.getImageData(0, 0, canvas.width, canvas.height).data,
        canvas.width,
        canvas.height,
      );
      if (!scan) throw Error();
      error("");
      write(scan.data);
      await find(scan.data);
    } catch {
      error("QR_UNREADABLE · Use a clearer photo or enter the ID below.");
    }
  }
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        find(readForm(e.currentTarget).id);
      }}
    >
      <label>
        Scan a QR photo
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) decode(f);
          }}
        />
      </label>
      {issue && <p role="alert">{issue}</p>}
      <label>
        Appointment ID
        <input
          required
          name="id"
          placeholder="CARE-8K4M2X7Q"
          value={value}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <button disabled={busy} className="btn">
        Look up appointment
      </button>
    </form>
  );
}
export function Agenda({ list }: { list: Visit[] }) {
  const { v, staff, go } = useCare();
  return list.length ? (
    <div className="agenda">
      {list.map((a) => {
        const d = v.doctors.find((x) => x.id === a.doctor)!;
        return (
          <button key={a.id} onClick={() => go("pass/" + a.id)}>
            <span>
              {dateText(a.day)}
              <b>{hour(a.time)}</b>
            </span>
            <Face d={d} />
            <span>
              <b>{staff ? nameOf(v.roster!, a.patient) : d.name}</b>
              {staff ? d.name : nameOf(v.departments, d.dept)} · {a.id}
            </span>
            <small className={"status " + a.status.split(" ")[0]}>
              {a.status}
            </small>
            <ArrowRight />
          </button>
        );
      })}
    </div>
  ) : (
    <Empty>No appointments here yet.</Empty>
  );
}
export function Visits() {
  const { v, start, open } = useCare(),
    [past, tab] = useState(false);
  const list = v.visits
    .filter(
      (a) =>
        (a.status === "Cancelled" ||
          a.status === "Completed" ||
          a.status === "No-show" ||
          stamp(a) <= now()) === past,
    )
    .sort((a, b) => (past ? -1 : 1) * stamp(a).localeCompare(stamp(b)));
  return (
    <section className="wrap section">
      <div className="spread">
        <h2>My appointments</h2>
        <button className="btn" onClick={() => start()}>
          Book an appointment <ArrowRight />
        </button>
      </div>
      <p>
        {v.me?.name} · {zone}
      </p>
      <div className="spread">
        <div className="tabs">
          {["Upcoming", "History"].map((s, i) => (
            <button
              key={s}
              aria-pressed={past === !!i}
              onClick={() => tab(!!i)}
            >
              {s}
            </button>
          ))}
        </div>
        <button className="link" onClick={() => open({ kind: "lookup" })}>
          <ScanLine />
          ID lookup
        </button>
      </div>
      <Agenda list={list} />
    </section>
  );
}
