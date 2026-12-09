import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FailedRun } from "./FailedRun";
import { ReplayHud } from "./ReplayHud";
import { summarize } from "./trace";
import { traceStillRunning, type ReplayState } from "./useReplay";

const failedReplay: ReplayState = {
  mode: "replay",
  loading: false,
  filtering: true,
  timing: "recorded",
  status: "failed",
  events: [],
  shown: [],
  progress: summarize([]),
  clockMs: 0,
  endMs: 0,
  wallMs: 0,
  playing: false,
  speed: 1,
  finished: false,
  failed: true,
  failureMessage: "RuntimeError: ingest_zip: unknown archive",
  completedWatching: false,
  pace: undefined,
  setSpeed: () => {},
  togglePlaying: () => {},
  skipToEnd: () => {},
  restart: () => {},
};

describe("failed run", () => {
  it("treats a failed trace as terminal and stops polling", () => {
    expect(traceStillRunning("failed")).toBe(false);
    expect(traceStillRunning("ready")).toBe(false);
    expect(traceStillRunning("processing")).toBe(true);
  });

  it("renders the server's failure message with recovery actions", () => {
    const html = renderToStaticMarkup(
      <FailedRun
        message={failedReplay.failureMessage}
        onRetry={() => {}}
        onProjects={() => {}}
        onNewProject={() => {}}
      />,
    );
    expect(html).toContain("Analysis failed");
    expect(html).toContain("RuntimeError: ingest_zip: unknown archive");
    expect(html).toContain("Check again");
    expect(html).toContain("New project");
    expect(html).toContain("Back to projects");
    expect(html).not.toContain("still being analysed");
  });

  it("explains a failed run when the server sends no message", () => {
    const html = renderToStaticMarkup(<FailedRun />);
    expect(html).toContain("no board to show yet");
  });

  it("labels the run panel as failed instead of an empty replay", () => {
    const html = renderToStaticMarkup(<ReplayHud replay={failedReplay} />);
    expect(html).toContain("Run failed");
    expect(html).toContain("Analysis failed");
    expect(html).toContain("RuntimeError: ingest_zip: unknown archive");
    expect(html).not.toContain("Replay of recorded run");
  });

  it("keeps the failed label on the collapsed chip", () => {
    const html = renderToStaticMarkup(
      <ReplayHud replay={{ ...failedReplay, finished: true }} />,
    );
    expect(html).toContain("replay-chip");
    expect(html).toContain("Run failed");
  });

  it("renders unavailable timing cleanly without inventing a duration", () => {
    const noTiming: ReplayState = {
      ...failedReplay,
      failed: false,
      status: "ready",
      timing: null,
      loading: false,
      finished: false,
    };
    const expanded = renderToStaticMarkup(<ReplayHud replay={noTiming} />);
    expect(expanded).toContain("Timing: unavailable");
    expect(expanded).toContain("Timing for this run isn&#x27;t available.");

    const loading = renderToStaticMarkup(
      <ReplayHud replay={{ ...noTiming, loading: true }} />,
    );
    expect(loading).toContain("Loading the run…");

    const chip = renderToStaticMarkup(
      <ReplayHud replay={{ ...noTiming, finished: true }} />,
    );
    expect(chip).toContain("replay-chip");
    expect(chip).not.toContain("0:00");
  });

  it("uses neutral playback copy for estimated timing", () => {
    const html = renderToStaticMarkup(
      <ReplayHud
        replay={{
          ...failedReplay,
          failed: false,
          status: "ready",
          timing: "estimated",
          endMs: 12_000,
          finished: false,
        }}
      />,
    );
    expect(html).toContain("Timing: estimated");
    expect(html).toContain("Playing back the run — 0:00 of 0:12");
    expect(html).not.toContain("Playing back the recorded run");
    expect(html).not.toContain("estimated (from token counts)");
  });

  it("labels a recorded playback with its position in the run", () => {
    const html = renderToStaticMarkup(
      <ReplayHud
        replay={{
          ...failedReplay,
          failed: false,
          status: "ready",
          timing: "recorded",
          clockMs: 2_000,
          endMs: 506_000,
          finished: false,
        }}
      />,
    );
    expect(html).toContain("Timing: recorded");
    expect(html).toContain("Playing back the recorded run — 0:02 of 8:26");
    expect(html).toContain(
      "Waits are shown exactly as they happened in the recording",
    );
    expect(html).not.toContain("Replay clock");
    expect(html).not.toContain("watched for");
  });

  it("explains slowed and shortened pacing in plain words", () => {
    const base: ReplayState = {
      ...failedReplay,
      failed: false,
      status: "ready",
      timing: "recorded",
      endMs: 60_000,
      finished: false,
    };
    const slowed = renderToStaticMarkup(
      <ReplayHud
        replay={{
          ...base,
          pace: { kind: "slowed", phase: "ingest", speed: 0.1, realMs: 300 },
        }}
      />,
    );
    expect(slowed).toContain(
      "This step was very fast in the recording, so we slow it down so you can follow it",
    );
    expect(slowed).not.toContain("shown at 0.1×");

    const compressed = renderToStaticMarkup(
      <ReplayHud
        replay={{
          ...base,
          speed: 10,
          pace: {
            kind: "compressed",
            phase: "llm",
            realMs: 42_000,
            wallMs: 650,
          },
        }}
      />,
    );
    expect(compressed).toContain(
      "The recording waits on the AI model here — we skip ahead so you don&#x27;t have to wait.",
    );
    expect(compressed).not.toContain("Skipping model wait");
    expect(compressed).not.toContain("312×");

    const atSpeed = renderToStaticMarkup(
      <ReplayHud replay={{ ...base, speed: 10 }} />,
    );
    expect(atSpeed).toContain(
      "Long waits for the AI model are shortened, but every step is still shown",
    );
    expect(atSpeed).not.toContain("Model waits are shortened");
  });

  it("uses plain phase, counter and cost labels in the expanded panel", () => {
    const html = renderToStaticMarkup(
      <ReplayHud
        replay={{
          ...failedReplay,
          failed: false,
          status: "ready",
          timing: "recorded",
          endMs: 12_000,
          finished: false,
        }}
      />,
    );
    for (const label of [
      "Reading files",
      "Rule checks",
      "Pattern clues",
      "AI reads the evidence",
      "AI agent",
      "Final board",
      "Files checked",
      "Records read",
      "People &amp; devices found",
      "Pattern clues (ML)",
      "AI model calls",
      "Searches made",
      "AI suggestions",
      "Model cost of this recording",
    ])
      expect(html).toContain(label);
    expect(html).not.toContain("LLM claims");
    expect(html).not.toContain("Agent insights");
  });
});
