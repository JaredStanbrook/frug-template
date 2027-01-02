import type { CountryCode } from "libphonenumber-js/min";
import { internationalMobile, mobileCountries, mobileDraft } from "../lib/profile-mobile";
import { LitElement, html, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { startRegistration } from "@simplewebauthn/browser";
import { api, getErrorMessage, redirectWithToast, toast, withReauth } from "../lib/utils";

// --- 1. Editable Display Name (and, with field="phoneNumber", the mobile) ---
@customElement("profile-editable-name")
export class ProfileEditableName extends LitElement {
  @property() value = "";
  /** The profile field it edits: "displayName" (default) or "phoneNumber". */
  @property() field: "displayName" | "phoneNumber" = "displayName";
  /** The field's name, for the input's label. */
  @property() label = "Display name";
  @property() locale = "en";
  @property({ attribute: "calling-code" }) callingCode = "";
  @state() private country?: CountryCode;
  @state() private mobileError = "";
  @state() private isEditing = false;
  @state() private isLoading = false;
  @state() private draftValue = "";

  createRenderRoot() {
    return this;
  }

  startEdit() {
    if (this.field === "phoneNumber") {
      const draft = mobileDraft(this.value, this.locale, this.callingCode);
      this.country = draft.country;
      this.draftValue = draft.number;
      this.mobileError = "";
    } else {
      this.draftValue = this.value;
    }
    this.isEditing = true;
    this.updateComplete.then(() => this.querySelector("input")?.focus());
  }

  async save() {
    if (this.isLoading) return;
    const draft = this.draftValue.trim();
    if (!draft) {
      if (this.field === "phoneNumber") this.mobileError = "Enter your mobile number.";
      return;
    }
    const value = this.field === "phoneNumber" ? internationalMobile(draft, this.country) : draft;
    if (!value) {
      this.mobileError =
        "Choose a country and enter a valid mobile number, or paste its full international number.";
      return;
    }
    this.mobileError = "";
    this.isLoading = true;

    try {
      const res = await withReauth(() => api.auth.me.$patch({ json: { [this.field]: value } }));

      if (!res.ok) throw new Error(await getErrorMessage(res));

      // A new number is unconfirmed: reload so the page offers to confirm it.
      if (this.field === "phoneNumber") {
        redirectWithToast("/profile", "Mobile number saved", "Confirm it with a texted code.");
        return;
      }
      this.value = value;
      this.isEditing = false;
      toast("Profile updated", `${this.label} changed`, "success");
    } catch (error: any) {
      toast("Could not update profile", error?.message || "Try again.", "error");
    } finally {
      this.isLoading = false;
    }
  }

  render() {
    if (this.isEditing) {
      return html`
        <form
          @submit=${(e: Event) => {
            e.preventDefault();
            this.save();
          }}
          @keydown=${(e: KeyboardEvent) => {
            if (e.key === "Escape") this.isEditing = false;
          }}
          class="flex flex-wrap items-center gap-2 max-w-sm animate-in fade-in zoom-in-95"
        >
          ${
            this.field === "phoneNumber"
              ? html`
                  <label class="w-full text-sm font-medium">
                    Country calling code
                    <select
                      autocomplete="tel-country-code"
                      .value=${this.country ?? ""}
                      @change=${(event: Event) => {
                        this.country = ((event.target as HTMLSelectElement).value || undefined) as
                          CountryCode | undefined;
                        this.mobileError = "";
                      }}
                      class="mt-1 block h-11 w-full rounded-lg border border-base-content/50 bg-base-100 px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                    >
                      <option value="">Choose a country</option>
                      ${mobileCountries(this.locale).map(
                        ({ country, name, code }) => html`
                          <option value=${country} ?selected=${this.country === country}>
                            ${name} (+${code})
                          </option>
                        `,
                      )}
                    </select>
                  </label>
                `
              : nothing
          }
          <input
            type=${this.field === "phoneNumber" ? "tel" : "text"}
            autocomplete=${this.field === "phoneNumber" ? "tel-national" : "name"}
            aria-label=${this.label}
            placeholder=${this.field === "phoneNumber" ? "Mobile number" : nothing}
            aria-invalid=${this.mobileError ? "true" : nothing}
            .value=${this.draftValue}
            @input=${(e: Event) => {
              this.draftValue = (e.target as HTMLInputElement).value;
              this.mobileError = "";
            }}
            class="flex h-11 min-w-28 flex-1 rounded-lg border border-base-content/50 bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
          />
          <button
            @click=${this.save}
            ?disabled=${this.isLoading}
            class="inline-flex h-11 items-center justify-center rounded-lg bg-primary px-3 text-xs font-medium text-primary-content shadow hover:bg-primary/90 disabled:opacity-50"
          >
            ${this.isLoading ? "..." : "Save"}
          </button>
          <button
            @click=${() => (this.isEditing = false)}
            class="inline-flex h-11 items-center justify-center rounded-lg border border-base-content/50 bg-base-200 px-3 text-xs font-medium shadow-sm hover:bg-base-300 hover:text-base-content"
          >
            Cancel
          </button>
          ${this.mobileError ? html`<p role="alert" class="w-full text-sm text-error">${this.mobileError}</p>` : nothing}
        </form>
      `;
    }

    return html`
      <div class="flex items-center gap-2 group">
        <span class="font-medium">${this.value || "Not set"}</span>
        <button
          @click=${this.startEdit}
          aria-label=${"Edit " + this.label.toLowerCase()}
          class="inline-flex h-11 shrink-0 items-center rounded-lg border border-base-content/50 bg-base-200 -my-2 px-3 text-sm font-medium hover:bg-base-300 hover:text-base-content"
        >
          Edit
        </button>
      </div>
    `;
  }
}

// --- 2. Change Password Modal ---
@customElement("profile-password-modal")
export class ProfilePasswordModal extends LitElement {
  /** Off for an account made with a passkey: then this sets a first password. */
  @property({ type: Boolean, attribute: "has-password" }) hasPassword = false;
  @state() private isOpen = false;
  @state() private isLoading = false;

  createRenderRoot() {
    return this;
  }

  async open() {
    this.isOpen = true;
    await this.updateComplete; // wait until the pop-up exists
    this.querySelector("input")?.focus();
  }

  async close() {
    this.isOpen = false;
    await this.updateComplete;
    this.querySelector("button")?.focus(); // back to the trigger
  }

  async handleSubmit(e: Event) {
    e.preventDefault();
    this.isLoading = true;
    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);

    try {
      const json = Object.fromEntries(formData) as { currentPassword: string; newPassword: string };
      const res = this.hasPassword
        ? await api.auth["change-password"].$post({ json })
        : await withReauth(() =>
            api.auth["set-password"].$post({ json: { newPassword: json.newPassword } }),
          );

      if (!res.ok) throw new Error(await getErrorMessage(res));

      if (!this.hasPassword) {
        // The page now has a password to show: load it again, toast after.
        redirectWithToast("/profile", "Password set", "You can sign in with it too now.");
        return;
      }
      form.reset();
      this.close();
      toast("Success", "Password updated successfully", "success");
    } catch (error: any) {
      toast("Error", error?.message || "Failed to update password", "error");
    } finally {
      this.isLoading = false;
    }
  }

  render() {
    return html`
      <button
        @click=${this.open}
        class="inline-flex items-center justify-center rounded-lg text-sm font-medium border border-base-content/50 bg-base-200 hover:bg-base-300 hover:text-base-content h-11 px-4"
      >
        ${this.hasPassword ? "Change password" : "Set a password"}
      </button>

      ${
        this.isOpen
          ? html`
              <div
                tabindex="-1"
                @keydown=${(e: KeyboardEvent) => {
                  if (e.key === "Escape") this.close();
                }}
                class="fixed inset-0 z-50 bg-base-200/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
              >
                <div
                  role="dialog"
                  aria-label=${this.hasPassword ? "Change password" : "Set a password"}
                  class="grid w-full max-w-lg gap-4 border bg-base-200 p-6 shadow-lg sm:rounded-lg animate-in zoom-in-95 slide-in-from-bottom-5 relative"
                >
                  <div class="flex flex-col space-y-1.5 text-center sm:text-left">
                    <h2 class="text-lg font-semibold leading-none tracking-tight">
                      ${this.hasPassword ? "Change password" : "Set a password"}
                    </h2>
                    <p class="text-sm text-base-content/70">
                      ${
                        this.hasPassword
                          ? "Enter your current password to set a new one."
                          : "Then you can sign in with your email and this, as well as your passkey."
                      }
                    </p>
                  </div>

                  <form @submit=${this.handleSubmit} class="grid gap-4 py-4">
                    ${
                      this.hasPassword
                        ? html`<div class="grid gap-2">
                            <label for="current-password" class="text-sm font-medium"
                              >Current password</label
                            >
                            <input
                              id="current-password"
                              name="currentPassword"
                              type="password"
                              autocomplete="current-password"
                              required
                              class="flex h-11 w-full rounded-lg border border-base-content/50 bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                            />
                          </div>`
                        : nothing
                    }
                    <div class="grid gap-2">
                      <label for="new-password" class="text-sm font-medium">
                        ${this.hasPassword ? "New password" : "Password"}
                      </label>
                      <input
                        id="new-password"
                        name="newPassword"
                        type="password"
                        autocomplete="new-password"
                        required
                        minlength="8"
                        class="flex h-11 w-full rounded-lg border border-base-content/50 bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                      />
                    </div>

                    <div
                      class="flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2 gap-2"
                    >
                      <button
                        type="button"
                        @click=${this.close}
                        class="inline-flex items-center justify-center rounded-lg text-sm font-medium border border-base-content/50 bg-base-200 hover:bg-base-300 h-11 px-4"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        ?disabled=${this.isLoading}
                        class="inline-flex items-center justify-center rounded-lg text-sm font-medium bg-primary text-primary-content hover:bg-primary/90 h-11 px-4 disabled:opacity-50"
                      >
                        ${
                          this.isLoading
                            ? "Saving..."
                            : this.hasPassword
                              ? "Update password"
                              : "Set password"
                        }
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            `
          : nothing
      }
    `;
  }
}

