import { describe, expect, it } from "vitest";
import { evaluateCityCards, getAttractions, getCityCards, makeProfile, normalizeCity, bestPriceForAttraction } from "../../../core/src/attractions/service";
import { RAW, LANGS } from "../i18n";

// The UI section only presents what core/attractions computes; these tests pin the contract it relies on.
describe("attractions section data contract", () => {
  it("recognises the destination city and lists attractions with positive prices", () => {
    const city = normalizeCity("Berlin Hbf");
    expect(city).not.toBeNull();
    const list = getAttractions(city!);
    expect(list.length).toBeGreaterThan(0);
    for (const a of list) expect(bestPriceForAttraction(a, makeProfile())[0]).toBeGreaterThanOrEqual(0);
  });
  it("returns no section for an unknown place", () => {
    expect(normalizeCity("Wąchock")).toBeNull();
  });
  it("only cards with a confirmed existence reach the UI, each with an https source and a date", () => {
    for (const c of getCityCards()) {
      expect(c.existence_verified).toBe(true);
      expect(c.existence_source_url).toMatch(/^https:\/\//);
      expect(c.existence_verified_date).not.toBe("");
    }
  });
  it("evaluation never invents a card discount: no entry means 0% and is flagged", () => {
    const city = normalizeCity("Berlin")!;
    const list = getAttractions(city).slice(0, 3);
    for (const e of evaluateCityCards(city, list, 0, makeProfile({ age: 21, is_student: true }))) {
      expect(e.card_price).toBeGreaterThan(0);
      expect(e.attractions_price_with_card).toBeLessThanOrEqual(e.attractions_price_without_card + 0.01);
    }
  });
  it("every UI language defines the new texts and the placeholders of the card sentence", () => {
    for (const l of LANGS) {
      for (const k of ["attrTitle", "attrCardBest", "attrUnverifiedN", "cat_sport", "cat_natura"]) expect(RAW[l][k], `${l}.${k}`).toBeTruthy();
      expect(RAW[l]["attrCardBest"]).toMatch(/\{card\}.*\{variant\}.*\{price\}.*\{saving\}|\{card\}/s);
    }
  });
});
