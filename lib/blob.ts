import "server-only";
import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import type { Store } from "./shared";
export const configured = () =>
  !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
const path =
  "care/" +
  (process.env.VERCEL_ENV === "production"
    ? "production"
    : process.env.VERCEL_ENV === "preview"
      ? "preview"
      : "development") +
  "/schedule-v1.json";
const options = {
  access: "private",
  addRandomSuffix: false,
  contentType: "application/json",
} as const;
export const blob: Store = {
  async read() {
    const r = await get(path, { access: "private", useCache: false });
    if (!r) return null;
    if (r.statusCode !== 200 || r.blob.size > 2_000_000)
      throw new Error("Invalid snapshot");
    return { state: await new Response(r.stream).json(), etag: r.blob.etag };
  },
  async create(body) {
    try {
      await put(path, body, { ...options, allowOverwrite: false });
    } catch (error) {
      if (!(await this.read())) throw error;
    }
  },
  async replace(body, etag) {
    try {
      await put(path, body, { ...options, ifMatch: etag });
      return true;
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError) return false;
      throw e;
    }
  },
};
