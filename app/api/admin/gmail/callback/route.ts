import { NextRequest, NextResponse } from "next/server";
import { callbackUrl, consentCookie, finishGmail } from "@/lib/local/gmail";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  let status = "failed";
  if (params.get("error") === "access_denied") status = "cancelled";
  else {
    try {
      await finishGmail(request.cookies.get(consentCookie.name)?.value ?? "", params.get("state") ?? "", params.get("code") ?? "");
      status = "connected";
    } catch { /* Keep provider payloads and OAuth credentials out of URLs and logs. */ }
  }
  const redirect = NextResponse.redirect(new URL("/admin#gmail-" + status, callbackUrl()), 303);
  redirect.headers.set("Cache-Control", "no-store");
  redirect.headers.set("Referrer-Policy", "no-referrer");
  redirect.cookies.set({ ...consentCookie, secure: callbackUrl().protocol === "https:", value: "", maxAge: 0 });
  return redirect;
}
