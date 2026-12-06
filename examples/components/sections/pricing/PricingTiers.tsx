import type { Child } from "hono/jsx";
import { Check } from "../../ui/Check";

export interface Tier {
  name: string;
  blurb: string;
  /** Whole currency units, or words for a tier with no list price. */
  price: { monthly: string; yearly: string };
  /** Shown after a number price, e.g. "/ month". */
  unit?: string;
  /** Sizes of the plan, for a picker under the price. */
  options?: string[];
  /** The tier's button. Give one tier the primary and the rest outline. */
  action: Child;
  /** "Everything in Free, plus": so each list says only what is new. */
  intro?: string;
  features: string[];
}

/**
 * Plans side by side, with a Monthly/Yearly switch. Each plan is a raised
 * card (name, price, size picker, button) on a flat panel with its feature
 * list. The switch is two radio buttons and the prices answer to them with
 * `group-has-*`, so it needs no script.
 */
export const PricingTiers = ({
  title,
  lead,
  yearlyNote,
  tiers,
}: {
  title: string;
  lead?: string;
  /** Beside "Yearly", e.g. "two months off". */
  yearlyNote?: string;
  tiers: Tier[];
}) => (
  <section class="group/pricing mx-auto max-w-6xl px-4 py-16 md:py-24">
    <div class="mx-auto max-w-xl space-y-4 text-center">
      <h2 class="font-display text-3xl text-balance md:text-4xl">{title}</h2>
      {lead ? <p class="text-base-content/70">{lead}</p> : null}
    </div>
    <fieldset class="mx-auto mt-8 flex w-fit rounded-full border bg-base-300 p-1 text-sm">
      <legend class="sr-only">Billing period</legend>
      {(["monthly", "yearly"] as const).map((period) => (
        <label class="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full border border-transparent px-5 text-base-content/70 has-[:checked]:border-base-content/50 has-[:checked]:bg-base-100 has-[:checked]:text-base-content has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary">
          <input
            type="radio"
            name="billing-period"
            value={period}
            checked={period === "monthly"}
            class="sr-only"
          />
          {period === "monthly" ? "Monthly" : "Yearly"}
          {period === "yearly" && yearlyNote ? (
            <span class="rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-content">
              {yearlyNote}
            </span>
          ) : null}
        </label>
      ))}
    </fieldset>
    <ul class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {tiers.map((tier) => (
        <li class="flex flex-col rounded-2xl bg-base-300">
          <div class="flex flex-col gap-4 rounded-2xl border bg-base-100 p-5 shadow-sm">
            <div class="space-y-1">
              <h3 class="text-lg font-semibold">{tier.name}</h3>
              <p class="min-h-10 text-sm text-base-content/70">{tier.blurb}</p>
            </div>
            <p class="flex min-h-12 items-baseline gap-1.5">
              <span class="font-display text-4xl group-has-[[value=yearly]:checked]/pricing:hidden">
                {tier.price.monthly}
              </span>
              <span class="font-display hidden text-4xl group-has-[[value=yearly]:checked]/pricing:inline">
                {tier.price.yearly}
              </span>
              {tier.unit ? (
                <span class="text-sm text-base-content/70">
                  {tier.unit}
                  <span class="hidden group-has-[[value=yearly]:checked]/pricing:inline">
                    , billed yearly
                  </span>
                </span>
              ) : null}
            </p>
            {tier.options ? (
              <div class="relative">
                <select
                  aria-label={`${tier.name} plan size`}
                  class="h-11 w-full appearance-none rounded-full border border-base-content/50 bg-base-200 pr-10 pl-4 text-sm"
                >
                  {tier.options.map((o) => (
                    <option>{o}</option>
                  ))}
                </select>
                <svg
                  viewBox="0 0 24 24"
                  class="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-base-content/70"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </div>
            ) : (
              <div class="hidden h-11 lg:block"></div>
            )}
            {tier.action}
          </div>
          <ul class="space-y-2.5 p-5 text-sm">
            {tier.intro ? <li class="font-medium">{tier.intro}</li> : null}
            {tier.features.map((f) => (
              <li class="flex gap-2.5">
                <Check class="mt-0.5 text-base-content/70" />
                {f}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  </section>
);
