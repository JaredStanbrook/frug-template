import { LitElement, html, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { startAuthentication } from "@simplewebauthn/browser";
import { api, getErrorMessage } from "../lib/utils";

type Method = "password" | "passkey" | "totp" | "email" | "sms";

const LABEL: Record<Method, string> = {
  password: "Password",
  passkey: "Passkey",
  totp: "Authenticator",
  email: "Email code",
  sms: "Text code",
};

const BUTTON =
  "inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm font-medium disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
const PRIMARY = `${BUTTON} bg-primary text-primary-content hover:bg-primary/90`;
const SECONDARY = `${BUTTON} border border-base-content/50 bg-base-200 hover:bg-base-300`;
const INPUT =
  "flex h-11 w-full rounded-lg border border-base-content/50 bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

/**
 * "Confirm it's you", before a change to how the account signs in. Opened by
 * `withReauth` (lib/utils.ts) with the ways the server says this account may
 * use; resolves true once POST /api/auth/reauth accepts one.
 */
@customElement("reauth-dialog")
export class ReauthDialog extends LitElement {
  @property({ type: Array }) methods: Method[] = [];
  @state() private method: Method = "password";
  @state() private sentTo = "";
  @state() private error = "";
  @state() private busy = false;
  @state() private value = "";
  done: (ok: boolean) => void = () => {};

  createRenderRoot() {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    this.method = this.methods[0];
  }

  firstUpdated() {
    const dialog = this.querySelector("dialog")!;
    dialog.addEventListener("close", () => this.finish(dialog.returnValue === "ok"));
    dialog.showModal();
  }

  private finish(ok: boolean) {
    this.done(ok);
    this.remove();
  }

  private pick(method: Method) {
    this.method = method;
    this.sentTo = "";
    this.value = "";
    this.error = "";
  }

  private async run(work: () => Promise<{ status: number; ok: boolean } & any>) {
    this.busy = true;
    this.error = "";
    try {
      const res = await work();
      if (!res.ok) throw new Error(await getErrorMessage(res));
      return res;
    } catch (e: any) {
      this.error =
        e?.name === "NotAllowedError" ? "Cancelled or timed out. Try again." : e?.message;
      return null;
    } finally {
      this.busy = false;
    }
  }

  private async send() {
    const via = this.method as "email" | "sms";
    const res = await this.run(() => api.auth.reauth.send.$post({ json: { via } }));
    if (res) {
      const data = (await res.json()) as { ending?: string; email?: string };
      this.sentTo = data.ending ? `your mobile ending ${data.ending}` : (data.email ?? "you");
    }
  }

  private async submit(e: Event) {
    e.preventDefault();
    const method = this.method;
    const ok = await this.run(async () => {
      if (method === "passkey") {
        const opt = await api.auth.reauth.options.$post();
        if (!opt.ok) return opt;
        const { challengeId, ...options } = (await opt.json()) as any;
        const response = await startAuthentication({ optionsJSON: options });
        return api.auth.reauth.$post({ json: { method, response, challengeId } });
      }
      return api.auth.reauth.$post({
        json:
          method === "password" ? { method, password: this.value } : { method, code: this.value },
      });
    });
    if (ok) this.querySelector("dialog")!.close("ok");
  }

  private field() {
    const m = this.method;
    if (m === "passkey") {
      return html`<p class="text-sm text-base-content/70">
        Use a passkey or security key on this account.
      </p>`;
    }
    if ((m === "email" || m === "sms") && !this.sentTo) {
      return html`<button
        type="button"
        class=${SECONDARY}
        ?disabled=${this.busy}
        @click=${this.send}
      >
        ${m === "email" ? "Email me a code" : "Text me a code"}
      </button>`;
    }
    const isPassword = m === "password";
    const label = isPassword
      ? "Your password"
      : m === "totp"
        ? "The 6-digit code from your authenticator app"
        : `The code we sent to ${this.sentTo}`;
    return html`<div class="grid gap-2">
      <label for="reauth-value" class="text-sm font-medium">${label}</label>
      <input
        id="reauth-value"
        class=${INPUT}
        type=${isPassword ? "password" : "text"}
        autocomplete=${isPassword ? "current-password" : "one-time-code"}
        inputmode=${isPassword ? "text" : "numeric"}
        required
        autofocus
        .value=${this.value}
        @input=${(e: Event) => (this.value = (e.target as HTMLInputElement).value)}
      />
    </div>`;
  }

  render() {
    const needsCode = (this.method === "email" || this.method === "sms") && !this.sentTo;
    return html`<dialog
      aria-labelledby="reauth-title"
      class="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-base-content/50 bg-base-100 p-6 text-base-content backdrop:bg-base-300/80"
    >
      <form @submit=${this.submit} class="grid gap-4">
        <div class="space-y-1.5">
          <h2 id="reauth-title" class="text-lg font-semibold text-balance">Confirm it's you</h2>
          <p class="text-sm text-base-content/70 text-pretty">
            You're changing how this account signs in, so we need to check it's you first.
          </p>
        </div>
        ${
          this.methods.length > 1
            ? html`<div class="flex flex-wrap gap-2" role="group" aria-label="Confirm with">
                ${this.methods.map(
                  (m) =>
                    html`<button
                      type="button"
                      class=${m === this.method ? PRIMARY : SECONDARY}
                      aria-pressed=${m === this.method}
                      @click=${() => this.pick(m)}
                    >
                      ${LABEL[m]}
                    </button>`,
                )}
              </div>`
            : nothing
        }
        ${this.methods.length ? this.field() : html`<p class="text-sm">There's no way to confirm it's you on this account.</p>`}
        ${this.error ? html`<p role="alert" class="text-sm text-error">${this.error}</p>` : nothing}
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class=${SECONDARY}
            @click=${() => this.querySelector("dialog")!.close()}
          >
            Cancel
          </button>
          ${
            needsCode || !this.methods.length
              ? nothing
              : html`<button type="submit" class=${PRIMARY} ?disabled=${this.busy}>
                  ${this.busy ? "Checking..." : "Confirm"}
                </button>`
          }
        </div>
      </form>
    </dialog>`;
  }
}

/** Show the dialog; true once the person has confirmed it's them. */
export const askToReauth = (methods: string[]) =>
  new Promise<boolean>((resolve) => {
    const el = document.createElement("reauth-dialog");
    el.methods = methods as Method[];
    el.done = resolve;
    document.body.appendChild(el);
  });

declare global {
  interface HTMLElementTagNameMap {
    "reauth-dialog": ReauthDialog;
  }
}
