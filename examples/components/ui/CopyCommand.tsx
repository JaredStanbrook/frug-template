/**
 * A shell command with a Copy button. One document-level listener handles
 * every `[data-copy]` button, however often a boosted navigation brings the
 * page back (the same flag the template's home page sets).
 */
export const CopyCommand = ({
  command,
  class: className = "",
}: {
  command: string;
  class?: string;
}) => (
  <div class={`flex min-w-0 items-center rounded-md border bg-base-100 ${className}`}>
    {/* tabindex: a long command scrolls, and a keyboard can only scroll what it can focus. */}
    <code
      tabindex={0}
      class="min-w-0 flex-1 overflow-x-auto py-3 pr-4 pl-3 font-mono text-sm whitespace-nowrap focus-visible:outline-2 focus-visible:outline-primary"
    >
      {command}
    </code>
    <button
      type="button"
      data-copy={command}
      class="inline-flex h-11 shrink-0 items-center border-l px-3 text-sm font-medium text-base-content/70 transition-colors hover:text-base-content"
    >
      Copy
    </button>
    <script
      dangerouslySetInnerHTML={{
        __html: `if (!window.__copyButtons) {
  window.__copyButtons = true;
  document.addEventListener("click", (e) => {
    const button = e.target.closest("[data-copy]");
    if (!button) return;
    navigator.clipboard.writeText(button.dataset.copy).then(() => {
      button.textContent = "Copied";
      setTimeout(() => (button.textContent = "Copy"), 1500);
    });
  });
}`,
      }}
    />
  </div>
);
