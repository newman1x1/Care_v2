import { createContext, useContext, useEffect, useRef, ReactNode } from "react";
import { Action, View, Patient, Doctor, Dept, Problem } from "../lib/domain";
import { X } from "lucide-react";
export type Draft = {
  doc?: string;
  patient?: string;
  day?: string;
  time?: string;
  move?: string;
  dept?: string;
};
export type Panel = {
  kind:
    | "account"
    | "register"
    | "login"
    | "admin"
    | "reset"
    | "patient"
    | "doctor"
    | "department"
    | "cancel"
    | "demo"
    | "lookup";
  id?: string;
  after?: string;
};
export type Context = {
  v: View;
  shared: boolean;
  staff: boolean;
  go: (url: string) => void;
  open: (p: Panel | null) => void;
  run: (a: Action, request?: string) => Promise<View | undefined>;
  draft: Draft;
  set: (d: Draft) => void;
  start: (d?: Draft) => void;
  error?: Problem;
  busy: boolean;
  notify: (msg: string) => void;
  refresh: () => void;
};
export const C = createContext<Context>(null!);
export const useCare = () => useContext(C);
export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 54 54" aria-hidden="true">
        <path d="M2 30C-2 5 29 -8 45 9Q51 16 43 19Q39 21 35 17C26 8 13 16 14 29Q7 24 2 30" />
        <path
          className="mint"
          d="M2 33Q9 26 16 35C22 42 30 42 36 36C44 29 52 39 44 46C29 59 6 51 2 33"
        />
        <path
          d="M37 19h7v5h6v7h-6v5h-7v-5h-6v-7h6z"
          transform="translate(0 3) scale(.9)"
        />
      </svg>
      CARE
    </span>
  );
}
export function Sheet({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <div className="spread">
          <Logo />
          <button className="round" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <h2>{title}</h2>
        {children}
      </article>
    </dialog>
  );
}
export function Alert() {
  const { error, refresh } = useCare();
  return error ? (
    <div role="alert" className="alert">
      {error.message} <small>{error.code}</small>{" "}
      <button onClick={refresh} type="button">
        Refresh
      </button>
    </div>
  ) : null;
}
export const nameOf = (list: (Dept | Doctor | Patient)[], id: string) =>
  list.find((x) => x.id === id)?.name || "—";
export function Face({ d }: { d: Doctor }) {
  return <img className="face" src={"/doctor" + d.photo + ".webp"} alt="" />;
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
export const readForm = (form: HTMLFormElement) =>
  Object.fromEntries(new FormData(form)) as Record<string, string>;
export function PersonFields({ p }: { p?: Patient }) {
  return (
    <>
      <label>
        Full name
        <input
          name="name"
          autoComplete="off"
          minLength={2}
          maxLength={55}
          required
          defaultValue={p?.name}
          placeholder="Aanya Das"
        />
      </label>
      <label>
        Email address
        <input
          name="email"
          type="email"
          autoComplete="off"
          maxLength={100}
          required
          defaultValue={p?.email}
          placeholder="aanya@example.test"
        />
      </label>
    </>
  );
}