// --- 3. Add a passkey, to an account made either way; with kind="security_key",
// a security key for the second step instead ---
@customElement("profile-passkey-button")
export class ProfilePasskeyButton extends LitElement {
  @property({ type: String }) kind: "passkey" | "security_key" = "passkey";
  @state() private isLoading = false;

  createRenderRoot() {
    return this;
  }

  async add() {
    const key = this.kind === "security_key";
    const calls = key ? api.auth["security-keys"] : api.auth.passkey.add;
    const noun = key ? "security key" : "passkey";
    this.isLoading = true;
    try {
      const optRes = await withReauth(() => calls.options.$post());
      if (!optRes.ok) throw new Error(await getErrorMessage(optRes));
      const { challengeId, ...options } = (await optRes.json()) as any;

      // The device makes it: face, fingerprint, screen lock or a touch of the key.
      const response = await startRegistration({ optionsJSON: options });

      const verRes = await calls.verify.$post({
        json: { challengeId, response: response as any },
      });
      if (!verRes.ok) throw new Error(await getErrorMessage(verRes));
      redirectWithToast(
        "/profile",
        key ? "Security key added" : "Passkey added",
        key ? "You'll be asked for it after you sign in." : "Sign in with it next time.",
      );
    } catch (error: any) {
      toast(
        `No ${noun} added`,
        error?.name === "NotAllowedError"
          ? // The browser says the same for cancelled, timed out and refused.
            "It was cancelled or timed out. Try again when you're ready."
          : error?.name === "InvalidStateError"
            ? `This ${noun} is already on your account.`
            : error?.message || "Something went wrong. Try again.",
        "error",
      );
      this.isLoading = false;
    }
  }

