import type { Child } from "hono/jsx";

export interface Post {
  handle: string;
  text: string;
}

/**
 * A wall of short posts from users, in masonry columns that fade out at the
 * bottom: volume over any one voice. The initials stand in for avatars; a
 * real site uses the people's own (with permission) and alt="".
 */
export const QuoteWall = ({
  title,
  lead,
  action,
  posts,
}: {
  title: string;
  lead?: string;
  action?: Child;
  posts: Post[];
}) => (
  <section class="py-16 md:py-24">
    <div class="mx-auto max-w-2xl space-y-4 px-4 text-center">
      <h2 class="font-display text-3xl md:text-4xl">{title}</h2>
      {lead ? <p class="text-muted-foreground">{lead}</p> : null}
      {action ? <div class="flex justify-center pt-2">{action}</div> : null}
    </div>
    <div class="mx-auto mt-12 max-h-[38rem] max-w-6xl overflow-hidden px-4 [mask-image:linear-gradient(to_bottom,black_65%,transparent)]">
      <ul class="columns-1 gap-4 sm:columns-2 lg:columns-4">
        {posts.map((post) => (
          <li class="mb-4 break-inside-avoid rounded-xl border bg-card p-5">
            <p class="mb-3 flex items-center gap-2 text-sm font-medium">
              <span
                aria-hidden="true"
                class="inline-flex size-8 items-center justify-center rounded-full bg-secondary text-xs text-secondary-foreground uppercase"
              >
                {post.handle.replace(/[^a-z]/gi, "").slice(0, 2)}
              </span>
              {post.handle}
            </p>
            <p class="text-sm leading-relaxed">{post.text}</p>
          </li>
        ))}
      </ul>
    </div>
  </section>
);
