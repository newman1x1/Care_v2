import { NextRequest, NextResponse } from "next/server";
import { blob, configured } from "../../../lib/blob";
import { execute, lifetime } from "../../../lib/shared";
import { fail, parse, Problem } from "../../../lib/domain";
export const runtime = "nodejs";
const cookie = "__Host-care";
const reply = (data: unknown, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function POST(req: NextRequest) {
  try {
    if (!configured()) fail("NO_STORE", "Shared access is unavailable.", 503);
    if (
      req.headers.get("origin") !== req.nextUrl.origin ||
      !req.headers.get("content-type")?.startsWith("application/json")
    )
      fail("ORIGIN", "Open CARE directly and try again.", 403);
    const raw = await req.text();
    if (raw.length > 8192) fail("TOO_LARGE", "Request too large.", 413);
    let input: unknown;
    try {
      input = JSON.parse(raw);
    } catch {
      fail("INVALID_JSON", "Invalid request.");
    }
    const { token, view } = await execute(
      blob,
      parse(input),
      req.cookies.get(cookie)?.value,
    );
    const res = reply(view);
    if (token !== undefined)
      res.cookies.set(cookie, token, {
        secure: true,
        httpOnly: true,
        sameSite: "strict",
        path: "/",
        maxAge: token ? lifetime : 0,
      });
    return res;
  } catch (e) {
    return e instanceof Problem
      ? reply({ code: e.code, message: e.message }, e.status)
      : reply(
          {
            code: "STORAGE",
            message:
              "Shared storage unavailable. Refresh to check your last change.",
          },
          503,
        );
  }
}
