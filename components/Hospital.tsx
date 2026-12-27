import { useState } from "react";
import {
  ScanLine,
  Plus,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Search,
} from "lucide-react";
import {
  Doctor,
  Visit,
  Action,
  add,
  today,
  stamp,
  dateText,
  times,
  hour,
  zone,
} from "../lib/domain";
import { useCare, nameOf, PersonFields, readForm, Face, Empty } from "./ui";
import { Agenda } from "./Visits";
function Activity({ list, docs }: { list: Visit[]; docs: Doctor[] }) {
  const cancelled = list.filter((x) => x.status === "Cancelled").length;
  const slots = docs.flatMap(times);
  const hours = Array.from(
    new Set([...slots, ...list.map((x) => x.time)].map((t) => t.slice(0, 2))),
  ).sort();
  return (
    <div className="activity">
      <h3>Today’s activity</h3>
      <p>
        {list.length - cancelled} visits · {slots.length} slots · {cancelled}{" "}
        cancelled
      </p>
      <div className="chart">
        {hours.map((h) => {
          const count = list.filter(
              (x) => x.status !== "Cancelled" && x.time.startsWith(h),
            ).length,
            cap = slots.filter((x) => x.startsWith(h)).length,
            lost = list.filter(
              (x) => x.status === "Cancelled" && x.time.startsWith(h),
            ).length;
          return (
            <div
              key={h}
              title={
                hour(h + ":00") +
                " · " +
                count +
                " visits / " +
                cap +
                " slots · " +
                lost +
                " cancellations"
              }
            >
              <small>
                {count}/{cap}
              </small>
              <div className="track">
                <i
                  style={{
                    width: (100 * count) / Math.max(1, cap, count) + "%",
                  }}
                />
              </div>
              <small>
                {h}h · {lost} cancelled
              </small>
            </div>
          );
        })}
      </div>
    </div>
  );
}
export function HospitalDesk({ tab }: { tab: string }) {
  const { v, go, start, open } = useCare(),
    [day, date] = useState(today()),
    [mode, range] = useState("Day"),
    [q, search] = useState(""),
    [doc, filter] = useState("");
  const queue = tab === "Queue",
    schedule = tab === "Schedule" || queue,
    first =
      mode === "Month"
        ? day.slice(0, 8) + "01"
        : mode === "Week"
          ? add(day, -((new Date(day).getUTCDay() + 6) % 7))
          : day;
  const days =
    mode === "Month"
      ? +add(add(first, 32).slice(0, 8) + "01", -1).slice(-2)
      : mode === "Week"
        ? 7
        : 1;
  const matches = (s: string) =>
    s.toLowerCase().includes(q.trim().toLowerCase());
  const visits = v.visits.filter((a) => !doc || a.doctor === doc);
  const list = visits
    .filter((a) =>
      matches(
        [
          a.id,
          a.status,
          nameOf(v.doctors, a.doctor),
          nameOf(v.roster!, a.patient),
        ].join(" "),
      ),
    )
    .sort((a, b) => stamp(a).localeCompare(stamp(b)));
  const activeDay = queue ? today() : day;
  const agenda = list.filter(
    (a) =>
      (q && !queue) ||
      (a.day === activeDay &&
        (!queue || ["Checked in", "Booked"].includes(a.status))),
  );
  const kind =
    tab === "Doctors"
      ? "doctor"
      : tab === "Departments"
        ? "department"
        : "patient";
  const records =
    kind === "patient"
      ? v.roster!
      : kind === "doctor"
        ? v.doctors
        : v.departments;
  return (
    <section className="wrap section">
      <div className="kicker">Hospital staff · {zone}</div>
      <div className="spread">
        <h2>Hospital dashboard</h2>
        <div className="actions">
          <button
            className="btn secondary"
            onClick={() => open({ kind: "lookup" })}
          >
            <ScanLine />
            Check in by ID
          </button>
          <button className="btn" onClick={() => start()}>
            <Plus />
            New booking
          </button>
        </div>
      </div>
      <div className="tabs">
        {["Schedule", "Queue", "Patients", "Doctors", "Departments"].map(
          (x) => (
            <button
              key={x}
              aria-pressed={x === tab}
              onClick={() => {
                search("");
                filter("");
                go("staff/" + x);
              }}
            >
              {x}
            </button>
          ),
        )}
      </div>
      <div className="toolbar">
        <label className="search">
          <Search />
          <input
            aria-label="Search"
            placeholder={
              schedule
                ? "Search ID, status, patient or doctor"
                : "Search " + tab.toLowerCase()
            }
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {schedule ? (
          <select
            aria-label="Filter by doctor"
            value={doc}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">All doctors</option>
            {v.doctors.map((d) => (
              <option value={d.id} key={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        ) : (
          <button className="btn" onClick={() => open({ kind })}>
            <Plus />
            {kind === "patient" ? "Register patient" : "Add " + kind}
          </button>
        )}
      </div>
      {schedule ? (
        <>
          <div className="desk">
            <div>
              {!queue && !q && (
                <>
                  <div className="spread">
                    <div className="tabs">
                      {["Day", "Week", "Month"].map((x) => (
                        <button
                          key={x}
                          aria-pressed={mode === x}
                          onClick={() => range(x)}
                        >
                          {x}
                        </button>
                      ))}
                    </div>
                    <div className="row">
                      <button
                        aria-label="Previous period"
                        onClick={() =>
                          date(add(first, mode === "Month" ? -1 : -days))
                        }
                      >
                        <ChevronLeft />
                      </button>
                      <input
                        aria-label="Schedule date"
                        type="date"
                        value={day}
                        onChange={(e) => {
                          if (e.target.value) date(e.target.value);
                        }}
                      />
                      <button
                        aria-label="Next period"
                        onClick={() => date(add(first, days))}
                      >
                        <ChevronRight />
                      </button>
                    </div>
                  </div>
                  {days > 1 && (
                    <div className="calendar">
                      {"Mon Tue Wed Thu Fri Sat Sun".split(" ").map((w) => (
                        <small key={w}>{w}</small>
                      ))}
                      {Array.from({ length: days }, (_, i) =>
                        add(first, i),
                      ).map((x) => (
                        <button
                          style={
                            x === first
                              ? {
                                  gridColumnStart:
                                    ((new Date(x).getUTCDay() + 6) % 7) + 1,
                                }
                              : {}
                          }
                          key={x}
                          aria-pressed={day === x}
                          onClick={() => date(x)}
                        >
                          {+x.slice(-2)}
                          <small>
                            {
                              list.filter(
                                (a) => a.day === x && a.status !== "Cancelled",
                              ).length
                            }{" "}
                            visits
                          </small>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
              <h3>
                {q && !queue
                  ? "Search results"
                  : dateText(activeDay, { dateStyle: "full" })}{" "}
                · {agenda.length}
              </h3>
              <Agenda list={agenda} />
            </div>
            <Activity
              list={visits.filter((x) => x.day === today())}
              docs={v.doctors.filter((d) => !doc || doc === d.id)}
            />
          </div>
        </>
      ) : (
        <div className="agenda">
          {records
            .filter((x) =>
              matches(x.name + ("email" in x ? " " + x.email : "")),
            )
            .map((x) => (
              <div className="spread" key={x.id}>
                <div className="row">
                  {"photo" in x && <Face d={x} />}
                  <span>
                    <b>{x.name}</b>
                    {"email" in x
                      ? x.email
                      : "art" in x
                        ? x.description
                        : nameOf(v.departments, x.dept) +
                          " · " +
                          x.start +
                          "–" +
                          x.end +
                          (x.active ? "" : " · Inactive")}
                  </span>
                </div>
                <div className="row">
                  {kind === "patient" && (
                    <button
                      className="link"
                      onClick={() => start({ patient: x.id })}
                    >
                      Book
                    </button>
                  )}
                  <button
                    aria-label={"Edit " + x.name}
                    className="round"
                    onClick={() => open({ kind, id: x.id })}
                  >
                    <Pencil />
                  </button>
                </div>
              </div>
            ))}
          {!records.some((x) =>
            matches(x.name + ("email" in x ? " " + x.email : "")),
          ) && <Empty>No matching records.</Empty>}
        </div>
      )}
    </section>
  );
}
export function Edit({
  kind,
  id,
}: {
  kind: "doctor" | "patient" | "department";
  id?: string;
}) {
  const { v, run, busy, open, notify } = useCare();
  const d = v.doctors.find((x) => x.id === id),
    dep = v.departments.find((x) => x.id === id),
    p = v.me || v.roster?.find((x) => x.id === id);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const x = readForm(e.currentTarget);
        const a: Action =
          kind === "patient"
            ? { op: kind, id, name: x.name, email: x.email }
            : kind === "department"
              ? {
                  op: kind,
                  id,
                  name: x.name,
                  art: +x.art,
                  description: x.description,
                }
              : {
                  op: kind,
                  id,
                  name: x.name,
                  dept: x.dept,
                  qualification: x.qualification,
                  languages: x.languages,
                  location: x.location,
                  fee: +x.fee,
                  photo: +x.photo,
                  start: x.start,
                  end: x.end,
                  pause: x.pause,
                  resume: x.resume,
                  active: !!x.active,
                };
        if (await run(a)) {
          open(null);
          notify("Details saved");
        }
      }}
    >
      {kind === "patient" ? (
        <PersonFields p={p} />
      ) : (
        <>
          <label>
            Name
            <input
              name="name"
              minLength={2}
              maxLength={55}
              defaultValue={d?.name || dep?.name}
              required
            />
          </label>
          {kind === "department" ? (
            <>
              <label>
                Description
                <textarea
                  name="description"
                  minLength={3}
                  maxLength={170}
                  defaultValue={dep?.description}
                  required
                />
              </label>
              <label>
                Atlas image
                <select name="art" defaultValue={dep?.art}>
                  {[
                    "Stethoscope",
                    "Brain",
                    "Knee",
                    "Dermatoscope",
                    "Pacifier",
                    "Glasses",
                    "Dental tools",
                    "Thermometer",
                  ].map((x, i) => (
                    <option key={i} value={i}>
                      {x}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <>
              <label>
                Department
                <select name="dept" defaultValue={d?.dept}>
                  {v.departments.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Portrait
                <select name="photo" defaultValue={d?.photo}>
                  {v.doctors.slice(0, 12).map((x) => (
                    <option key={x.id} value={x.photo}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
              {(["qualification", "languages", "location", "fee"] as const).map(
                (k) => (
                  <label key={k}>
                    {k === "fee"
                      ? "Fee (INR)"
                      : k[0].toUpperCase() + k.slice(1)}
                    <input
                      name={k}
                      type={k === "fee" ? "number" : "text"}
                      min={0}
                      max={99999}
                      maxLength={55}
                      required
                      defaultValue={d?.[k]}
                    />
                  </label>
                ),
              )}
              <div className="details">
                {(["start", "end", "pause", "resume"] as const).map((k, i) => (
                  <label key={k}>
                    {["Opens", "Closes", "Break starts", "Break ends"][i]}
                    <input
                      type="time"
                      step={1800}
                      name={k}
                      required
                      defaultValue={
                        d?.[k] || ["09:00", "17:00", "13:00", "14:00"][i]
                      }
                    />
                  </label>
                ))}
              </div>
              <label className="row">
                <input
                  name="active"
                  type="checkbox"
                  defaultChecked={d?.active ?? true}
                />
                Accept appointments
              </label>
            </>
          )}
        </>
      )}
      <button className="btn" disabled={busy}>
        Save {kind}
      </button>
    </form>
  );
}
