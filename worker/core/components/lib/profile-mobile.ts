import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js/min";

const countries = getCountries();
const optionsByLocale = new Map<string, { country: CountryCode; name: string; code: string }[]>();

export function mobileCountries(locale: string) {
  const cached = optionsByLocale.get(locale);
  if (cached) return cached;
  let names: Intl.DisplayNames;
  try {
    names = new Intl.DisplayNames(locale, { type: "region" });
  } catch {
    names = new Intl.DisplayNames("en", { type: "region" });
  }
  const sortLocale = names.resolvedOptions().locale;
  const options = countries
    .map((country) => ({
      country,
      name: names.of(country) ?? country,
      code: getCountryCallingCode(country),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, sortLocale));
  optionsByLocale.set(locale, options);
  return options;
}

export function mobileDraft(value: string, locale: string, callingCode: string) {
  const parsed = value.startsWith("+")
    ? parsePhoneNumberFromString(value, { extract: false })
    : undefined;
  let region: string | undefined;
  try {
    region = new Intl.Locale(locale).region;
  } catch {
    // An invalid locale leaves the country unselected.
  }
  const localeCountry = countries.find((country) => country === region);
  const code = parsed?.countryCallingCode ?? callingCode.replace(/\D/g, "");
  const byCode = countries.find((country) => getCountryCallingCode(country) === code);
  const country =
    parsed?.country ??
    (localeCountry && (!code || getCountryCallingCode(localeCountry) === code)
      ? localeCountry
      : byCode);
  return { country, number: parsed && country && !parsed.ext ? parsed.nationalNumber : value };
}

export function internationalMobile(input: string, country?: CountryCode) {
  const parsed = parsePhoneNumberFromString(input, { defaultCountry: country, extract: false });
  return parsed?.isPossible() && !parsed.ext ? parsed.number : undefined;
}
