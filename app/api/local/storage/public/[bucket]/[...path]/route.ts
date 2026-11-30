import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.env.UPLOAD_DIR ?? "/var/lib/plan-a-track/uploads";
const clean = (parts: string[]) => parts.filter((part) => part && part !== "." && part !== "..");
const type = (name: string) => {
  const n = name.toLowerCase();
  return n.endsWith(".png") ? "image/png" : n.endsWith(".webp") ? "image/webp" : n.endsWith(".gif") ? "image/gif" : n.endsWith(".pdf") ? "application/pdf" : n.endsWith(".svg") ? "image/svg+xml" : "image/jpeg";
};
// Uploaded files are the caterers' own: an SVG (letterhead logos) must never run script if opened on its own.
const locked = { "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox" };

export async function GET(_request: Request, context: { params: Promise<{ bucket: string; path: string[] }> }) {
  const params = await context.params;
  if (params.bucket !== "media") return new Response("Not found", { status: 404 });
  const parts = clean(params.path);
  if (parts.length !== params.path.length) return new Response("Not found", { status: 404 });
  try {
    const body = await readFile(path.join(root, "media", ...parts));
    return new Response(body, { headers: { "Content-Type": type(parts.at(-1) ?? ""), "Cache-Control": "public, max-age=31536000, immutable", ...locked } });
  } catch { return new Response("Not found", { status: 404 }); }
}
