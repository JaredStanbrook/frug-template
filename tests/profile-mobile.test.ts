import { describe, expect, it } from "vitest";
import {
  internationalMobile,
  mobileCountries,
  mobileDraft,
} from "../worker/core/components/lib/profile-mobile";

describe("profile mobile picker", () => {
  it("offers country calling codes and loads the saved number into its country and local fields", () => {
    expect(mobileCountries("en-AU")).toContainEqual({
      country: "AU",
      name: "Australia",
      code: "61",
    });
    expect(mobileDraft("+61412345678", "en-GB", "44")).toEqual({
      country: "AU",
      number: "412345678",
    });
    expect(mobileDraft("", "en-AU", "44").country).toBe("GB");
  });

  it("normalizes local and pasted international numbers", () => {
    expect(internationalMobile("0412 345 678", "AU")).toBe("+61412345678");
    expect(internationalMobile("07700 900123", "GB")).toBe("+447700900123");
    expect(internationalMobile("02 3661 8300", "IT")).toBe("+390236618300");
    expect(internationalMobile("+61412345678", "GB")).toBe("+61412345678");
  });

  it("rejects incomplete numbers, extensions, and local numbers without a country", () => {
    expect(internationalMobile("04", "AU")).toBeUndefined();
    expect(internationalMobile("+61412345678 ext 10", "AU")).toBeUndefined();
    expect(internationalMobile("0412345678")).toBeUndefined();
  });
});
