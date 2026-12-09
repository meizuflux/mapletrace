import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CaseData } from "../api/types";
import { Inspector } from "./Inspector";

const baseCase: CaseData = {
  id: "case-1",
  title: "Test case",
  subtitle: "Test",
  timeRange: { start: "2026-10-17T00:00:00Z", end: "2026-10-18T00:00:00Z" },
  sources: [
    {
      id: "EV-075:row=72",
      path: "evidence/06_logs/ws_exec0001.csv",
      fileLabel: "Workstation log",
      kind: "csv",
      hash: "placeholder",
      timestamp: "2026-10-17T21:36:00Z",
      excerpt: "row 72 content",
      metadata: { locator: "row=72" },
    },
  ],
  nodes: [
    {
      id: "n-1",
      type: "event",
      label: "DOOR_HELD_OPEN @ P2 lobby door",
      subtitle: "",
      summary: "raw summary",
      displaySummary: "Readable door held open summary",
      citations: ["EV-075:row=72"],
      position: { x: 0, y: 0 },
    },
    {
      id: "n-2",
      type: "device",
      label: "SC-EBC-01",
      displayLabel: "Secure cabinet, EBC",
      subtitle: "",
      summary: "Cabinet",
      citations: ["EV-075:row=72"],
      position: { x: 100, y: 0 },
    },
  ],
  edges: [
    {
      id: "e-1",
      source: "n-1",
      target: "n-2",
      type: "mentions",
      label: "near",
      citations: ["EV-075:row=72"],
      directed: true,
    },
  ],
  gaps: [],
  insights: [],
  suggestions: [],
  audit: [],
};

describe("Inspector readable fallbacks", () => {
  it("uses tidied node title, display summary, and readable source label", () => {
    const html = renderToStaticMarkup(
      <Inspector
        selection={{ kind: "node", id: "n-1" }}
        data={baseCase}
        onClose={() => {}}
        onSelect={() => {}}
      />,
    );
    expect(html).toContain("Door held open at P2 lobby door");
    expect(html).toContain("DOOR_HELD_OPEN @ P2 lobby door");
    expect(html).toContain("Readable door held open summary");
    expect(html).toContain("Workstation log");
  });

  it("humanizes metadata keys without changing their values", () => {
    const data: CaseData = {
      ...baseCase,
      sources: baseCase.sources.map((source) => ({
        ...source,
        metadata: { record_type: "call_log", evidence_id: "EV-075" },
      })),
    };
    const html = renderToStaticMarkup(
      <Inspector
        selection={{ kind: "node", id: "n-1" }}
        data={data}
        onClose={() => {}}
        onSelect={() => {}}
      />,
    );
    expect(html).toContain("Record type");
    expect(html).toContain("Evidence ID");
    expect(html).toContain("call_log");
    expect(html).not.toContain("<dt>record_type</dt>");
  });

  it("keeps acronyms upper-case in contradiction evidence", () => {
    const data: CaseData = {
      ...baseCase,
      contradictions: [
        {
          id: "X-01",
          title: "Phones disagree",
          text: "Two records disagree.",
          severity: "high",
          kind: "statement_vs_record",
          possibleReasons: [],
          resolvingEvidence: ["cctv_review", "dna_id_check"],
          citations: ["EV-075:row=72"],
        },
      ],
    };
    const html = renderToStaticMarkup(
      <Inspector
        selection={{ kind: "contradiction", id: "X-01" }}
        data={data}
        onClose={() => {}}
        onSelect={() => {}}
      />,
    );
    expect(html).toContain("CCTV review");
    expect(html).toContain("DNA ID check");
    expect(html).not.toContain("Cctv review");
  });

  it("shows the recorded time only when the source has one", () => {
    const withoutTime: CaseData = {
      ...baseCase,
      sources: baseCase.sources.map((source) => ({ ...source, timestamp: "" })),
    };
    const html = renderToStaticMarkup(
      <Inspector
        selection={{ kind: "node", id: "n-1" }}
        data={withoutTime}
        onClose={() => {}}
        onSelect={() => {}}
      />,
    );
    expect(html).not.toContain("Recorded:");
    const withTime = renderToStaticMarkup(
      <Inspector
        selection={{ kind: "node", id: "n-1" }}
        data={baseCase}
        onClose={() => {}}
        onSelect={() => {}}
      />,
    );
    expect(withTime).toContain("Recorded:");
  });

  it("formats a bare phone number used as a node title", () => {
    const data: CaseData = {
      ...baseCase,
      nodes: baseCase.nodes.map((node) =>
        node.id === "n-2"
          ? { ...node, label: "+14085550147", displayLabel: undefined }
          : node,
      ),
    };
    const html = renderToStaticMarkup(
      <Inspector
        selection={{ kind: "node", id: "n-2" }}
        data={data}
        onClose={() => {}}
        onSelect={() => {}}
      />,
    );
    expect(html).toContain("+1 408-555-0147");
  });

  it("uses readable node titles in edge descriptions", () => {
    const html = renderToStaticMarkup(
      <Inspector
        selection={{ kind: "edge", id: "e-1" }}
        data={baseCase}
        onClose={() => {}}
        onSelect={() => {}}
      />,
    );
    expect(html).toContain("Door held open at P2 lobby door");
    expect(html).toContain("Secure cabinet, EBC");
  });
});
