import { defineDurable } from "@zapier/zapier-durable";
import { createZapierSdk } from "@zapier/zapier-sdk";
import { z } from "zod";

// No SDK transport retries for side-effecting requests. Durable send attempts = 1 below.
const sdk = createZapierSdk({ maxNetworkRetries: 0 });
const PRODUCTION_CALLBACK_URL =
  "https://ketso-uploader.pages.dev/api/student/email/callback";
const PRODUCTION_AUTHORIZATION_URL =
  "https://ketso-uploader.pages.dev/api/student/email/authorize";
const CALLBACK_AUTH_CONNECTION = "production_callback_auth";
// Existing protected connection binding; confirm the new path is allowed before publishing.
const PRODUCTION_CALLBACK_AUTH_CONFIGURED = true;
const REQUIRED_FROM = "info@planteenboom.nu";
const ZOHO_FROM_ADDRESS = "Info Plant N Boom<info@planteenboom.nu>";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@,;<>()\[\]\\":]+@[^\s@,;<>()\[\]\\":]+\.[^\s@,;<>()\[\]\\":]+$/;
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const MAX_UNIX_SECONDS = 99_999_999_999;
const FIELDS = ["version", "request_id", "attempt_id", "eligible", "from", "to",
  "subject", "text", "purpose", "expires_at", "authorization_expires_at", "callback_url", "signature"];

const InputSchema = z.object({
  version: z.unknown().optional(), request_id: z.unknown().optional(),
  attempt_id: z.unknown().optional(), eligible: z.unknown().optional(),
  from: z.unknown().optional(), to: z.unknown().optional(),
  subject: z.unknown().optional(), text: z.unknown().optional(),
  purpose: z.unknown().optional(), expires_at: z.unknown().optional(),
  authorization_expires_at: z.unknown().optional(), callback_url: z.unknown().optional(),
  signature: z.unknown().optional(),
}).passthrough();

type Envelope = {
  version: 2; request_id: string; attempt_id: string; eligible: boolean;
  from: string; to?: string; subject?: string; text?: string;
  purpose: "verify" | "reset"; expires_at: number; authorization_expires_at: number;
  callback_url: string; signature: string;
};
type Outcome = {
  version: 2; request_id: string; attempt_id: string; signature: string;
  path: "sent" | "skipped"; provider_message_id?: string;
};

function assertCallbackConfigured(): void {
  if (!PRODUCTION_CALLBACK_AUTH_CONFIGURED) throw new Error("Production callback authentication is not configured.");
  for (const [value, path] of [
    [PRODUCTION_CALLBACK_URL, "/api/student/email/callback"],
    [PRODUCTION_AUTHORIZATION_URL, "/api/student/email/authorize"],
  ]) {
    const url = new URL(value);
    if (url.origin !== "https://ketso-uploader.pages.dev" || url.pathname !== path ||
        url.search || url.hash || url.username || url.password) {
      throw new Error("Invalid fixed production endpoint configuration.");
    }
  }
}

// Preserve every signed value exactly. Never coerce, trim or normalize message data.
function validateEnvelope(input: Record<string, unknown>): Envelope {
  if (Object.keys(input).some(key => !FIELDS.includes(key)) || input.version !== 2 ||
      typeof input.request_id !== "string" || !UUID_PATTERN.test(input.request_id) ||
      typeof input.attempt_id !== "string" || !UUID_PATTERN.test(input.attempt_id) ||
      typeof input.eligible !== "boolean" || input.from !== REQUIRED_FROM ||
      !["verify", "reset"].includes(input.purpose as string) ||
      input.callback_url !== PRODUCTION_CALLBACK_URL ||
      typeof input.signature !== "string" || !/^[0-9a-f]{64}$/.test(input.signature)) {
    throw new Error("Invalid signed email envelope.");
  }
  for (const field of ["expires_at", "authorization_expires_at"]) {
    const value = input[field];
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0 || value > MAX_UNIX_SECONDS) {
      throw new Error("Invalid email expiration.");
    }
  }
  if ((input.authorization_expires_at as number) > (input.expires_at as number)) {
    throw new Error("Invalid authorization expiration.");
  }
  if (input.eligible) {
    if (typeof input.to !== "string" || !EMAIL_PATTERN.test(input.to) ||
        typeof input.subject !== "string" || !input.subject.trim() || CONTROL_CHARACTERS.test(input.subject) ||
        typeof input.text !== "string" || !input.text.trim()) {
      throw new Error("Invalid email fields.");
    }
  } else if ([input.to, input.subject, input.text].some(value => value !== undefined)) {
    throw new Error("Ineligible requests must not contain email fields.");
  }
  return input as Envelope;
}

