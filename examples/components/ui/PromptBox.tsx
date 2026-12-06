/**
 * The input of a chat product: a labelled text box, an attach button and a
 * send button, as a real form. In an example it goes nowhere (`action="#"`);
 * a real site points it at its own route.
 *
 * The send button is a quiet fill, not the primary, so the page's one filled
 * button stays where the page wants it.
 */
export const PromptBox = ({
  label,
  placeholder,
  class: className = "",
}: {
  label: string;
  placeholder: string;
  class?: string;
}) => {
  const id = `prompt-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <form
      action="#"
      class={`rounded-2xl border bg-base-100 p-3 text-left text-base-content shadow-lg focus-within:ring-2 focus-within:ring-primary ${className}`}
    >
      <label class="sr-only" for={id}>
        {label}
      </label>
      <textarea
        id={id}
        name="prompt"
        rows={2}
        placeholder={placeholder}
        class="block w-full resize-none bg-transparent px-2 py-1 text-base placeholder:text-base-content/70 focus:outline-none"
      ></textarea>
      <div class="mt-2 flex items-center justify-between">
        <button
          type="button"
          aria-label="Attach a file"
          class="inline-flex size-11 items-center justify-center rounded-full border text-base-content/70 hover:text-base-content"
        >
          <i data-lucide="plus" class="size-4" aria-hidden="true"></i>
        </button>
        <button
          type="submit"
          aria-label="Send"
          class="inline-flex size-11 items-center justify-center rounded-full bg-secondary text-secondary-content hover:bg-base-300 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        >
          <svg
            viewBox="0 0 24 24"
            class="size-4"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </button>
      </div>
    </form>
  );
};
