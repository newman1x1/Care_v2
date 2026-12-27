import { useRef, useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  Sun,
  Sunrise,
  Check,
} from "lucide-react";
import {
  add,
  available,
  byId,
  dateText,
  hour,
  money,
  nearest,
  times,
  today,
  zone,
} from "../lib/domain";
import { Empty, Face, nameOf, useCare } from "./ui";
import { Pass } from "./Visits";
export function Directory() {
  const { v, start, draft, set, staff } = useCare();
  const [q, search] = useState(""),
    [lang, language] = useState(""),
    [fee, limit] = useState(""),
    [day, date] = useState(draft.day || "");
  const dept = draft.dept || "";
  const langs = Array.from(
    new Set(
      v.doctors.flatMap((d) => d.languages.split(",").map((x) => x.trim())),
    ),
  ).sort();
  const doctors = v.doctors
    .filter(
      (d) =>
        d.active &&
        (!dept || dept === d.dept) &&
        (!fee || d.fee <= +fee) &&
        d.languages.includes(lang) &&
        (d.name + " " + nameOf(v.departments, d.dept))
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .map((d) => ({
      d,
      next: nearest(v, d, day || today(), draft.patient || v.me?.id),
    }))
    .filter((x) => !day || x.next?.day === day);
  return (
    <section className="wrap section">
      <div className="kicker">{staff ? "Hospital desk" : "Specialists"}</div>
      <h2>
        Find a <em>doctor</em>
      </h2>
      <div className="filters">
        <label className="search">
          <Search />
          <input
            aria-label="Search doctors"
            placeholder="Name or specialty"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <select
          aria-label="Specialty"
          value={dept}
          onChange={(e) => set({ ...draft, dept: e.target.value })}
        >
          <option value="">All specialties</option>
          {v.departments.map((d) => (
            <option value={d.id} key={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Language"
          value={lang}
          onChange={(e) => language(e.target.value)}
        >
          <option value="">All languages</option>
          {langs.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <input
          aria-label="Available date"
          type="date"
          min={today()}
          max={add(today(), 60)}
          value={day}
          onChange={(e) => date(e.target.value)}
        />
        <input
          aria-label="Maximum fee"
          type="number"
          placeholder="Max fee ₹"
          min="0"
          value={fee}
          onChange={(e) => limit(e.target.value)}
        />
      </div>
      <div className="spread">
        <p>
          {doctors.length} specialists · {zone}
        </p>
        <button
          className="link"
          onClick={() => {
            search("");
            set({ patient: draft.patient });
            date("");
            language("");
            limit("");
          }}
        >
          Clear filters
        </button>
      </div>
      {!doctors.length && (
        <Empty>
          No matching doctors. Try another date or clear the filters.
        </Empty>
      )}
      <div className="directory">
        {doctors.map(({ d, next }) => (
          <article className="doctor" key={d.id}>
            <div className="row">
              <Face d={d} />
              <div>
                <small>{nameOf(v.departments, d.dept)}</small>
                <h3>{d.name}</h3>
                <span>{d.qualification}</span>
              </div>
            </div>
            <p>{d.languages}</p>
            <div className="spread">
              <span className="row">
                <MapPin />
                {d.location}
              </span>
              <b>{money(d.fee)}</b>
            </div>
            <hr />
            <small>Next available</small>
            <div className="spread">
              <strong>
                {next
                  ? dateText(next.day) + " · " + hour(next.time)
                  : "No times available"}
              </strong>
              <button
                disabled={!next}
                className="btn"
                onClick={() =>
                  start({
                    ...draft,
                    doc: d.id,
                    day: next?.day,
                    time: undefined,
                  })
                }
              >
                Book <ArrowRight />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
export function Booking() {
  const { draft, set, v, staff, go, run, busy, open } = useCare();
  const d = byId(v.doctors, draft.doc!),
    day = draft.day || today(),
    patient = staff ? draft.patient : v.me?.id;
  const [reviewRequested, step] = useState(false),
    [offset, shift] = useState(day);
  const key = useRef(""),
    drag = useRef({ x: 0, left: 0, moved: false });
  const person = v.me || v.roster?.find((p) => p.id === patient);
  const valid = available(v, d, day, patient),
    time = draft.time;
  const chosen = time && valid.includes(time),
    review = reviewRequested && !!chosen && !!person,
    next = nearest(v, d, day, patient) || nearest(v, d, today(), patient);
  function choose(t?: string, date = day) {
    key.current = "";
    step(false);
    set({ ...draft, day: date, time: t });
  }
  function jump(date: string) {
    if (date >= today() && date <= add(today(), 60)) {
      choose(undefined, date);
      shift(date);
    }
  }
  async function confirm() {
    if (!person || !time) return;
    if (!key.current) key.current = crypto.randomUUID();
    const fields = { doctor: d.id, day, time };
    const out = await run(
      draft.move
        ? { op: "move", id: draft.move, ...fields }
        : { op: "book", patient: person.id, ...fields },
      key.current,
    );
    if (out) {
      set({});
      go("pass/" + out.result);
    } else {
      step(false);
      window.scrollTo(0, 0);
    }
  }
  return (
    <section className="wrap section booking">
      <button
        className="link"
        onClick={() =>
          review
            ? step(false)
            : go(draft.move ? "pass/" + draft.move : "doctors")
        }
      >
        <ArrowLeft />
        {review ? "Change time" : draft.move ? "Back to visit" : "All doctors"}
      </button>
      <div className="columns">
        <div className="steps">
          <div className="row">
            <span className={"progress " + (review ? "full" : "")}>
              {review ? "3" : "2"}
            </span>
            <small>
              Step {review ? "3" : "2"} of 3 ·{" "}
              {draft.move ? "Reschedule" : "Appointment"}
            </small>
          </div>
          <h2>{review ? "Review your visit" : "Choose a time"}</h2>
          <div className="row">
            <Face d={d} />
            <div>
              <h3>{d.name}</h3>
              <p>
                {nameOf(v.departments, d.dept)} · {d.qualification}
              </p>
            </div>
          </div>
          {staff && !draft.move && (
            <label>
              Patient
              <select
                value={patient || ""}
                disabled={review}
                onChange={(e) => {
                  key.current = "";
                  set({ ...draft, patient: e.target.value, time: undefined });
                }}
              >
                <option value="">Choose a patient</option>
                {v.roster?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.email}
                  </option>
                ))}
              </select>
            </label>
          )}
          {review && person ? (
            <>
              <div className="sheet">
                <div className="spread">
                  <h3>Patient details</h3>
                  <button
                    className="link"
                    onClick={() => open({ kind: "patient", id: person.id })}
                  >
                    Edit
                  </button>
                </div>
                <p>
                  {person.name}
                  <br />
                  {person.email}
                </p>
                <hr />
                {dateText(day, { dateStyle: "full" })} · {hour(time!)}
                <p>
                  {zone} · 30 minutes
                  <br />
                  {d.location} · {money(d.fee)}
                </p>
              </div>
              <p>
                Please verify these fictional details before confirming. No
                payment is collected.
              </p>
            </>
          ) : (
            <>
              <div className="spread">
                <h3>{dateText(day, { month: "long", year: "numeric" })}</h3>
                <input
                  aria-label="Appointment date"
                  type="date"
                  value={day}
                  min={today()}
                  max={add(today(), 60)}
                  onChange={(e) => jump(e.target.value)}
                />
              </div>
              <div className="strip">
                <button
                  aria-label="Earlier dates"
                  disabled={offset === today()}
                  onClick={() =>
                    shift(add(offset, -5) < today() ? today() : add(offset, -5))
                  }
                >
                  <ChevronLeft />
                </button>
                {Array.from({ length: 5 }, (_, i) => add(offset, i)).map(
                  (x) => (
                    <button
                      disabled={x > add(today(), 60)}
                      aria-pressed={x === day}
                      onClick={() => choose(undefined, x)}
                      key={x}
                    >
                      {dateText(x, { weekday: "short" })}
                      <b>{+x.slice(-2)}</b>
                    </button>
                  ),
                )}
                <button
                  aria-label="Later dates"
                  disabled={add(offset, 5) > add(today(), 60)}
                  onClick={() => shift(add(offset, 5))}
                >
                  <ChevronRight />
                </button>
              </div>
              <div className="spread">
                <h3>Time Ribbon</h3>
                <small>{zone} · 30 min</small>
              </div>
              {[false, true].map((pm) => {
                const slots = times(d).filter((t) => t >= "12:00" === pm);
                return slots.length ? (
                  <div key={String(pm)}>
                    <small className="row">
                      {pm ? <Sun /> : <Sunrise />}
                      {pm ? "Afternoon" : "Morning"}
                    </small>
                    <div
                      className="ribbon"
                      onPointerDown={(e) => {
                        drag.current = {
                          x: e.clientX,
                          left: e.currentTarget.scrollLeft,
                          moved: false,
                        };
                      }}
                      onPointerMove={(e) => {
                        if (e.buttons !== 1 || e.pointerType !== "mouse")
                          return;
                        const delta = drag.current.x - e.clientX;
                        if (Math.abs(delta) > 6) {
                          drag.current.moved = true;
                          e.currentTarget.setPointerCapture(e.pointerId);
                          e.currentTarget.scrollLeft =
                            drag.current.left - delta;
                        }
                      }}
                      onKeyDown={(e) => {
                        if (!["ArrowRight", "ArrowLeft"].includes(e.key))
                          return;
                        e.preventDefault();
                        const list = Array.from(
                          e.currentTarget.querySelectorAll("button:enabled"),
                        ) as HTMLButtonElement[];
                        list[
                          list.indexOf(e.target as HTMLButtonElement) +
                            (e.key === "ArrowRight" ? 1 : -1)
                        ]?.focus();
                      }}
                    >
                      {slots.map((t) => (
                        <button
                          key={t}
                          disabled={!valid.includes(t)}
                          aria-pressed={time === t}
                          onClick={(e) => {
                            if (!e.detail || !drag.current.moved) choose(t);
                          }}
                        >
                          {hour(t)}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null;
              })}
              {(!valid.length || (time && !chosen)) && (
                <Empty>
                  That time is unavailable.{" "}
                  {next ? (
                    <button
                      className="link"
                      onClick={() => {
                        shift(next.day);
                        choose(next.time, next.day);
                      }}
                    >
                      Try {dateText(next.day)} · {hour(next.time)}
                    </button>
                  ) : (
                    "Choose another specialist."
                  )}
                </Empty>
              )}
            </>
          )}
          <div className="primary">
            <button
              className="btn"
              disabled={busy || !chosen || (staff && !person)}
              onClick={() => {
                if (!person) open({ kind: "account" });
                else if (review) confirm();
                else {
                  step(true);
                  window.scrollTo(0, 0);
                }
              }}
            >
              {busy
                ? "Saving…"
                : review
                  ? draft.move
                    ? "Confirm reschedule"
                    : "Confirm appointment"
                  : !person && !staff
                    ? "Sign in to continue"
                    : "Review appointment"}
              {review ? <Check /> : <ArrowRight />}
            </button>
          </div>
        </div>
        <Pass
          d={d}
          day={day}
          time={chosen ? time : undefined}
          person={person}
        />
      </div>
    </section>
  );
}