  render() {
    return html`<button
      @click=${this.add}
      ?disabled=${this.isLoading}
      class="inline-flex shrink-0 items-center justify-center rounded-lg text-sm font-medium border border-base-content/50 bg-base-200 hover:bg-base-300 hover:text-base-content h-11 px-4 disabled:opacity-50"
    >
      ${
        this.isLoading
          ? "Waiting for your device..."
          : this.kind === "security_key"
            ? "Add a security key"
            : "Add a passkey"
      }
    </button>`;
  }
}

// --- 3b. Text-message codes as a second step: on or off ---
@customElement("profile-sms-2fa")
export class ProfileSms2fa extends LitElement {
  @property({ type: Boolean }) enabled = false;
  @state() private isLoading = false;

  createRenderRoot() {
    return this;
  }

  async toggle() {
    this.isLoading = true;
    try {
      const res = await withReauth(() =>
        api.auth["sms-2fa"].$post({ json: { enabled: !this.enabled } }),
      );
      if (!res.ok) throw new Error(await getErrorMessage(res));
      redirectWithToast(
        "/profile",
        this.enabled ? "Text codes off" : "Text codes on",
        this.enabled ? "We won't text you a code at sign-in." : "We'll text you a code at sign-in.",
      );
    } catch (error: any) {
      toast("Not changed", error?.message || "Try again.", "error");
      this.isLoading = false;
    }
  }

