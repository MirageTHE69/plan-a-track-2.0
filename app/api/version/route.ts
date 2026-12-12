import { readFileSync } from "node:fs";
import { join } from "node:path";

/*
 * The release this server runs (Next's build id). Pages that are already open ask for it now and then; when it is
 * not the one they loaded with, a new release is live and they offer to reload (components/shell/update-bar.tsx).
 */

export const dynamic = "force-dynamic";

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

export function GET() {
  return Response.json({ version: current() }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
