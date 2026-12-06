/** A tick for feature lists, drawn inline so it costs no icon registration. */
export const Check = ({ class: className = "" }: { class?: string }) => (
  <svg
    viewBox="0 0 24 24"
    class={`size-4 shrink-0 ${className}`}
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M20 6 9 17l-5-5" />
  </svg>
);
