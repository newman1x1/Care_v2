import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import {
  apply,
  bounded,
  fail,
  Message,
  project,
  reading,
  register,
  State,
  View,
} from "./domain";
import { seed } from "./seed";
export interface Store {
  read(): Promise<{ state: State; etag: string } | null>;
  create(body: string): Promise<void>;
  replace(body: string, etag: string): Promise<boolean>;
}
const digest = (s: string) => createHash("sha256").update(s).digest();
async function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 },
      (e, b) => (e ? reject(e) : resolve(b)),
    ),
  );
}
export const lifetime = 8 * 3600;
type Reply = { view: View; token?: string };
async function dispatch(
  s: State,
  msg: Message,
  cookie: string,
): Promise<Reply> {
  const a = msg.action,
    hash = digest(cookie).toString("hex"),
    admin = process.env.CARE_ADMIN_PASSWORD;
  s.sessions = s.sessions.filter(
    (x) => x.expires > Date.now() && (x.actor !== "staff" || !!admin),
  );
  let actor = s.sessions.find((x) => x.digest === hash)?.actor || "";
  if (
    a.op === "logout" ||
    a.op === "login" ||
    a.op === "register" ||
    a.op === "admin"
  ) {
    s.sessions = s.sessions.filter((x) => x.digest !== hash);
    if (a.op === "logout") return { view: project(s, ""), token: "" };
    if (a.op === "admin") {
      if (!admin)
        fail(
          "STAFF_DISABLED",
          "Staff access is disabled. Ask the project owner to configure it.",
          403,
        );
      if (!timingSafeEqual(digest(admin), digest(a.password)))
        fail("LOGIN_FAILED", "Check your staff password.", 401);
      actor = "staff";
    } else if (a.op === "register") {
      if (!a.password)
        fail("PASSWORD", "Choose a demo password of at least 10 characters.");
      actor = register(s, a);
      const salt = randomBytes(16).toString("hex");
      s.passwords[actor] =
        salt + ":" + (await derive(a.password, salt)).toString("hex");
    } else {
      const patient = s.patients.find((x) => x.email === a.email);
      const [salt, key] = (s.passwords[patient?.id || ""] || "unknown:").split(
        ":",
      );
      const check = await derive(a.password, salt);
      if (!patient || !key || !timingSafeEqual(check, Buffer.from(key, "hex")))
        fail("LOGIN_FAILED", "Check your email and demo password.", 401);
      actor = patient.id;
    }
    const token = randomBytes(32).toString("hex");
    s.sessions.push({
      digest: digest(token).toString("hex"),
      actor,
      expires: Date.now() + lifetime * 1000,
    });
    return { view: project(s, actor), token };
  }
  return { view: apply(s, actor, msg) };
}
export async function execute(store: Store, msg: Message, cookie = "") {
  for (let attempt = 0; attempt < 6; attempt++) {
    const snapshot = await store.read();
    if (!snapshot) {
      await store.create(bounded(seed()));
      continue;
    }
    const { state, etag } = snapshot;
    if (!etag || state.version !== 1)
      fail("SNAPSHOT", "Cannot open this store version.", 503);
    const reply = await dispatch(state, msg, cookie);
    if (reading(msg.action) || (await store.replace(bounded(state), etag)))
      return reply;
  }
  fail("CONFLICT", "The schedule is busy. Refresh and try again.", 409);
}
