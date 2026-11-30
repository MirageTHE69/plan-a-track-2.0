import "server-only";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { EncryptJWT, jwtDecrypt } from "jose";
import nodemailer from "nodemailer";
import { adminPool } from "./database";

const sendScope = "https://www.googleapis.com/auth/gmail.send";
const sender = "admin.bookacaterer@gmail.com";
const cookie = "pat_gmail_consent";
const callback = "/api/admin/gmail/callback";
const tokenEndpoint = "https://oauth2.googleapis.com/token";
type Client = { clientId: string; clientSecret: string };
type Grant = Client & { refreshToken: string };
type Message = { to: string; subject: string; text: string };
type Consent = Client & { state: string; verifier: string; adminId: string; revision: number };

function key(purpose: string) {
  const secret = process.env.LOCAL_AUTH_SECRET;
  if (!secret || secret.length < 32) throw Error("Missing application secret");
  return createHmac("sha256", secret).update("plan-a-track/gmail/" + purpose).digest();
}
export function callbackUrl() {
  return new URL(callback, process.env.APP_ORIGIN || "http://localhost:3000");
}
export const consentCookie = { name: cookie, path: callback, httpOnly: true, sameSite: "lax" as const };

export async function gmailStatus(): Promise<{ sender: string | null; revision: number }> {
  const { rows } = await adminPool.query("select gmail_sender as sender, gmail_revision as revision from auth.smtp_settings where singleton");
  return rows[0];
}

export async function beginGmail(client: Client, adminId: string) {
  if (!client || typeof client.clientId !== "string" || !/^[a-zA-Z0-9-]{4,200}\.apps\.googleusercontent\.com$/.test(client.clientId) ||
      typeof client.clientSecret !== "string" || !/^[A-Za-z0-9_-]{12,180}$/.test(client.clientSecret)) throw Error("Invalid OAuth web client");
  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const redirect = callbackUrl().href;
  const pending = await new EncryptJWT({ clientId: client.clientId, clientSecret: client.clientSecret, state, verifier, adminId, revision: (await gmailStatus()).revision })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" }).setAudience(redirect).setIssuedAt().setExpirationTime("10m").encrypt(key("consent"));
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: client.clientId, redirect_uri: redirect, response_type: "code", scope: "openid email " + sendScope,
    access_type: "offline", prompt: "consent", login_hint: sender, state,
    code_challenge_method: "S256", code_challenge: createHash("sha256").update(verifier).digest("base64url"),
  }).toString();
  return { pending, url: url.href };
}

async function tokens(client: Client, params: Record<string, string>) {
  const res = await fetch(tokenEndpoint, {
    method: "POST", body: new URLSearchParams({ client_id: client.clientId, client_secret: client.clientSecret, ...params }),
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw Error("Google token exchange failed");
  const body = await res.json();
  if (typeof body.access_token !== "string" || !body.access_token) throw Error("Google access token missing");
  return body as { access_token: string; refresh_token?: string; scope?: string };
}

async function deliver(access: string, message: Message) {
  const mime = await nodemailer.createTransport({ streamTransport: true, buffer: true, newline: "windows" })
    .sendMail({ ...message, from: sender, disableFileAccess: true, disableUrlAccess: true });
  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST", headers: { Authorization: "Bearer " + access, "Content-Type": "application/json" },
    body: JSON.stringify({ raw: mime.message.toString("base64url") }), redirect: "error", signal: AbortSignal.timeout(20000),
  });
  if (!res.ok || !(await res.json()).id) throw Error("Gmail did not confirm delivery");
}

export async function finishGmail(cookieValue: string, state: string, code: string) {
  const { payload } = await jwtDecrypt<Consent>(cookieValue, key("consent"), { audience: callbackUrl().href });
  if (!state || payload.state !== state || !code) throw Error("Consent session mismatch");
  const admin = await adminPool.query("select 1 from public.platform_admins where user_id=$1", [payload.adminId]);
  if (!admin.rowCount || (await gmailStatus()).revision !== payload.revision) throw Error("Consent session expired");
  const token = await tokens(payload, { grant_type: "authorization_code", code, code_verifier: payload.verifier, redirect_uri: callbackUrl().href });
  if (!token.refresh_token || !token.scope?.split(" ").includes(sendScope)) throw Error("Offline send permission missing");
  const identity = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: "Bearer " + token.access_token }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
  });
  if (!identity.ok) throw Error("Google account verification failed");
  const profile = await identity.json();
  if (profile.email_verified !== true || profile.email?.toLowerCase() !== sender) throw Error("Wrong Google account");
  const grant: Grant = { clientId: payload.clientId, clientSecret: payload.clientSecret, refreshToken: token.refresh_token };
  await sendGmail(grant, { to: sender, subject: "Plan A Track Gmail API test", text: "Plan A Track sent this test from " + callbackUrl().origin + " using the Gmail API." });
  const result = await adminPool.query(`update auth.smtp_settings set gmail_sender=$1, gmail_credentials=pgp_sym_encrypt($2,$3), gmail_revision=gmail_revision+1
    where singleton and gmail_revision=$4 and exists(select 1 from public.platform_admins where user_id=$5)`,
    [sender, JSON.stringify(grant), key("grant").toString("hex"), payload.revision, payload.adminId]);
  if (!result.rowCount) throw Error("Gmail settings changed during authorization");
}

export async function activeGmail(): Promise<Grant | undefined> {
  const { rows } = await adminPool.query("select pgp_sym_decrypt(gmail_credentials,$1)::jsonb as grant from auth.smtp_settings where singleton and gmail_credentials is not null", [key("grant").toString("hex")]);
  return rows[0]?.grant;
}

export async function sendGmail(grant: Grant, message: Message) {
  const token = await tokens(grant, { grant_type: "refresh_token", refresh_token: grant.refreshToken });
  await deliver(token.access_token, message);
}

export async function disconnectGmail() {
  await adminPool.query("update auth.smtp_settings set gmail_credentials=null, gmail_sender=null, gmail_revision=gmail_revision+1 where singleton");
}
