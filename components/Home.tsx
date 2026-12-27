import { useEffect, useRef, useState, ReactNode } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Search,
  ArrowLeft,
  ScanLine,
} from "lucide-react";
import { add, available, dateText, hour, today } from "../lib/domain";
import { useCare } from "./ui";
function Sculpture() {
  const ref = useRef<HTMLDivElement>(null),
    { v, start } = useCare();
  const [reveal, show] = useState(false);
  useEffect(() => {
    const el = ref.current!;
    if (
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !window.WebGL2RenderingContext
    )
      return;
    const canvas = document.createElement("canvas");
    if (!canvas.getContext("webgl2", { antialias: true, alpha: true })) return;
    let stop: (() => void) | undefined,
      dead = false;
    const timer = window.setTimeout(
      () =>
        import("./scene")
          .then(({ mount }) => {
            if (!dead) stop = mount(el, canvas, show);
          })
          .catch(() => {}),
      450,
    );
    return () => {
      dead = true;
      clearTimeout(timer);
      stop?.();
    };
  }, []);
  const d = v.doctors.find((x) => x.active),
    day = add(today(), 1);
  return (
    <div className="sculpture" ref={ref}>
      <div className="model" />
      {reveal && d && (
        <div className="etch">
          <small>
            {d.name} · {dateText(day)}
          </small>
          <div className="row">
            {available(v, d, day, v.me?.id)
              .slice(0, 3)
              .map((time) => (
                <button
                  key={time}
                  onClick={() => start({ doc: d.id, day, time })}
                >
                  {hour(time)}
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
export function Home({ badge }: { badge: ReactNode }) {
  const { start, open } = useCare();
  return (
    <>
      <section className="hero">
        <Sculpture />
        <div className="wrap intro">
          <div className="copy">
            <div className="kicker">Your health, your time</div>
            <h1>
              Good care.
              <br />
              <em>On your time.</em>
            </h1>
            <p>
              Find the right specialist, book a visit, and manage your
              appointments in one place.
            </p>
            <div className="actions">
              <button className="btn" onClick={() => start()}>
                <CalendarDays />
                Book an appointment
              </button>
              <button className="btn secondary" onClick={() => start()}>
                <Search />
                Find a doctor
              </button>
            </div>
          </div>
          <div className="spread base">
            <button
              className="scroll"
              onClick={() =>
                document
                  .getElementById("explore")
                  ?.scrollIntoView({
                    behavior: matchMedia("(prefers-reduced-motion:reduce)")
                      .matches
                      ? "instant"
                      : "smooth",
                  })
              }
            >
              <span className="round">
                <ArrowDown />
              </span>
              Scroll to explore
            </button>
            {badge}
          </div>
        </div>
      </section>
      <Atlas preview />
      <div className="wrap banner spread">
        <h2>Already have a visit?</h2>
        <button
          className="btn secondary"
          onClick={() => open({ kind: "lookup" })}
        >
          <ScanLine />
          Find by ID or QR
        </button>
      </div>
    </>
  );
}
export function Atlas({ preview = false }: { preview?: boolean }) {
  const { v, go, start } = useCare(),
    [i, select] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const slide = (n: number) => {
    const el = ref.current!;
    el.scrollBy({
      left: n * ((el.children[0]?.clientWidth || 250) + 20),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  };
  const dep = i !== null ? v.departments[i] : null;
  return (
    <section id="explore" className="wrap section atlas">
      <div className="spread">
        <h2>
          Care <em>Atlas</em>
        </h2>
        {preview && (
          <div className="row">
            <button className="link" onClick={() => go("atlas")}>
              All departments <ArrowUpRight />
            </button>
            <button
              className="round"
              aria-label="Previous department"
              onClick={() => slide(-1)}
            >
              <ArrowLeft />
            </button>
            <button
              className="round"
              aria-label="Next department"
              onClick={() => slide(1)}
            >
              <ArrowRight />
            </button>
          </div>
        )}
      </div>
      {!preview && (
        <p>
          Explore our departments and find a specialist for your next visit.
        </p>
      )}
      {dep && (
        <div className="feature">
          <img alt="" src={"/atlas" + dep.art + ".webp"} />
          <div>
            <h3>{dep.name}</h3>
            <p>{dep.description}</p>
            <button className="btn" onClick={() => start({ dept: dep.id })}>
              Find a doctor <ArrowRight />
            </button>
          </div>
        </div>
      )}
      <div className={preview ? "carousel" : "grid atlasGrid"} ref={ref}>
        {v.departments.map((a, n) => (
          <button
            key={a.id}
            className="tile"
            onClick={() => {
              if (preview) start({ dept: a.id });
              else {
                select(n);
                window.scrollTo(0, 0);
              }
            }}
          >
            <img src={"/atlas" + a.art + ".webp"} alt="" />
            <span className="spread">
              {a.name}
              <span className="round">
                <ArrowUpRight />
              </span>
            </span>
          </button>
        ))}
      </div>
      {!v.departments.length && <p role="status">Loading departments…</p>}
    </section>
  );
}
