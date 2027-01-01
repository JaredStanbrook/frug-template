import { LitElement, html, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { createIcons, User, LogOut, Loader2, CircleUser } from "lucide"; // Import the specific icons you need
import { api, redirectWithToast, toast } from "../lib/utils";

interface NavUser {
  firstName?: string | null;
  displayName?: string | null;
  email?: string | null;
}

@customElement("nav-user-menu")
export class NavUserMenu extends LitElement {
  @property({ type: Object }) user: NavUser | null = null;
  @state() private isOpen = false;
  @state() private isLoggingOut = false;

  createRenderRoot() {
    return this; // Render in Light DOM to inherit global Tailwind styles
  }

  connectedCallback() {
    super.connectedCallback();
    document.addEventListener("click", this.handleOutsideClick);
    document.addEventListener("keydown", this.handleKeydown);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener("click", this.handleOutsideClick);
    document.removeEventListener("keydown", this.handleKeydown);
  }

  // Lit Lifecycle: Called after every update/render
  updated() {
    createIcons({
      root: this, // Only scan inside this component
      icons: {
        User,
        LogOut,
        Loader2,
        CircleUser,
      },
    });
  }

  private toggle() {
    this.isOpen = !this.isOpen;
  }

  // composedPath is fixed when the click happens. e.target may be an icon that
  // has since been replaced by a re-render, which would look like "outside".
  private handleOutsideClick = (e: MouseEvent) => {
    if (!e.composedPath().includes(this)) this.isOpen = false;
  };

  private handleKeydown = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !this.isOpen) return;
    // Put focus back on the trigger if it was inside the menu.
    if (this.contains(document.activeElement)) this.querySelector("button")?.focus();
    this.isOpen = false;
  };

  private async handleLogout() {
    if (this.isLoggingOut) return;
    this.isLoggingOut = true;

    try {
      const response = await api.auth.logout.$post();
      if (!response.ok) throw new Error(`Logout failed: ${response.status}`);

      localStorage.removeItem("selectedProperty");
      redirectWithToast("/login", "Logged out successfully", "", "success");
    } catch (error) {
      console.error("Logout error:", error);
      toast("Error logging out", "Please try again", "error");
      this.isLoggingOut = false;
    }
  }

  render() {
    if (!this.user) return nothing;

    const itemClass =
      "relative flex w-full cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary";

    return html`
      <div class="relative">
        <button
          type="button"
          @click=${this.toggle}
          aria-expanded=${this.isOpen ? "true" : "false"}
          class="flex h-8 items-center gap-2 rounded-full border border-base-content/12 bg-base-200/50 pl-1 pr-3 hover:bg-base-300 transition-colors"
        >
          <div class="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10">
            <i data-lucide="circle-user" class="h-4 w-4 text-primary"></i>
          </div>
          <span class="text-sm font-medium">${this.user.firstName}</span>
        </button>

        ${
          this.isOpen
            ? html`
                <div
                  class="absolute right-0 top-full mt-2 w-56 rounded-lg border border-base-content/12 bg-base-100 p-1 text-base-content shadow-md animate-in fade-in zoom-in-95 motion-reduce:animate-none z-50"
                >
                  <div class="flex flex-col gap-1 px-2 py-1.5">
                    <p class="truncate text-sm font-semibold">
                      ${this.user.displayName || this.user.firstName}
                    </p>
                    <p class="truncate text-xs text-base-content/70">
                      ${this.user.email ?? "Guest"}
                    </p>
                  </div>
                  <div class="h-px bg-base-300 my-1"></div>

                  <a href="/profile" class="${itemClass} hover:bg-base-300">
                    <i data-lucide="user" class="mr-2 h-4 w-4"></i>
                    Profile
                  </a>

                  <div class="h-px bg-base-300 my-1"></div>

                  <button
                    type="button"
                    @click=${this.handleLogout}
                    ?disabled=${this.isLoggingOut}
                    class="${itemClass} text-error hover:bg-error/10 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    ${
                      this.isLoggingOut
                        ? html`<i data-lucide="loader-2" class="mr-2 h-4 w-4 animate-spin"></i>`
                        : html`<i data-lucide="log-out" class="mr-2 h-4 w-4"></i>`
                    }
                    ${this.isLoggingOut ? "Logging out..." : "Log out"}
                  </button>
                </div>
              `
            : nothing
        }
      </div>
    `;
  }
}
