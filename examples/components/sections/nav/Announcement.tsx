/**
 * A one-line bar above the header for news, with one link and a close
 * button. Closing only hides it for this page view; a site that wants it to
 * stay closed stores that in a functional cookie.
 */
export const Announcement = ({
  text,
  link,
}: {
  text: string;
  link: { label: string; href: string };
}) => (
  <div class="relative bg-foreground px-12 py-2.5 text-center text-sm text-background dark:bg-secondary dark:text-secondary-foreground">
    {text}{" "}
    <a href={link.href} class="-my-3 inline-block py-3 underline underline-offset-4">
      {link.label}
    </a>
    <button
      type="button"
      aria-label="Close"
      onclick="this.parentElement.remove()"
      class="absolute top-1/2 right-2 inline-flex size-11 -translate-y-1/2 items-center justify-center opacity-70 hover:opacity-100"
    >
      <i data-lucide="x" class="size-4" aria-hidden="true"></i>
    </button>
  </div>
);
