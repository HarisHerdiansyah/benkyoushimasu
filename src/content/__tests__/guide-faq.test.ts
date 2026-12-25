import { describe, expect, it } from "vitest";
import {
  ABOUT_SECTIONS,
  BENCHMARK_REFERENCES,
  FAQ_ITEMS,
  GLOSSARY_TERMS,
} from "../guide/faq";

describe("content/guide/faq", () => {
  it("contains non-empty guide sections with unique ids", () => {
    expect(ABOUT_SECTIONS.length).toBeGreaterThan(0);
    const ids = ABOUT_SECTIONS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const section of ABOUT_SECTIONS) {
      expect(section.title.trim().length).toBeGreaterThan(0);
      expect(section.points.length).toBeGreaterThan(0);
    }
  });

  it("contains non-empty benchmark references with unique ids", () => {
    expect(BENCHMARK_REFERENCES.length).toBeGreaterThanOrEqual(5);
    const ids = BENCHMARK_REFERENCES.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("contains FAQ items with unique ids and filled answers", () => {
    expect(FAQ_ITEMS.length).toBeGreaterThanOrEqual(6);
    const ids = FAQ_ITEMS.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of FAQ_ITEMS) {
      expect(item.question.trim().length).toBeGreaterThan(0);
      expect(item.answer.trim().length).toBeGreaterThan(0);
    }
  });

  it("contains glossary terms with unique ids and definitions", () => {
    expect(GLOSSARY_TERMS.length).toBeGreaterThanOrEqual(8);
    const ids = GLOSSARY_TERMS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const term of GLOSSARY_TERMS) {
      expect(term.term.trim().length).toBeGreaterThan(0);
      expect(term.definition.trim().length).toBeGreaterThan(0);
    }
  });
});
