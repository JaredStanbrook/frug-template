/**
 * Outgoing texts, through Twilio's Messages API.
 *
 * Three settings send a text: TWILIO_ACCOUNT_SID and TWILIO_FROM (vars) and
 * TWILIO_AUTH_TOKEN (a Secret). Without them nothing is sent and the reason
 * is logged; see docs/texting.md.
 *
 * Locally (ORIGIN on localhost) a text that cannot be sent is printed
 * instead, so a sign-in code can be typed without a phone. Never in
 * production: the codes and links in these texts are as good as a password,
 * and Workers Logs keeps what is logged.
 */

import { isLocalOrigin } from "./email.service";

/** The parts of the Worker env this module reads. */
export interface SmsEnv {
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  TWILIO_FROM?: string;
  /** Dial code for numbers written without one ("61": 0412… is +61412…). */
  SMS_COUNTRY_CODE?: string;
  ORIGIN?: string;
}

/** All three Twilio settings are present, so a send can at least be attempted. */
export const canSendText = (env: SmsEnv) =>
  Boolean(
    env.TWILIO_ACCOUNT_SID?.trim() && env.TWILIO_AUTH_TOKEN?.trim() && env.TWILIO_FROM?.trim(),
  );

/** Whether a flow that depends on a text can work here: Twilio, or local development. */
export const textFlowsAvailable = (env: SmsEnv) => canSendText(env) || isLocalOrigin(env);

/**
 * A number in E.164 (+61412345678), or null if it cannot be one. A number
 * with a leading 0 takes SMS_COUNTRY_CODE; without one it must start with +.
 */
export const toE164 = (phone: string, countryCode = "") => {
  const p = phone.replace(/[\s().-]/g, "");
  const cc = countryCode.replace(/\D/g, "");
  const e164 = p.startsWith("+") ? p : p.startsWith("0") && cc ? `+${cc}${p.slice(1)}` : null;
  return e164 && /^\+\d{8,15}$/.test(e164) ? e164 : null;
};

/**
 * The ways one number may be stored: as typed, without punctuation, and in
 * both international and local form when SMS_COUNTRY_CODE is set. For
 * matching a typed number against the users table.
 */
export const phoneForms = (phone: string, countryCode = "") => {
  const forms = new Set([phone.trim(), phone.replace(/[\s().-]/g, "")]);
  const e164 = toE164(phone, countryCode);
  const cc = countryCode.replace(/\D/g, "");
  if (e164) forms.add(e164);
  if (e164 && cc && e164.startsWith(`+${cc}`)) forms.add(`0${e164.slice(cc.length + 1)}`);
  return [...forms].filter(Boolean);
};

/** "…678": enough of a number for its owner to know where a code went. */
export const phoneEnding = (phone: string | null | undefined) =>
  phone ? phone.replace(/\D/g, "").slice(-3) : "";

/**
 * Send one text. Resolves `true` once it has gone (to Twilio, or the console
 * in local development) and `false` when it could not be sent. Never throws,
 * so a failed send cannot break the request that asked for it.
 */
export async function sendText(env: SmsEnv, text: { to: string; body: string }): Promise<boolean> {
  const to = toE164(text.to, env.SMS_COUNTRY_CODE);
  if (!canSendText(env)) {
    if (isLocalOrigin(env)) {
      console.log(`[sms] Not configured, so printed instead. To: ${to ?? text.to}\n${text.body}`);
      return true;
    }
    console.warn(
      "[sms] A text was not sent: set TWILIO_ACCOUNT_SID, TWILIO_FROM and the " +
        "TWILIO_AUTH_TOKEN secret (docs/texting.md).",
    );
    return false;
  }
  if (!to) {
    console.warn("[sms] A text was not sent: the number is not in international form.");
    return false;
  }

  const sid = env.TWILIO_ACCOUNT_SID!.trim();
  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: {
        authorization: `Basic ${btoa(`${sid}:${env.TWILIO_AUTH_TOKEN!.trim()}`)}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: to, From: env.TWILIO_FROM!.trim(), Body: text.body }),
    });
    if (res.ok) return true;
    // Twilio's own code and message, never the body: it may hold a code.
    const err = (await res.json().catch(() => ({}))) as { code?: number; message?: string };
    console.error(`[sms] Twilio refused a text (${err.code ?? res.status}): ${err.message ?? ""}`);
    return false;
  } catch (e) {
    console.error(`[sms] A text failed: ${(e as Error)?.message}`);
    return false;
  }
}
