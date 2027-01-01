// ---------------------------------------------------------------------------
// EXAMPLE FEATURE — see worker/schema/note.schema.ts.
//
// Views are pure functions of their props: no data access, no context. The
// route fetches, the view renders. Every fragment an HTMX request can target
// has a stable `id` so the route can swap it by selector.
// ---------------------------------------------------------------------------

import type { SelectNote, NoteAccent } from "@server/schema/note.schema";
import { NOTE_ACCENTS } from "@server/schema/note.schema";
import { formatDateShort } from "@views/lib/utils";

/**
 * Accent slot → theme tokens.
 *
 * Written out in full rather than composed (`bg-chart-${n}`) because Tailwind
 * scans source text for complete class names — an interpolated one is never
 * generated, and the colour silently goes missing.
 */
const ACCENTS: Record<NoteAccent, { bar: string; swatch: string; label: string }> = {
  neutral: { bar: "bg-base-content/12", swatch: "bg-base-content/28", label: "Neutral" },
  "1": { bar: "bg-chart-1", swatch: "bg-chart-1", label: "Accent one" },
  "2": { bar: "bg-chart-2", swatch: "bg-chart-2", label: "Accent two" },
  "3": { bar: "bg-chart-3", swatch: "bg-chart-3", label: "Accent three" },
  "4": { bar: "bg-chart-4", swatch: "bg-chart-4", label: "Accent four" },
  "5": { bar: "bg-chart-5", swatch: "bg-chart-5", label: "Accent five" },
};

const accentOf = (note: SelectNote) => ACCENTS[note.accent as NoteAccent] ?? ACCENTS.neutral;

export const notesLocation = (path: string, query = "", pinnedOnly = false) => {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (pinnedOnly) params.set("pinned", "1");
  return params.size ? `${path}?${params}` : path;
};

export const resultCount = (count: number) => `${count} ${count === 1 ? "note" : "notes"} found`;

interface NoteListProps {
  notes: SelectNote[];
  locale: string;
  timezone: string;
  query: string;
  pinnedOnly: boolean;
  /** Whether this user may add a note; without it there is no "New note" anywhere. */
  canCreate: boolean;
}

// ==========================================
// CARD
// ==========================================

