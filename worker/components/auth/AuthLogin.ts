import { LitElement, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { api, getErrorMessage, nextPath, redirectWithToast } from "../lib/utils";
import type { ErrorResponse } from "../lib/utils";
import { startAuthentication } from "@simplewebauthn/browser";

type Factor = "totp" | "sms" | "security_key";
type SignInResponse = ErrorResponse & { ok: boolean };

/**
 * The sign-in page's behaviour, over the markup in views/pages/Login.tsx:
 * the tabs, one handler per way of signing in, and the second step when the
 * server holds a sign-in for extra security (403 `requireSecondFactor`).
 */
@customElement("auth-login")
export class AuthLogin extends LitElement {
  @property({ type: String, attribute: "default-tab" }) defaultTab = "password";
  @property({ type: String, attribute: "csrf-token" }) csrfToken = "";

  @state()
  private activeTab = "";

  @state()
  private isSubmitting = false;

  /** The second-step way chosen, for the code form. */
  private factor: Factor | null = null;

  // Use light DOM so Tailwind classes work
  protected createRenderRoot() {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    this.activeTab = this.defaultTab;
    this.setupTabSwitching();
    this.setupFormHandlers();
    this.activateTab(this.activeTab);
  }

  private setupTabSwitching() {
    const tabButtons = this.querySelectorAll<HTMLButtonElement>(".tab-btn");
    tabButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.getAttribute("data-tab");
        if (tab) this.switchTab(tab);
      });
    });
  }

  private switchTab(tab: string) {
    this.activeTab = tab;
    this.activateTab(tab);
  }

  private activateTab(tab: string) {
    const tabButtons = this.querySelectorAll<HTMLButtonElement>(".tab-btn");
    tabButtons.forEach((btn) => {
      if (btn.getAttribute("data-tab") === tab) {
        btn.setAttribute("data-state", "active");
      } else {
        btn.removeAttribute("data-state");
      }
    });

    const contentPanels = this.querySelectorAll<HTMLDivElement>("[data-content]");
    contentPanels.forEach((panel) => {
      panel.classList.toggle("hidden", panel.getAttribute("data-content") !== tab);
    });
  }

  private setupFormHandlers() {
    const on = (selector: string, handler: (e: Event) => void) =>
      this.querySelector<HTMLFormElement>(selector)?.addEventListener("submit", handler);

    on("#login-form", (e) => this.handlePasswordSubmit(e));
    on("#pin-login-form", (e) => this.handlePinSubmit(e));
    on("#passkey-login-form", (e) => this.handlePasskeySubmit(e));
    on("#email-code-form", (e) =>
      this.handleCodeSubmit(e, "email", {
        send: (email) => api.auth["email-code"].send.$post({ json: { email } }),
        login: (email, code) => api.auth["email-code"].login.$post({ json: { email, code } }),
      }),
    );
    on("#sms-login-form", (e) =>
      this.handleCodeSubmit(e, "phone", {
        send: (phone) => api.auth.sms.send.$post({ json: { phone } }),
        login: (phone, code) => api.auth.sms.login.$post({ json: { phone, code } }),
      }),
    );
    on("#second-step-form", (e) => this.handleSecondStepSubmit(e));

    this.querySelectorAll<HTMLButtonElement>("[data-factor]").forEach((btn) =>
      btn.addEventListener("click", () => this.chooseFactor(btn.dataset.factor as Factor)),
    );
  }

  private showError(message: string) {
    const errorContainer = this.querySelector<HTMLDivElement>("#login-error");
    const errorMsg = this.querySelector<HTMLSpanElement>("#login-error-msg");
    if (errorContainer && errorMsg) {
      errorMsg.textContent = message;
      errorContainer.classList.remove("hidden");
      setTimeout(() => {
        errorContainer.classList.add("hidden");
      }, 5000);
    }
  }

  /**
   * Signed in, held for a second step, or refused: every way of signing in
   * ends here with the server's answer.
   */
  private async finish(response: SignInResponse) {
    if (response.status === 403) {
      const data = (await response.json()) as { requireSecondFactor?: boolean; factors?: Factor[] };
      if (data.requireSecondFactor && data.factors?.length) {
        this.showSecondStep(data.factors);
        return;
      }
    }
    if (!response.ok) throw new Error(await getErrorMessage(response));
    redirectWithToast(nextPath(), "Login successful!", "Welcome to your dashboard.", "success");
  }

  /** Swap the sign-in tabs for the ways this account can confirm it's them. */
  private showSecondStep(factors: Factor[]) {
    this.querySelector("[slot=tabs]")?.classList.add("hidden");
    this.querySelectorAll("[data-content]").forEach((p) => p.classList.add("hidden"));
    this.querySelector("[data-second-step]")?.classList.remove("hidden");
    // The `hidden` attribute, not the class: the buttons' own `flex` wins over it.
    // A choice of one is no choice, so then none show.
    this.querySelectorAll<HTMLButtonElement>("[data-factor]").forEach((btn) => {
      btn.hidden = factors.length === 1 || !factors.includes(btn.dataset.factor as Factor);
    });
    // One way only: take it, rather than offer a choice of one. After the
    // submit that got here has finished, or its busy flag turns this away.
    if (factors.length === 1) setTimeout(() => this.chooseFactor(factors[0]));
    else this.querySelector<HTMLButtonElement>("[data-factor]:not([hidden])")?.focus();
  }

  private remember() {
    return this.querySelector<HTMLInputElement>("#trust-device")?.checked ?? false;
  }

  private async chooseFactor(factor: Factor) {
    if (this.isSubmitting) return;
    this.factor = factor;
    const form = this.querySelector<HTMLFormElement>("#second-step-form")!;
    const label = this.querySelector<HTMLLabelElement>('label[for="second-step-code"]')!;

    if (factor === "security_key") {
      form.classList.add("hidden");
      this.isSubmitting = true;
      try {
        const optRes = await api.auth["2fa"].key.options.$post();
        if (!optRes.ok) throw new Error(await getErrorMessage(optRes));
        const { challengeId, ...options } = (await optRes.json()) as any;
        const response = await startAuthentication({ optionsJSON: options });
        await this.finish(
          await api.auth["2fa"].verify.$post({
            json: { factor, response, challengeId, remember: this.remember() },
          }),
        );
      } catch (error: any) {
        this.showError(
          error.name === "NotAllowedError"
            ? "No security key was used. Try again, or choose another way."
            : error.message,
        );
      } finally {
        this.isSubmitting = false;
      }
      return;
    }

    if (factor === "sms") {
      this.isSubmitting = true;
      try {
        const res = await api.auth["2fa"].sms.send.$post();
        if (!res.ok) throw new Error(await getErrorMessage(res));
        const { ending } = (await res.json()) as { ending: string };
        label.textContent = `The code we texted to your mobile ending ${ending}`;
      } catch (error: any) {
        this.showError(error.message);
        return;
      } finally {
        this.isSubmitting = false;
      }
    } else {
      label.textContent = "The 6-digit code from your authenticator app";
    }
    form.classList.remove("hidden");
    form.querySelector<HTMLInputElement>("input")?.focus();
  }

  private async handleSecondStepSubmit(e: Event) {
    e.preventDefault();
    if (this.isSubmitting || !this.factor) return;
    const form = e.target as HTMLFormElement;
    const code = (form.elements.namedItem("code") as HTMLInputElement).value;
    this.isSubmitting = true;
    this.disableSubmitButton(form);
    try {
      await this.finish(
        await api.auth["2fa"].verify.$post({
          json: { factor: this.factor, code, remember: this.remember() },
        }),
      );
    } catch (error: any) {
      this.showError(error.message);
    } finally {
      this.isSubmitting = false;
      this.enableSubmitButton(form);
    }
  }

  private async handlePasswordSubmit(e: Event) {
    e.preventDefault();
    if (this.isSubmitting) return;

    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    if (!email || !password) {
      this.showError("Email and password are required");
      return;
    }

    this.isSubmitting = true;
    this.disableSubmitButton(form);
    try {
      await this.finish(await api.auth.login.$post({ json: { email, password } }));
    } catch (error: any) {
      this.showError(error.message);
    } finally {
      this.isSubmitting = false;
      this.enableSubmitButton(form);
    }
  }

  private async handlePinSubmit(e: Event) {
    e.preventDefault();
    if (this.isSubmitting) return;

    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);
    const email = formData.get("email") as string;
    const pin = formData.get("pin") as string;

    if (!email || !pin) {
      this.showError("Email and PIN are required");
      return;
    }
    if (!/^\d{4,6}$/.test(pin)) {
      this.showError("PIN must be 4-6 digits");
      return;
    }

    this.isSubmitting = true;
    this.disableSubmitButton(form);
    try {
      await this.finish(await api.auth.login.$post({ json: { email, pin } }));
    } catch (error: any) {
      this.showError(error.message);
    } finally {
      this.isSubmitting = false;
      this.enableSubmitButton(form);
    }
  }

  /**
   * A tab that sends a code and then signs in with it (Email, Text). The
   * first press sends; the code field then appears and the button signs in.
   */
  private async handleCodeSubmit(
    e: Event,
    field: string,
    calls: {
      send: (to: string) => Promise<SignInResponse>;
      login: (to: string, code: string) => Promise<SignInResponse>;
    },
  ) {
    e.preventDefault();
    if (this.isSubmitting) return;

    const form = e.target as HTMLFormElement;
    const to = (form.elements.namedItem(field) as HTMLInputElement).value;
    const codeBox = form.querySelector<HTMLElement>("[data-code]")!;
    const codeInput = form.elements.namedItem("code") as HTMLInputElement;
    const button = form.querySelector<HTMLButtonElement>("button:not([type='button'])")!;
    const sent = !codeBox.classList.contains("hidden");

    this.isSubmitting = true;
    this.disableSubmitButton(form);
    try {
      if (!sent) {
        const res = await calls.send(to);
        if (!res.ok) throw new Error(await getErrorMessage(res));
        codeBox.classList.remove("hidden");
        codeInput.required = true;
        button.setAttribute("data-original-text", "Sign in");
        codeInput.focus();
        return;
      }
      await this.finish(await calls.login(to, codeInput.value));
    } catch (error: any) {
      this.showError(error.message);
    } finally {
      this.isSubmitting = false;
      this.enableSubmitButton(form);
    }
  }

  private async handlePasskeySubmit(e: Event) {
    e.preventDefault();
    if (this.isSubmitting) return;

    const form = e.target as HTMLFormElement;
    const email = new FormData(form).get("email") as string;
    if (!email) {
      this.showError("Email is required");
      return;
    }

    this.isSubmitting = true;
    this.disableSubmitButton(form);
    try {
      const optRes = await api.auth.passkey.login.options.$post({ json: { email } });
      if (!optRes.ok) throw new Error(await getErrorMessage(optRes));
      const options = await optRes.json();

      const authResp = await startAuthentication({ optionsJSON: options });

      await this.finish(
        await api.auth.passkey.login.verify.$post({
          json: { email, response: authResp, challengeId: options.challengeId },
        }),
      );
    } catch (error: any) {
      // The browser says the same for cancelled, timed out and no passkey here.
      this.showError(
        error.name === "NotAllowedError"
          ? "No passkey was used. Try again, or sign in another way."
          : error.message,
      );
    } finally {
      this.isSubmitting = false;
      this.enableSubmitButton(form);
    }
  }

  private disableSubmitButton(form: HTMLFormElement) {
    const btn = form.querySelector<HTMLButtonElement>("button:not([type='button'])");
    if (btn) {
      btn.disabled = true;
      if (!btn.hasAttribute("data-original-text")) {
        btn.setAttribute("data-original-text", btn.textContent || "");
      }
      btn.textContent = "Please wait...";
    }
  }

  private enableSubmitButton(form: HTMLFormElement) {
    const btn = form.querySelector<HTMLButtonElement>("button:not([type='button'])");
    if (btn) {
      btn.disabled = false;
      const originalText = btn.getAttribute("data-original-text");
      if (originalText) btn.textContent = originalText;
    }
  }

  render() {
    return html`<slot></slot>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "auth-login": AuthLogin;
  }
}
