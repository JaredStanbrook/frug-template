import { html } from "hono/html";

/**
 * The brand mark: an F drawn in three bars on a cobalt square, for the header.
 * The square is `text-primary` (`currentColor`) and the bars take the
 * page background, so the mark follows the theme in both modes. A site swaps
 * this for its own logo; public/favicon.svg is the same drawing.
 */
export const BrandMark = ({ class: className = "h-7 w-7" }: { class?: string } = {}) => html`
  <svg viewBox="0 0 32 32" class="shrink-0 text-primary ${className}" aria-hidden="true">
    <rect width="32" height="32" rx="4" fill="currentColor" />
    <path d="M9 7h15v4.5H13.5V14H21v4.5h-7.5V25H9z" class="fill-background" />
  </svg>
`;