export const NoteCard = ({
  note,
  locale,
  timezone,
  query,
  pinnedOnly,
  focus,
}: Pick<NoteListProps, "locale" | "timezone" | "query" | "pinnedOnly"> & {
  note: SelectNote;
  focus?: boolean;
}) => {
  const editPath = notesLocation(`/notes/${note.id}/edit`, query, pinnedOnly);
  const accent = accentOf(note);

  return (
    <article
      id={`note-${note.id}`}
      class="group relative flex flex-col overflow-hidden rounded-lg border bg-base-100 text-base-content shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5"
    >
      <div class={`h-1 w-full ${accent.bar}`}></div>

      <div class="flex flex-1 flex-col gap-2 p-5">
        <div class="flex items-start justify-between gap-2">
          <h2 class="font-medium leading-snug line-clamp-2 min-w-0">{note.title}</h2>
          {note.pinned ? (
            <span class="shrink-0 text-primary" title="Pinned">
              <i data-lucide="pin" class="h-4 w-4" aria-hidden="true"></i>
              <span class="sr-only">Pinned</span>
            </span>
          ) : null}
        </div>

        {note.body ? (
          <p class="text-sm text-base-content/70 line-clamp-4 whitespace-pre-line">{note.body}</p>
        ) : (
          <p class="text-sm italic text-base-content/70">No details</p>
        )}

        <div class="mt-auto flex items-center justify-between gap-2 pt-4">
          <span class="text-sm text-base-content/70">
            {formatDateShort(note.updatedAt, locale, timezone)}
          </span>

          {/* Always visible rather than hover-only — there is no hover on touch. */}
          <div class="flex items-center gap-1">
            <a
              href={editPath}
              hx-get={editPath}
              hx-target={`#note-${note.id}`}
              hx-swap="outerHTML"
              autofocus={focus}
              aria-label={`Edit ${note.title}`}
              class="inline-flex h-11 w-11 items-center justify-center rounded-md text-base-content/70 hover:bg-base-300 hover:text-base-content transition-colors"
            >
              <i data-lucide="pencil" class="h-4 w-4"></i>
            </a>
            <button
              hx-delete={notesLocation(`/notes/${note.id}`, query, pinnedOnly)}
              hx-target="#note-grid"
              hx-swap="outerHTML"
              hx-confirm={`Delete "${note.title}"?`}
              aria-label={`Delete ${note.title}`}
              class="inline-flex h-11 w-11 items-center justify-center rounded-md text-base-content/70 hover:bg-error/10 hover:text-error transition-colors"
            >
              <i data-lucide="trash-2" class="h-4 w-4"></i>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};

// ==========================================
// GRID  (the HTMX swap target)
// ==========================================

const EmptyState = ({
  query,
  pinnedOnly,
  canCreate,
}: {
  query: string;
  pinnedOnly: boolean;
  canCreate: boolean;
}) => {
  const filtered = Boolean(query) || pinnedOnly;

  // The frame is drawn at the field-edge strength, not the hairline, so it reads on the page.
  return (
    <div class="col-span-full flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-base-content/50 px-6 py-16 text-center">
      <div class="flex h-12 w-12 items-center justify-center rounded-full border border-base-content/50 bg-base-100">
        <i data-lucide={filtered ? "search-x" : "notebook-pen"} class="h-5 w-5 text-primary"></i>
      </div>
      <p class="font-medium">{filtered ? "Nothing matches that" : "No notes yet"}</p>
      <p class="max-w-sm text-sm text-base-content/70">
        {filtered
          ? "Try a different search, or clear the filters to see everything."
          : "Create your first note and it will show up here."}
      </p>
      {/* With no notes, this is the page's one primary action: the header
          hides its own "New note" until there is something to list. */}
      {filtered ? (
        <a
          href="/notes"
          class="mt-1 inline-flex items-center gap-2 rounded-lg border border-base-content/50 px-4 h-11 text-sm font-medium hover:bg-base-300 hover:text-base-content transition-colors"
        >
          <i data-lucide="rotate-ccw" class="h-3.5 w-3.5"></i> Clear filters
        </a>
      ) : canCreate ? (
        <a
          href="/notes/new"
          class="mt-1 inline-flex items-center gap-2 rounded-lg bg-primary px-4 h-11 text-sm font-medium text-primary-content hover:bg-primary/90 transition-colors"
        >
          <i data-lucide="plus" class="h-3.5 w-3.5"></i> New note
        </a>
      ) : null}
    </div>
  );
};

export const NoteGrid = ({
  notes,
  locale,
  timezone,
  query,
  pinnedOnly,
  canCreate,
  focusId,
}: NoteListProps & { focusId?: number }) => (
  <div
    id="note-grid"
    class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
    tabindex={-1}
    autofocus={focusId !== undefined && !notes.some((note) => note.id === focusId)}
    aria-label="Notes results"
  >
    {notes.length === 0 ? (
      <EmptyState query={query} pinnedOnly={pinnedOnly} canCreate={canCreate} />
    ) : (
      notes.map((note) => (
        <NoteCard
          note={note}
          locale={locale}
          timezone={timezone}
          query={query}
          pinnedOnly={pinnedOnly}
          focus={focusId === note.id}
        />
      ))
    )}
  </div>
);

// ==========================================
// PAGE
// ==========================================

interface NotePageProps extends NoteListProps {
  hasNotes: boolean;
}

// Share request coordination across the form and both live controls.
const Toolbar = ({ query, pinnedOnly }: { query: string; pinnedOnly: boolean }) => (
  <form
    id="notes-search"
    action="/notes"
    method="get"
    hx-get="/notes"
    hx-target:inherited="#note-grid"
    hx-swap:inherited="outerHTML"
    hx-include:inherited="#notes-search"
    hx-sync:inherited="#notes-search:replace"
    hx-push-url:inherited="true"
    hx-indicator:inherited="#notes-search-loading"
    class="flex flex-wrap items-end gap-3"
  >
    <div class="min-w-48 flex-1 space-y-1">
      <label for="notes-query" class="text-sm font-medium">
        Search notes
      </label>
      <div class="relative">
        <i
          data-lucide="search"
          class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-base-content/70"
        ></i>
        <input
          id="notes-query"
          type="search"
          name="q"
          value={query}
          placeholder="Search notes…"
          autocomplete="off"
          hx-get="/notes"
          hx-trigger="input changed delay:300ms, search"
          class="flex h-11 w-full rounded-lg border border-base-content/50 bg-base-200 pl-9 pr-3 py-2 text-sm placeholder:text-base-content/70 focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>
    </div>

    <label class="inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-base-content/50 px-4 text-sm font-medium text-base-content/70 hover:bg-base-300 focus-within:ring-2 focus-within:ring-primary has-checked:border-primary/30 has-checked:bg-primary/10 has-checked:text-primary">
      <input
        type="checkbox"
        name="pinned"
        value="1"
        checked={pinnedOnly}
        hx-get="/notes"
        hx-trigger="change"
        class="sr-only"
        aria-label="Show pinned notes only"
      />
      <i data-lucide="pin" class="h-4 w-4"></i>
      Pinned
    </label>
    <button
      type="submit"
      class="h-11 rounded-lg border border-base-content/50 px-4 text-sm font-medium"
    >
      Search
    </button>
  </form>
);

export const NoteListPage = ({
  notes,
  locale,
  timezone,
  query,
  pinnedOnly,
  canCreate,
  hasNotes,
}: NotePageProps) => (
  // <main> already clears the fixed header (pt-14), so the page adds only
  // its own breathing room; px-4 lines the title up with the logo.
  <div class="mx-auto max-w-6xl space-y-6 px-4 pt-8 pb-12 md:pt-12">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div class="space-y-1">
        <h1 class="text-4xl">Notes</h1>
      </div>

      {canCreate && hasNotes ? (
        <a
          href="/notes/new"
          class="inline-flex shrink-0 items-center gap-2 rounded-lg bg-primary px-4 h-11 text-sm font-medium text-primary-content hover:bg-primary/90 transition-colors"
        >
          <i data-lucide="plus" class="h-4 w-4"></i> New note
        </a>
      ) : null}
    </div>

    {/* Search and the pinned filter have nothing to act on until a note exists. */}
    {hasNotes ? <Toolbar query={query} pinnedOnly={pinnedOnly} /> : null}

    <div class="flex flex-wrap gap-3 text-sm text-base-content/70">
      <p id="notes-results-status" role="status">
        {resultCount(notes.length)}
      </p>
      <p role="status">
        <span id="notes-search-loading" class="hidden [&.htmx-request]:inline">
          Searching…
        </span>
      </p>
    </div>
    <NoteGrid
      notes={notes}
      locale={locale}
      timezone={timezone}
      query={query}
      pinnedOnly={pinnedOnly}
      canCreate={canCreate}
    />
  </div>
);

// ==========================================
// FORM
// ==========================================

interface NoteFormProps {
  note?: Pick<SelectNote, "id" | "title" | "body" | "accent" | "pinned">;
  values?: { title: string; body: string | null; accent: string; pinned: boolean };
  errors?: Record<string, string>;
  query?: string;
  pinnedOnly?: boolean;
}

export const NoteFormPage = (props: NoteFormProps) => (
  <div class="mx-auto max-w-6xl space-y-6 px-4 pt-8 pb-12 md:pt-12 [&>*]:max-w-2xl">
    <div class="flex items-center gap-3">
      <a
        href={notesLocation("/notes", props.query, props.pinnedOnly)}
        aria-label="Back to notes"
        class="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-base-content/50 hover:bg-base-300 hover:text-base-content transition-colors"
      >
        <i data-lucide="arrow-left" class="h-4 w-4"></i>
      </a>
      <h1 class="text-4xl">{props.note ? "Edit note" : "New note"}</h1>
    </div>
    <NoteForm {...props} />
  </div>
);

export const InlineNoteEditor = (
  props: NoteFormProps & { note: NonNullable<NoteFormProps["note"]> },
) => (
  <article id={`note-${props.note.id}`} class="col-span-full max-w-2xl" aria-label="Edit note">
    <NoteForm {...props} inline />
  </article>
);

const NoteForm = ({
  note,
  values = note ?? undefined,
  errors,
  query,
  pinnedOnly,
  inline,
}: NoteFormProps & { inline?: boolean }) => {
  const isEdit = Boolean(note);
  const action = notesLocation(note ? `/notes/${note.id}` : "/notes", query, pinnedOnly);
  const target = `#note-${note?.id}`;
  const id = note ? `edit-${note.id}` : "new-note";
  const invalid = errors && Object.keys(errors).length > 0;
  const current = values?.accent ?? "neutral";

  return (
    <form
      action={action}
      method="post"
      hx-boost="false"
      {...(inline
        ? {
            "hx-post": action,
            "hx-target": target,
            "hx-swap": "outerHTML",
            "hx-status:422": "swap:outerHTML push:false",
            "hx-sync": target + ":drop",
            "hx-disable": "find button[type=submit]",
          }
        : {})}
      class="space-y-6 rounded-lg border bg-base-100 text-base-content p-6 shadow-sm"
    >
      {invalid ? (
        <p id={`${id}-errors`} tabindex={-1} autofocus role="alert" class="text-sm text-error">
          Check the highlighted fields.
        </p>
      ) : null}
      <div class="space-y-2">
        <label for={`${id}-title`} class="text-sm font-medium">
          Title
        </label>
        <input
          id={`${id}-title`}
          name="title"
          autofocus={inline && !invalid}
          aria-invalid={errors?.title ? "true" : undefined}
          aria-describedby={errors?.title ? `${id}-title-error` : undefined}
          required
          maxlength={120}
          value={values?.title ?? ""}
          placeholder="What is this about?"
          class="flex h-11 w-full rounded-lg border border-base-content/50 bg-base-200 px-3 py-2 text-sm placeholder:text-base-content/70 focus:outline-none focus:ring-2 focus:ring-primary"
        />
        {errors?.title ? (
          <p id={`${id}-title-error`} class="text-sm text-error">
            {errors.title}
          </p>
        ) : null}
      </div>

      <div class="space-y-2">
        <label for={`${id}-body`} class="text-sm font-medium">
          Details
        </label>
        <textarea
          id={`${id}-body`}
          name="body"
          aria-invalid={errors?.body ? "true" : undefined}
          aria-describedby={errors?.body ? `${id}-body-error` : undefined}
          rows={8}
          placeholder="Anything you want to remember…"
          class="flex w-full rounded-lg border border-base-content/50 bg-base-200 px-3 py-2 text-sm placeholder:text-base-content/70 focus:outline-none focus:ring-2 focus:ring-primary"
        >
          {values?.body ?? ""}
        </textarea>
        {errors?.body ? (
          <p id={`${id}-body-error`} class="text-sm text-error">
            {errors.body}
          </p>
        ) : null}
      </div>

      <fieldset
        class="space-y-2"
        aria-describedby={errors?.accent ? `${id}-accent-error` : undefined}
      >
        <legend class="text-sm font-medium">Accent</legend>
        {errors?.accent ? (
          <p id={`${id}-accent-error`} class="text-sm text-error">
            {errors.accent}
          </p>
        ) : null}
        <p class="text-sm text-base-content/70">
          Follows the theme, so it stays readable in light and dark.
        </p>
        {/* The swatch stays 32px because that is the design; the label
              around it is 44px so there is something big enough to hit. Sizing
              the target and sizing the dot are separate decisions. */}
        <div class="flex flex-wrap items-center gap-1 pt-1">
          {NOTE_ACCENTS.map((key) => (
            <label
              class="inline-flex h-11 w-11 cursor-pointer items-center justify-center"
              title={ACCENTS[key].label}
            >
              <input
                type="radio"
                name="accent"
                value={key}
                checked={current === key}
                class="peer sr-only"
              />
              <span
                aria-hidden="true"
                class={`block h-8 w-8 rounded-full ring-2 ring-transparent ring-offset-2 ring-offset-base-100 transition-all peer-checked:ring-primary peer-focus-visible:ring-primary ${ACCENTS[key].swatch}`}
              ></span>
              <span class="sr-only">{ACCENTS[key].label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* The box stays a native 16px checkbox; the label row is 44px, and
            since the input is inside the label the whole row is the target. */}
      <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          name="pinned"
          aria-describedby={errors?.pinned ? `${id}-pinned-error` : undefined}
          checked={values?.pinned ?? false}
          class="h-4 w-4 rounded border-base-content/50 accent-primary"
        />
        Pin to the top of the list
      </label>

      {errors?.pinned ? (
        <p id={`${id}-pinned-error`} class="text-sm text-error">
          {errors.pinned}
        </p>
      ) : null}
      <div class="flex flex-wrap items-center gap-3 pt-2">
        <button
          type="submit"
          class="inline-flex items-center justify-center rounded-lg bg-primary px-5 h-11 text-sm font-medium text-primary-content hover:bg-primary/90 transition-colors"
        >
          {isEdit ? "Save changes" : "Create note"}
        </button>
        <a
          href={notesLocation("/notes", query, pinnedOnly)}
          {...(inline
            ? {
                "hx-get": `${notesLocation(`/notes/${note!.id}/edit`, query, pinnedOnly)}${query || pinnedOnly ? "&" : "?"}cancel=1`,
                "hx-target": target,
                "hx-sync": target + ":drop",
                "hx-swap": "outerHTML",
              }
            : {})}
          class="inline-flex items-center justify-center rounded-lg border border-base-content/50 px-5 h-11 text-sm font-medium hover:bg-base-300 hover:text-base-content transition-colors"
        >
          Cancel
        </a>
        {inline ? (
          <span role="status">
            <span class="hidden [.htmx-request_&]:inline">Saving…</span>
          </span>
        ) : null}
      </div>
    </form>
  );
};
