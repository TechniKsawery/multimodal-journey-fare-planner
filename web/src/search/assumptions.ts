// Discounts that the app switches on from the traveller's AGE alone, although the right to them depends on
// a document (school ID) or on a condition age cannot prove. The price is then an assumption, and the UI says so.
// A rule is active only when the traveller did not confirm the title (status "pupil") or choose it by hand
// ("More options" overrides). The result is only reported for a leg whose price really changes without
// the assumption, so a warning never appears on a leg the assumption did not touch.
import type { DiscountProfile } from "../../../core/src/fares/model";
import { Carrier } from "../../../core/src/fares/model";
import type { Profile } from "../types";

/** Keys double as i18n suffixes: `assume_<key>` in web/src/locales. */
export type AssumptionKey = "pkpYouth" | "wroclawPupil" | "lublinPupil" | "krakowPupil" | "warszawaPupil" | "zvonPupil";

interface Rule {
  key: AssumptionKey;
  /** Age band in which the default is switched on from age alone (inclusive). */
  ages: readonly [number, number];
  /** Fields of the discount profile the assumption sets; a manual choice of any of them cancels the assumption. */
  fields: readonly (keyof DiscountProfile)[];
  /** The profile with the assumption taken away. */
  without: (d: DiscountProfile) => DiscountProfile;
  /** Only legs of this carrier can carry the assumption (when the price rests on age itself, not on a field). */
  carrier?: Carrier;
}

const RULES: readonly Rule[] = [
  {
    key: "pkpYouth",
    ages: [4, 17],
    fields: ["pkp_ulga_kod"],
    without: (d) => ({ ...d, pkp_ulga_kod: "brak" }),
  },
  {
    key: "wroclawPupil",
    ages: [8, 17],
    fields: ["mpk_wroclaw_bezplatny"],
    without: (d) => ({ ...d, mpk_wroclaw_bezplatny: false }),
  },
  {
    key: "lublinPupil",
    ages: [7, 17],
    fields: ["ztm_lublin_bezplatny", "ztm_lublin_ulgowy"],
    without: (d) => ({ ...d, ztm_lublin_bezplatny: false, ztm_lublin_ulgowy: false }),
  },
  {
    // Kraków: the age-based half price ends at 16; a 16-17-year-old needs a school ID for it.
    key: "krakowPupil",
    ages: [16, 17],
    fields: ["mpk_krakow_ulgowy"],
    without: (d) => ({ ...d, mpk_krakow_ulgowy: false }),
  },
  {
    // Warszawa: ZTM's age-based half price (7 to the 16th birthday) ends at 16; a 16-17-year-old needs a school ID.
    key: "warszawaPupil",
    ages: [16, 17],
    fields: ["ztm_warszawa_ulgowy"],
    without: (d) => ({ ...d, ztm_warszawa_ulgowy: false }),
  },
  {
    key: "zvonPupil",
    ages: [0, 14],
    fields: [],
    without: (d) => ({ ...d, age: null }),
    carrier: Carrier.ZVON_GORLITZ,
  },
];

export interface ActiveRule {
  key: AssumptionKey;
  without: (d: DiscountProfile) => DiscountProfile;
  carrier?: Carrier;
}

/** Rules that rest on the traveller's age alone for this profile (none when the age is not given). */
export function activeAssumptions(profile: Profile): ActiveRule[] {
  const age = Number.isFinite(profile.age) ? profile.age : null;
  if (age === null || profile.status === "pupil") return [];
  const chosen = profile.overrides ?? {};
  return RULES.filter(
    (r) => age >= r.ages[0] && age <= r.ages[1] && !r.fields.some((f) => f in chosen),
  ).map(({ key, without, carrier }) => ({ key, without, carrier }));
}