  render() {
    return html`<button
      @click=${this.toggle}
      ?disabled=${this.isLoading}
      class="inline-flex shrink-0 items-center justify-center rounded-lg text-sm font-medium border border-base-content/50 bg-base-200 hover:bg-base-300 h-11 px-4 disabled:opacity-50"
    >
      ${this.enabled ? "Turn off" : "Turn on"}
    </button>`;
  }
}

// --- 3c. Remove one thing (a security key, a trusted device) by its API path ---
@customElement("profile-remove-button")
export class ProfileRemoveButton extends LitElement {
  /** Same-origin API path answered by DELETE, e.g. /api/auth/security-keys/<id>. */
  @property({ type: String }) url = "";
  @property({ type: String }) label = "Remove";
  @property({ type: String }) confirm = "";
  @property({ type: String }) done = "Removed";
  @state() private isLoading = false;

  createRenderRoot() {
    return this;
  }

  async run() {
    if (this.confirm && !window.confirm(this.confirm)) return;
    this.isLoading = true;
    try {
      const res = await withReauth(() =>
        fetch(this.url, { method: "DELETE", credentials: "same-origin" }),
      );
      if (!res.ok) throw new Error(await getErrorMessage(res));
      redirectWithToast("/profile", this.done, "");
    } catch (error: any) {
      toast("Not removed", error?.message || "Try again.", "error");
      this.isLoading = false;
    }
  }

  render() {
    return html`<button
      @click=${this.run}
      ?disabled=${this.isLoading}
      class="inline-flex shrink-0 items-center justify-center rounded-lg text-sm font-medium border border-base-content/50 bg-base-200 hover:bg-base-300 h-11 px-4 disabled:opacity-50"
    >
      ${this.label}
    </button>`;
  }
}

// --- 4. Confirm the mobile number with a texted code ---
@customElement("profile-phone-verify")
export class ProfilePhoneVerify extends LitElement {
  @state() private sentTo = "";
  @state() private code = "";
  @state() private isLoading = false;

  createRenderRoot() {
    return this;
  }

  async send() {
    this.isLoading = true;
    try {
      const res = await api.auth.phone.send.$post();
      if (!res.ok) throw new Error(await getErrorMessage(res));
      const { ending } = (await res.json()) as { ending: string };
      this.sentTo = ending;
    } catch (error: any) {
      toast("No code sent", error?.message || "Try again.", "error");
    } finally {
      this.isLoading = false;
    }
  }

  async verify(e: Event) {
    e.preventDefault();
    this.isLoading = true;
    try {
      const res = await api.auth.phone.verify.$post({ json: { code: this.code } });
      if (!res.ok) throw new Error(await getErrorMessage(res));
      redirectWithToast("/profile", "Mobile confirmed", "You can now sign in with a texted code.");
    } catch (error: any) {
      toast("Not confirmed", error?.message || "Try again.", "error");
      this.isLoading = false;
    }
  }

