import {
  apply,
  bounded,
  fail,
  parse,
  project,
  reading,
  register,
  State,
  View,
} from "./domain";
import { seed } from "./seed";
// No awaits inside this callback. IndexedDB serializes concurrent writers to this store.
export function local(
  actor: string,
  input: unknown,
  reset = false,
): Promise<View> {
  const msg = parse(input);
  return new Promise((resolve, reject) => {
    const db = indexedDB.open("CARE-demo-v1", 1);
    db.onupgradeneeded = () => db.result.createObjectStore("data");
    db.onerror = () => reject(db.error);
    db.onsuccess = () => {
      const tx = db.result.transaction("data", "readwrite"),
        store = tx.objectStore("data"),
        read = store.get("snapshot");
      let view: View, problem: unknown;
      tx.oncomplete = () => {
        db.result.close();
        resolve(view);
      };
      tx.onabort = () => {
        db.result.close();
        reject(problem || tx.error);
      };
      read.onsuccess = () => {
        try {
          const s: State = reset || !read.result ? seed() : read.result;
          if (s.version !== 1)
            fail("VERSION", "Unsupported demo version. Reset to continue.");
          const a = msg.action;
          if (a.op === "register") {
            const id = register(s, a);
            view = project(s, id, id);
          } else view = apply(s, actor, msg);
          if (reset || !read.result || !reading(a)) {
            bounded(s);
            store.put(s, "snapshot");
          }
        } catch (e) {
          problem = e;
          tx.abort();
        }
      };
    };
  });
}
