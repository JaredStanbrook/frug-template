export interface Post {
  date: string;
  tag: string;
  title: string;
  href: string;
}

/**
 * Recent posts or changelog entries in columns: date and kind, then the
 * title. Dates are ISO strings in the content; this shows them as written.
 */
export const PostList = ({
  title,
  posts,
  more,
}: {
  title: string;
  posts: Post[];
  more?: { label: string; href: string };
}) => (
  <section class="mx-auto max-w-6xl px-4 py-12">
    <h2 class="font-display text-3xl md:text-4xl">{title}</h2>
    <ul class="mt-6 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-4">
      {posts.map((post) => (
        <li class="border-t">
          <a href={post.href} class="group block space-y-2 py-4">
            <p class="text-sm text-muted-foreground">
              <time datetime={post.date}>{post.date}</time> · {post.tag}
            </p>
            <p class="font-medium group-hover:underline">{post.title}</p>
          </a>
        </li>
      ))}
    </ul>
    {more ? (
      <a
        href={more.href}
        class="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
      >
        {more.label}
      </a>
    ) : null}
  </section>
);