  render() {
    const button =
      "inline-flex h-11 shrink-0 items-center justify-center rounded-lg border border-base-content/50 bg-base-200 px-4 text-sm font-medium hover:bg-base-300 disabled:opacity-50";
    if (!this.sentTo) {
      return html`<button @click=${this.send} ?disabled=${this.isLoading} class=${button}>
        ${this.isLoading ? "Sending..." : "Text me a code"}
      </button>`;
    }
    return html`
      <form @submit=${this.verify} class="flex max-w-sm flex-col gap-2">
        <label for="phone-code" class="text-sm text-base-content/70">
          The code we texted to the number ending ${this.sentTo}
        </label>
        <div class="flex items-center gap-2">
          <input
            id="phone-code"
            inputmode="numeric"
            autocomplete="one-time-code"
            pattern="\\d{6}"
            maxlength="6"
            required
            .value=${this.code}
            @input=${(e: Event) => (this.code = (e.target as HTMLInputElement).value)}
            class="flex h-11 w-32 rounded-lg border border-base-content/50 bg-transparent px-3 font-mono tabular-nums tracking-widest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
          <button type="submit" ?disabled=${this.isLoading} class=${button}>Confirm</button>
        </div>
        <button
          type="button"
          @click=${this.send}
          ?disabled=${this.isLoading}
          class="self-start text-sm underline"
        >
          Send a new code
        </button>
      </form>
    `;
  }
}

// --- 5. Delete Account Modal ---
@customElement("profile-delete-modal")
export class ProfileDeleteModal extends LitElement {
  @state() private isOpen = false;
  @state() private confirmText = "";
  @state() private isLoading = false;

  createRenderRoot() {
    return this;
  }

  async open() {
    this.isOpen = true;
    await this.updateComplete; // wait until the pop-up exists
    this.querySelector("input")?.focus();
  }

  close() {
    this.isOpen = false;
    this.confirmText = "";
  }

  async handleDelete() {
    if (this.confirmText !== "DELETE") return;
    this.isLoading = true;

    try {
      const res = await withReauth(() => api.auth.me.$delete());
      if (!res.ok) throw new Error(await getErrorMessage(res));
      window.location.href = "/register";
    } catch (error: any) {
      toast("Account not deleted", error?.message || "Try again.", "error");
      this.isLoading = false;
    }
  }

  render() {
    return html`
      <button
        @click=${this.open}
        class="inline-flex items-center justify-center rounded-lg text-sm font-medium bg-error text-error-content hover:bg-error/90 h-11 px-4"
      >
        Delete account
      </button>

      ${
        this.isOpen
          ? html`
              <div
                tabindex="-1"
                @keydown=${(e: KeyboardEvent) => {
                  if (e.key === "Escape") this.close();
                }}
                class="fixed inset-0 z-50 bg-base-200/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
              >
                <div
                  class="grid w-full max-w-lg gap-4 border bg-base-200 p-6 shadow-lg sm:rounded-lg animate-in zoom-in-95 relative"
                >
                  <div class="flex flex-col space-y-1.5">
                    <h2 class="text-lg font-semibold text-error">Are you absolutely sure?</h2>
                    <p class="text-sm text-base-content/70">
                      This action cannot be undone. This will permanently delete your account.
                    </p>
                  </div>

                  <div class="grid gap-2 py-4">
                    <label class="text-sm font-medium"
                      >Type <span class="font-mono font-bold">DELETE</span> to confirm</label
                    >
                    <input
                      @input=${(e: Event) =>
                        (this.confirmText = (e.target as HTMLInputElement).value)}
                      class="flex h-11 w-full rounded-lg border border-base-content/50 bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                      placeholder="DELETE"
                    />
                  </div>

                  <div class="flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2 gap-2">
                    <button
                      @click=${this.close}
                      class="inline-flex items-center justify-center rounded-lg text-sm font-medium border border-base-content/50 bg-base-200 hover:bg-base-300 h-11 px-4"
                    >
                      Cancel
                    </button>
                    <button
                      @click=${this.handleDelete}
                      ?disabled=${this.confirmText !== "DELETE" || this.isLoading}
                      class="inline-flex items-center justify-center rounded-lg text-sm font-medium bg-error text-error-content hover:bg-error/90 h-11 px-4 disabled:opacity-50"
                    >
                      ${this.isLoading ? "Deleting..." : "Confirm Deletion"}
                    </button>
                  </div>
                </div>
              </div>
            `
          : nothing
      }
    `;
  }
}
