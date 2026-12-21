import { describe, expect, it } from "vitest";
import {
  evidenceKindLabel,
  formatCaseSubtitle,
  formatCaseTime,
  formatPhoneNumber,
  hashLabel,
  humanizeLabel,
  insightStrength,
} from "./presentation";
import { relationshipKind, relationshipLabel } from "./relationships";

describe("relationship certainty", () => {
  it("uses API certainty so inferred links never read as observed", () => {
    expect(relationshipKind("identity", "inferred")).toBe("inference");
    expect(relationshipKind("spatial", "inferred")).toBe("inference");
    expect(relationshipKind("communication", "observed")).toBe("observed");
    expect(relationshipLabel("contradicts", "inferred")).toBe("Inference");
  });

  it("keeps claims as claims and fixture types without certainty unchanged", () => {
    expect(relationshipKind("claim", "observed")).toBe("claim");
    expect(relationshipKind("time_overlap")).toBe("inference");
    expect(relationshipKind("made_by")).toBe("observed");
  });
});

describe("case time display", () => {
  it("formats ISO times in the case time zone", () => {
    expect(formatCaseTime("2026-10-18T05:51:00Z", "America/Los_Angeles")).toBe(
      "Sat 17 Oct, 22:51",
    );
    expect(
      formatCaseTime("2026-10-18T05:51:00Z", "America/Los_Angeles", "full"),
    ).toMatch(/^Sat 17 Oct 2026, 22:51:00 (PDT|GMT-7)$/);
  });

  it("passes through values that are not ISO times", () => {
    expect(formatCaseTime("around 11:30 at night")).toBe(
      "around 11:30 at night",
    );
    expect(formatCaseTime(undefined)).toBe("");
  });
});

describe("insight strength", () => {
  it("shows backend confidence as a label, never a percentage", () => {
    expect(insightStrength({ score: 0.88, confidence: "medium" })).toBe(
      "Medium confidence",
    );
  });
});

describe("humanized labels", () => {
  it("keeps acronyms upper-case and spaces snake_case", () => {
    expect(humanizeLabel("Cctv")).toBe("CCTV");
    expect(humanizeLabel("cctv_review")).toBe("CCTV review");
    expect(humanizeLabel("dna_sample")).toBe("DNA sample");
    expect(humanizeLabel("evidence_id")).toBe("Evidence ID");
    expect(humanizeLabel("record_type")).toBe("Record type");
    expect(humanizeLabel("failed_extraction")).toBe("Failed extraction");
  });
});

describe("evidence kind labels", () => {
  it("maps raw kind codes to human labels", () => {
    expect(evidenceKindLabel("call_log")).toBe("Call log");
    expect(evidenceKindLabel("case_manifest")).toBe("Case manifest");
    expect(evidenceKindLabel("dna")).toBe("DNA");
    expect(evidenceKindLabel("messages")).toBe("Messages");
    expect(evidenceKindLabel("")).toBe("");
  });
});

describe("phone number display", () => {
  it("formats bare and embedded +1 numbers only", () => {
    expect(formatPhoneNumber("+14085550147")).toBe("+1 408-555-0147");
    expect(formatPhoneNumber("+1 408-555-0147")).toBe("+1 408-555-0147");
    expect(formatPhoneNumber("Call +14085550147 now")).toBe(
      "Call +1 408-555-0147 now",
    );
    expect(formatPhoneNumber("Who uses +14085550147?")).toBe(
      "Who uses +1 408-555-0147?",
    );
    expect(formatPhoneNumber("+442071234567")).toBe("+442071234567");
  });
});

describe("hash display", () => {
  it("shortens live hashes and leaves placeholders alone", () => {
    const live = "0123456789abcdef0123456789abcdef";
    expect(hashLabel(live, false)).toBe("0123456789abcdef…");
    expect(hashLabel(live, true)).toBe(live);
    expect(hashLabel("placeholder", false)).toBe("placeholder");
    expect(hashLabel("sha256:fictional-01", true)).toBe("sha256:fictional-01");
  });
});

describe("case subtitle", () => {
  it("formats embedded times and counts without changing the API wording", () => {
    expect(
      formatCaseSubtitle(
        "57 files · 5630 records · analysed 2026-11-15T02:25:08Z",
        "America/Los_Angeles",
      ),
    ).toBe("57 files · 5,630 records · analysed Sat 14 Nov, 18:25");
    expect(
      formatCaseSubtitle("Fictional case file · Warehouse 4 · Nov 12, 2026"),
    ).toBe("Fictional case file · Warehouse 4 · Nov 12, 2026");
    expect(formatCaseSubtitle("Case SBRPD-26-104417 · 1200 files")).toBe(
      "Case SBRPD-26-104417 · 1,200 files",
    );
  });
});
