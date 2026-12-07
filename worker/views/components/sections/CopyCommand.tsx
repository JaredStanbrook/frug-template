// Adapted from HyperUI application/code-blocks #1 (MIT) https://hyperui.dev/components/application/code-blocks
/**
 * A shell command with a Copy button. HyperUI's script found each button by
 * an id; here one document-level listener handles every
 * `[data-copy-command]` button, however often a boosted navigation brings the
 * page back, and tells screen readers through the block's live region.
 *
 * Copying swaps the clipboard for a check and "Copy" for "Copied" for a
 * moment (`data-copied` on the button); both labels hold their space, so
 * nothing beside the button moves. Inside a `data-reveal` element the
 * command types itself on wider screens (`sm:type-in`); a phone, where a
 * long command wraps, just shows it.
 */
export const CopyCommand = ({
  command,
  class: className = "",
}: {
  command: string;
  class?: string;
}) => (
  <div
    dir="ltr"
    class={`flex min-w-0 items-center gap-2 rounded-lg border bg-base-100 ps-3 pe-1 ${className}`}
  >
    {/* A phone wraps a long command at its spaces; wider screens keep it on one line,
        scrolling (from the keyboard too) if it is longer still. */}
    <pre
      tabindex={0}
      class="min-w-0 flex-1 overflow-x-auto py-2.5 font-mono text-sm whitespace-pre-wrap focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:whitespace-pre"
    >
      <code>
        <span class="text-base-content/70 select-none" aria-hidden="true">
          ${" "}
        </span>
        <span class="sm:type-in" style={`--chars: ${command.length}; --d: 150ms`}>
          {command}
        </span>
      </code>
    </pre>
    <button
      type="button"
      data-copy-command={command}
      class="group inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-base-content/70 transition duration-200 ease-in-out hover:bg-base-300 hover:text-base-content focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none motion-safe:active:scale-95"
    >
      <span class="grid *:col-start-1 *:row-start-1" aria-hidden="true">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          stroke-width="1.5"
          stroke="currentColor"
          class="size-4 transition duration-200 ease-in-out group-data-copied:opacity-0 motion-safe:group-data-copied:scale-50"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M15.666 3.888A2.25 2.25 0 0 0 13.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 0 1-.75.75H9a.75.75 0 0 1-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 0 1-2.25 2.25H6.75A2.25 2.25 0 0 1 4.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 0 1 1.927-.184"
          />
        </svg>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          stroke-width="2"
          stroke="currentColor"
          class="size-4 text-success opacity-0 transition duration-200 ease-in-out group-data-copied:opacity-100 motion-safe:scale-50 motion-safe:group-data-copied:scale-100"
        >
          <path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5" />
        </svg>
      </span>
      {/* Both labels take their space; the hidden one is out of the accessible name. */}
      <span class="grid *:col-start-1 *:row-start-1">
        <span class="group-data-copied:invisible">Copy</span>
        <span class="invisible group-data-copied:visible">Copied</span>
      </span>
      <span class="sr-only"> command</span>
    </button>
    <span data-copy-status class="sr-only" aria-live="polite"></span>
    <script
      dangerouslySetInnerHTML={{
        __html: `if (!window.__copyCommands) {
  window.__copyCommands = true;
  document.addEventListener("click", async (e) => {
    const button = e.target.closest("[data-copy-command]");
    if (!button) return;
    const status = button.parentElement.querySelector("[data-copy-status]");
    try {
      await navigator.clipboard.writeText(button.dataset.copyCommand);
    } catch {
      status.textContent = "Copy failed. Select the command and copy it instead.";
      return;
    }
    button.dataset.copied = "";
    status.textContent = "Copied to clipboard.";
    clearTimeout(button.copyReset);
    button.copyReset = setTimeout(() => {
      delete button.dataset.copied;
      status.textContent = "";
    }, 1500);
  });
}`,
      }}
    />
  </div>
);
