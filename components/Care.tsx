"use client";
import { useState, useEffect, useRef } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  Home as House,
  Compass,
  Stethoscope,
  Moon,
  Sun,
  ChevronDown,
  UserRound,
  Hospital,
  ScanLine,
  LogOut,
  RotateCcw,
} from "lucide-react";
import { Action, Problem, View } from "../lib/domain";
import { local } from "../lib/local";
import {
  C,
  Logo,
  Alert,
  Panel,
  Draft,
  Sheet,
  PersonFields,
  readForm,
} from "./ui";
import { Home, Atlas } from "./Home";
import { Directory, Booking } from "./Booking";
import { Visits, PassPage, Lookup } from "./Visits";
import { HospitalDesk, Edit } from "./Hospital";
const blank: View = { doctors: [], departments: [], visits: [], busy: [] };
const links = [
  ["home", "Home", House],
  ["doctors", "Find a doctor", Stethoscope],
  ["atlas", "Care Atlas", Compass],
  ["visits", "My appointments", CalendarDays],
] as const;
export default function Care({ shared }: { shared: boolean }) {
  const [data, update] = useState<View>(),
    [route, page] = useState("home"),
    [dark, theme] = useState(false),
    [offline, network] = useState(false),
    [panel, show] = useState<Panel | null>(null),
    [draft, set] = useState<Draft>({}),
    [error, warn] = useState<Problem>(),
    [busy, lock] = useState(false),
    [toast, say] = useState("");
  const waiting = useRef(false),
    serial = useRef(0),
    timer = useRef<number>(0);
  const v = data || blank,
    staff = !!v.roster,
    signed = staff || !!v.me;
  const notify = (msg: string) => {
    say(msg);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => say(""), 3500);
  };
  function open(p: Panel | null) {
    if (!waiting.current) {
      if (p?.kind === "lookup" && !signed)
        p = { kind: "account", after: "lookup" };
      warn(undefined);
      show(p);
    }
  }
  function go(url: string) {
    open(null);
    location.hash = url;
    page(url);
    window.scrollTo(0, 0);
  }
  function start(d: Draft = {}) {
    set(d);
    go(d.doc ? "book" : "doctors");
  }
  async function request(
    a: Action,
    key = crypto.randomUUID() as string,
    actor?: string,
    reset = false,
  ) {
    const input = { action: a, request: key };
    if (!shared)
      return local(actor ?? sessionStorage.careUser ?? "", input, reset);
    const r = await fetch("/api/care", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const body = await r.json();
    if (!r.ok) throw new Problem(body.code, body.message, r.status);
    return body as View;
  }
  async function run(
    a: Action,
    key?: string,
    actor?: string,
    reset = false,
    quiet = false,
  ) {
    if (waiting.current) return;
    const ticket = ++serial.current;
    if (!quiet) {
      waiting.current = true;
      lock(true);
      warn(undefined);
    }
    try {
      const out = await request(a, key, actor, reset);
      if (ticket !== serial.current) return;
      if (!shared && (actor !== undefined || a.op === "register"))
        sessionStorage.careUser = out.me?.id || actor || "";
      update(out);
      if ((!shared && !["view", "lookup", "export"].includes(a.op)) || reset)
        localStorage.careChange = crypto.randomUUID();
      return out;
    } catch (e) {
      if (ticket === serial.current) {
        const err =
          e instanceof Problem
            ? e
            : new Problem(
                "CONNECTION",
                shared
                  ? "Could not reach shared storage. Check your connection and refresh."
                  : "Allow storage in this browser, then refresh.",
              );
        warn(err);
        if (err.status === 409 && ["book", "move", "status"].includes(a.op)) {
          try {
            const latest = await request({ op: "view" });
            if (ticket === serial.current) update(latest);
          } catch {
            /* retain the conflict until manual refresh */
          }
        }
        if (err.status === 401)
          update((old) =>
            old
              ? { ...old, visits: [], roster: undefined, me: undefined }
              : old,
          );
      }
    } finally {
      if (!quiet) {
        waiting.current = false;
        lock(false);
      }
    }
  }
  const refresh = () => {
    void run({ op: "view" });
  };
  useEffect(() => {
    theme(localStorage.careTheme === "dark");
    const routeChange = () => {
      page(location.hash.slice(1) || "home");
      show(null);
      warn(undefined);
      window.scrollTo(0, 0);
    };
    const focus = () => {
      network(!navigator.onLine);
      void run({ op: "view" }, undefined, undefined, false, true);
    };
    const changed = (e: StorageEvent) => {
      if (!shared && e.key === "careChange") focus();
    };
    routeChange();
    focus();
    window.addEventListener("hashchange", routeChange);
    window.addEventListener("focus", focus);
    window.addEventListener("storage", changed);
    window.addEventListener("online", focus);
    window.addEventListener("offline", focus);
    return () => {
      window.removeEventListener("hashchange", routeChange);
      window.removeEventListener("focus", focus);
      window.removeEventListener("storage", changed);
      window.removeEventListener("online", focus);
      window.removeEventListener("offline", focus);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  function nav(url: string) {
    if (url === "visits" && !signed) {
      open({ kind: "account", after: url });
      return;
    }
    if (url === "doctors") set({});
    go(url === "visits" && staff ? "staff" : url);
  }
  const k = panel?.kind,
    after = panel?.after;
  function entered(out: View) {
    if (after === "lookup") {
      show({ kind: "lookup" });
      return;
    }
    if (out.roster) {
      set({});
      go("staff");
    } else if (after) go(after);
    else if (route === "book") {
      open(null);
    } else go("visits");
  }
  async function demo(id: string) {
    const out = await run({ op: "view" }, undefined, id);
    if (out) entered(out);
  }
  const account = () => open({ kind: "account" });
  const title = {
    account: staff ? "Hospital staff" : v.me?.name || "Welcome to CARE",
    demo: "Demo access",
    register: "Register as a patient",
    admin: "Staff sign in",
    login: "Patient sign in",
    reset: "Reset this demo?",
    cancel: "Cancel appointment?",
    patient: panel?.id ? "Edit patient" : "Register patient",
    department: panel?.id ? "Edit department" : "Add department",
    doctor: panel?.id ? "Edit doctor" : "Add doctor",
    lookup: "Find appointment",
  };
  const landing = route === "home";
  const demoButton = !shared ? (
    <button className="demo" onClick={() => open({ kind: "demo" })}>
      <i />
      Demo · This browser only <ChevronDown size={14} />
    </button>
  ) : (
    <span className="demo">
      <i />
      Shared · Academic demo
    </span>
  );
  return (
    <C.Provider
      value={{
        v,
        staff,
        shared,
        go,
        start,
        draft,
        set,
        open,
        run,
        error,
        busy,
        notify,
        refresh,
      }}
    >
      <div className={landing ? "landing" : ""}>
        <header>
          <div className="wrap top">
            <button onClick={() => go("home")}>
              <Logo />
            </button>
            <nav>
              {links.map(([url, label, Icon]) => (
                <button
                  key={url}
                  aria-current={url === route ? "page" : undefined}
                  onClick={() => nav(url)}
                >
                  <Icon />
                  {url === "visits" && staff ? "Hospital dashboard" : label}
                </button>
              ))}
            </nav>
            <div className="row">
              <button
                aria-label={dark ? "Light theme" : "Dark theme"}
                className="theme"
                onClick={() => {
                  localStorage.careTheme = dark ? "light" : "dark";
                  theme(!dark);
                }}
              >
                {dark ? <Sun /> : <Moon />}
              </button>
              <button className="btn sign" onClick={account}>
                {staff
                  ? "Staff"
                  : v.me?.name.split(" ")[0].slice(0, 12) || "Sign in"}
                {signed ? <ChevronDown /> : <ArrowUpRight />}
              </button>
            </div>
          </div>
        </header>
        {offline && (
          <p role="status" className="alert">
            Offline ·{" "}
            {shared
              ? "Reconnect before making changes."
              : "Demo changes stay on this device."}
          </p>
        )}
        {!panel && error && (
          <div className="wrap notice">
            <Alert />
          </div>
        )}
        <main>
          {landing ? (
            <Home badge={demoButton} />
          ) : !data ? (
            <div className="wrap section" role="status">
              {error ? "Waiting for storage" : "Loading CARE…"}
            </div>
          ) : route === "atlas" ? (
            <Atlas />
          ) : route === "doctors" ? (
            <Directory />
          ) : route === "book" &&
            draft.doc &&
            v.doctors.some((d) => d.id === draft.doc) ? (
            <Booking key={draft.doc + (draft.move || "")} />
          ) : route.startsWith("pass/") && signed ? (
            <PassPage id={route.slice(5)} />
          ) : route.startsWith("staff") && staff ? (
            <HospitalDesk tab={route.split("/")[1] || "Schedule"} />
          ) : signed ? (
            <Visits />
          ) : (
            <div className="wrap section">
              <h2>Access your appointments</h2>
              <button className="btn" onClick={account}>
                Sign in
              </button>
            </div>
          )}
        </main>
        <footer className="wrap spread">
          <Logo />
          <small>Synthetic data only · Academic demonstration</small>
          {demoButton}
          <button onClick={() => open({ kind: "lookup" })}>
            <ScanLine /> ID lookup
          </button>
        </footer>
        {panel && k && (
          <Sheet title={title[k]} close={() => open(null)}>
            <p>
              Use fictional details only.{" "}
              {shared
                ? "Shared academic environment."
                : "Simulated access in this browser only."}
              {after === "lookup" && " Sign in to look up your appointment."}
            </p>
            <Alert />
            <div className="stack">
              {(k === "account" || k === "demo") && (
                <>
                  {signed && (
                    <>
                      {v.me && (
                        <>
                          <p>{v.me.email}</p>
                          <button
                            className="btn secondary"
                            onClick={() =>
                              open({ kind: "patient", id: v.me?.id })
                            }
                          >
                            Edit profile
                          </button>
                        </>
                      )}
                      <button
                        className="btn"
                        onClick={() => go(staff ? "staff" : "visits")}
                      >
                        {staff ? "Hospital dashboard" : "My appointments"}
                      </button>
                      <button
                        className="btn secondary"
                        onClick={() => open({ kind: "lookup" })}
                      >
                        <ScanLine />
                        Find by ID or QR
                      </button>
                      <button
                        className="btn secondary"
                        onClick={async () => {
                          if (
                            await run(
                              { op: shared ? "logout" : "view" },
                              undefined,
                              "",
                            )
                          ) {
                            set({});
                            go("home");
                          }
                        }}
                      >
                        <LogOut />
                        Sign out
                      </button>
                      <hr />
                    </>
                  )}
                  {!shared && (
                    <>
                      <button className="btn" onClick={() => demo("p0")}>
                        <UserRound />
                        Patient demo
                      </button>
                      <button
                        className="btn secondary"
                        onClick={() => demo("staff")}
                      >
                        <Hospital />
                        Staff demo
                      </button>
                    </>
                  )}
                  {shared && !signed && (
                    <button
                      className="btn"
                      onClick={() => open({ kind: "login", after })}
                    >
                      Patient sign in
                    </button>
                  )}
                  {(!shared || !signed) && (
                    <button
                      className="btn secondary"
                      onClick={() => open({ kind: "register", after })}
                    >
                      Register as a patient
                    </button>
                  )}
                  {shared && !signed && (
                    <button
                      className="link"
                      onClick={() => open({ kind: "admin" })}
                    >
                      Staff sign in
                    </button>
                  )}
                  {!shared && (
                    <>
                      <details>
                        <summary>Switch demo patient</summary>
                        {/* Staff can access the roster, demo patients reopen via their fictional address. */}
                        <form
                          className="stack"
                          onSubmit={async (e) => {
                            e.preventDefault();
                            const { email } = readForm(e.currentTarget);
                            const roster = await request(
                              { op: "view" },
                              undefined,
                              "staff",
                            ).catch(() => null);
                            const id = roster?.roster?.find(
                              (p) => p.email === email.trim().toLowerCase(),
                            )?.id;
                            if (id) demo(id);
                            else
                              warn(
                                new Problem(
                                  "UNKNOWN_PATIENT",
                                  "Use a registered demo email.",
                                ),
                              );
                          }}
                        >
                          <input
                            required
                            aria-label="Demo email"
                            name="email"
                            type="email"
                            placeholder="Fictional email"
                          />
                          <button className="btn">Open demo patient</button>
                        </form>
                      </details>
                      <button
                        className="link"
                        onClick={() => open({ kind: "reset" })}
                      >
                        <RotateCcw />
                        Reset demo
                      </button>
                    </>
                  )}
                </>
              )}
              {["register", "login", "admin"].includes(k) && (
                <form
                  className="stack"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const { name, email, password } = readForm(e.currentTarget);
                    const out = await run(
                      k === "register"
                        ? { op: k, name, email, password }
                        : k === "login"
                          ? { op: k, email, password }
                          : { op: "admin", password },
                    );
                    if (out) entered(out);
                  }}
                >
                  {k === "register" ? (
                    <PersonFields />
                  ) : k === "login" ? (
                    <label>
                      Email
                      <input name="email" type="email" required />
                    </label>
                  ) : null}
                  {shared && (
                    <label>
                      {k === "register"
                        ? "New demo password · 10+ characters"
                        : "Password"}
                      <input
                        type="password"
                        autoComplete={
                          k === "register" ? "new-password" : "current-password"
                        }
                        name="password"
                        minLength={k === "register" ? 10 : 1}
                        maxLength={128}
                        required
                      />
                    </label>
                  )}
                  <button disabled={busy} className="btn">
                    {k === "register" ? "Register patient" : "Sign in"}
                  </button>
                </form>
              )}
              {k === "reset" && (
                <>
                  <p>
                    This removes all browser demo changes and restores sample
                    records across tabs.
                  </p>
                  <button
                    className="btn danger"
                    onClick={async () => {
                      if (await run({ op: "view" }, undefined, "", true)) {
                        set({});
                        go("home");
                        notify("Demo reset");
                      }
                    }}
                  >
                    Reset all demo data
                  </button>
                </>
              )}
              {k === "cancel" && (
                <>
                  <p>{panel.id} will be cancelled and its time released.</p>
                  <button
                    className="btn danger"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        await run({
                          op: "status",
                          id: panel.id!,
                          status: "Cancelled",
                        })
                      ) {
                        open(null);
                        notify("Appointment cancelled");
                      }
                    }}
                  >
                    Confirm cancellation
                  </button>
                  <button className="btn secondary" onClick={() => open(null)}>
                    Keep appointment
                  </button>
                </>
              )}
              {k === "lookup" && <Lookup />}
              {(k === "doctor" || k === "department" || k === "patient") && (
                <Edit kind={k} id={panel.id} />
              )}
            </div>
          </Sheet>
        )}
        {toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
      </div>
    </C.Provider>
  );
}
