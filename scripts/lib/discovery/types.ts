/**
 * The shape every component library adapter shares, so `npm run find` and the
 * agent can treat HyperUI, daisyUI, Flowbite and Preline alike. Retrieval is
 * temporary: sources are fetched for the task in hand and written to the
 * git-ignored design/found/, never kept as a catalogue.
 */

export interface ProviderQuery {
  /** Free text, such as "pricing" or "file upload". */
  text: string;
  /** Provider-specific names to look up directly, from the tag map in index.ts. */
  slugs?: string[];
}

export interface ProviderCandidate {
  provider: string;
  /** What `npm run find -- get` takes after `<provider>:`, e.g. "marketing/pricing". */
  id: string;
  title: string;
  description: string;
  /** How many variants the candidate holds, when the provider says. */
  variants?: number;
  url: string;
  /** Higher sorts first. Ties keep provider priority. */
  score: number;
}

export interface ProviderVariant {
  title: string;
  /** The markup as the provider publishes it. Reference material, never run. */
  code: string;
}

export interface ProviderSource {
  candidate: ProviderCandidate;
  variants: ProviderVariant[];
  /** Usage notes worth reading alongside the code (class lists, rules). */
  notes?: string;
}

export interface ComponentProvider {
  id: string;
  name: string;
  licence: string;
  search(query: ProviderQuery): Promise<ProviderCandidate[]>;
  fetch(id: string): Promise<ProviderSource>;
}
