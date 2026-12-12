import { readFileSync } from "node:fs";
import { join } from "node:path";
import { connection } from "next/server";

/*
 * The release this server runs (Next's build id). Pages that are already open ask for it now and then; when it is
 * not the one they loaded with, a new release is live and they offer to reload (components/shell/update-bar.tsx).
 */

let version = "";
function current() {
  if (!version) {
    try {
      version = readFileSync(join(process.cwd(), ".next", "BUILD_ID"), "utf8").trim();
    } catch {
      version = "dev";
    }
  }
  return version;
}

export async function GET() {
  // Read when asked, not when the app is built: the answer is the release that is running now.
  await connection();
  return Response.json({ version: current() }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