// Kept from production v2: no generic id / Zap execution ID fallback.
function findZohoMessageId(value: unknown, depth = 0): string | null {
  if (depth > 4 || value === null || typeof value !== "object") return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findZohoMessageId(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  const record = value as Record<string, unknown>;
  for (const key of ["messageId", "message_id"]) {
    const candidate = record[key];
    if (typeof candidate === "string" && candidate.trim() !== "") return candidate;
    if (typeof candidate === "number" && Number.isFinite(candidate)) return String(candidate);
  }
  for (const key of ["data", "result", "results"]) {
    const found = findZohoMessageId(record[key], depth + 1);
    if (found) return found;
  }
  return null;
}

function assertNotExpired(input: Envelope): void {
  // Inside the side-effect step, not a memoized read-current-time step.
  const now = Math.floor(Date.now() / 1000);
  if (input.expires_at <= now || input.authorization_expires_at <= now) {
    throw new Error("Email authorization expired; no delivery attempted.");
  }
}

async function authorize(input: Envelope): Promise<void> {
  assertNotExpired(input);
  let response: Response;
  try {
    response = await sdk.fetch(PRODUCTION_AUTHORIZATION_URL, {
      method: "POST", connection: CALLBACK_AUTH_CONNECTION, redirect: "manual",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
      // Deliberately NO Relay idempotencyKey: never cache/reuse an authorization response.
    });
  } catch { throw new Error("Email authorization transport failed; stop without sending or callback."); }
  if (response.status !== 200 || response.redirected) {
    throw new Error(`Email authorization denied (HTTP ${response.status}); no delivery attempted.`);
  }
  let permit: Record<string, unknown>;
  try { permit = await response.json() as Record<string, unknown>; }
  catch { throw new Error("Invalid email authorization response."); }
  if (!permit || permit.authorized !== true || permit.request_id !== input.request_id ||
      permit.attempt_id !== input.attempt_id || permit.action !== (input.eligible ? "send" : "skip")) {
    throw new Error("Email authorization response does not match this request.");
  }
  assertNotExpired(input);
}

// Connection injects Authorization. No credentials or response bodies are logged here.
async function postCallback(body: Record<string, string>): Promise<{ status: number }> {
  let response: Response;
  try {
    response = await sdk.fetch(PRODUCTION_CALLBACK_URL, {
      method: "POST", connection: CALLBACK_AUTH_CONNECTION, redirect: "manual",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
  } catch { throw new Error("Callback transport failed; reconcile callback only, never resend email."); }
  if (!response.ok || response.redirected) throw new Error(`Callback POST failed with HTTP ${response.status}`);
  return { status: response.status };
}

export default defineDurable({
  name: "ketso-academy-student-account-emails-production",
  inputSchema: InputSchema,
  run: async (ctx, rawInput) => {
    assertCallbackConfigured();
    const input = validateEnvelope(InputSchema.parse(rawInput));
    // Authorization and side effect are ONE step. Never memoize authorization separately.
    // A replay of a completed step uses its recorded outcome and only retries the callback.
    // A restart of an incomplete step must re-authorize; D1 denies a previously consumed permit.
    const outcome = await ctx.step({
      name: input.eligible ? "send-zoho-mail" : "authorize-skipped-request-v2",
      maxAttempts: 1,
      run: async (): Promise<Outcome> => {
        await authorize(input);
        const common = { version: 2 as const, request_id: input.request_id,
          attempt_id: input.attempt_id, signature: input.signature };
        if (!input.eligible) return { ...common, path: "skipped" };
        let sendResult: unknown;
        try {
          sendResult = await sdk.runAction({
            app: "zoho-mail", action: "sendMail", actionType: "write", connection: "zoho_mail",
            // Supported SDK action-run deduplication; not a substitute for persistent D1 authorization.
            idempotencyKey: `ketso-email:${input.request_id}:${input.attempt_id}`,
            inputs: {
              toAddress: [input.to!], fromAddress: ZOHO_FROM_ADDRESS,
              subject: input.subject!, mailFormat: "plaintext", content: input.text!,
            },
          });
        } catch { throw new Error("Zoho delivery is uncertain. Do not resend; reconcile with staff."); }
        const providerMessageId = findZohoMessageId(sendResult);
        if (!providerMessageId) throw new Error("Zoho Mail did not return a message ID, so no success callback was sent");
        return { ...common, path: "sent", provider_message_id: providerMessageId };
      },
    });
    // Reject stale v1 journal data or a mismatched saved outcome before any callback.
    if (!outcome || outcome.version !== 2 || outcome.request_id !== input.request_id ||
        outcome.attempt_id !== input.attempt_id || outcome.signature !== input.signature ||
        outcome.path !== (input.eligible ? "sent" : "skipped") ||
        (input.eligible && (typeof outcome.provider_message_id !== "string" || !outcome.provider_message_id))) {
      throw new Error("Invalid durable delivery outcome; no callback attempted.");
    }
    const body: Record<string, string> = {
      request_id: input.request_id, attempt_id: input.attempt_id, status: outcome.path,
    };
    if (outcome.path === "sent") body.provider_message_id = outcome.provider_message_id!;
    await ctx.step(outcome.path === "sent" ? "post-sent-callback" : "post-skipped-callback",
      () => postCallback(body));
    return { path: outcome.path, request_id: input.request_id, attempt_id: input.attempt_id,
      ...(outcome.path === "sent" ? { provider_message_id: outcome.provider_message_id } : {}) };
  },
});
