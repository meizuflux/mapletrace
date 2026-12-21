import {
  ChevronDown,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Activity,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { ReplayState } from "./useReplay";

/** Fired on `window` when the run panel opens or collapses. */
export const RUN_PANEL_EVENT = "mapletrace:run-panel";
import { CountUp } from "./CountUp";
import {
  describeEvent,
  feedRows,
  formatCost,
  formatDuration,
  formatTokens,
  phaseOrder,
  speeds,
  type Pace,
} from "./trace";
import "./replay.css";

const FEED_LIMIT = 60;

function timingLabel(replay: ReplayState) {
  if (!replay.timing) return "unavailable";
  if (replay.timing === "live") return "live";
  if (replay.timing === "estimated") return "estimated";
  return "recorded";
}

/** States plainly when the replay runs slower or faster than the chosen speed. */
function paceNote(pace: Pace | undefined, speed: number): string {
  if (!pace)
    return speed > 1
      ? "Long waits for the AI model are shortened, but every step is still shown"
      : "Waits are shown exactly as they happened in the recording";
  if (pace.kind === "slowed")
    return "This step was very fast in the recording, so we slow it down so you can follow it";
  return "The recording waits on the AI model here — we skip ahead so you don't have to wait.";
}

/** Floating run panel on the mind map: phases, counters, cost and an event feed. */
export function ReplayHud({
  replay,
  onProjects,
}: {
  replay: ReplayState;
  onProjects?: () => void;
}) {
  // A finished run opens as the compact "Run summary" chip so it never crowds the board; it stays open while a run
  // plays, and can always be expanded.
  const [expanded, setExpanded] = useState(
    () =>
      !replay.finished &&
      (typeof window === "undefined" ||
        !window.matchMedia("(max-width: 900px)").matches),
  );
  const [dismissedFinish, setDismissedFinish] = useState(false);
  const { progress: p } = replay;
  const live = replay.timing === "live" && replay.status === "processing";
  const open = expanded && !(replay.finished && dismissedFinish);
  // The story view leaves room for this panel; tell the board when it opens or closes so it can refit.
  useEffect(() => {
    window.dispatchEvent(new Event(RUN_PANEL_EVENT));
  }, [open]);
  const title = replay.failed
    ? "Run failed"
    : live
      ? "Live run"
      : replay.finished
        ? "Run summary"
        : "Replay of recorded run";

  // Collapse to the summary chip once the run is over, whether it was watched or opened after it finished.
  const [wasFinished, setWasFinished] = useState(replay.finished);
  if (replay.finished !== wasFinished) {
    setWasFinished(replay.finished);
    if (replay.finished) setExpanded(false);
    if (!replay.finished) {
      setExpanded(true);
      setDismissedFinish(false);
    }
  }

  const summary = replay.failed
    ? "run failed"
    : `${formatCost(p.costUsd)}${replay.timing ? ` · ${formatDuration(replay.endMs)}` : ""}`;
  const chip = (
    <button
      type="button"
      className="replay-chip"
      aria-expanded={open}
      aria-controls="replay-hud"
      aria-label={`${title}: ${summary}`}
      onClick={() => {
        if (open) {
          setExpanded(false);
          setDismissedFinish(true);
        } else {
          setExpanded(true);
          setDismissedFinish(false);
        }
      }}
    >
      <Activity size={14} aria-hidden="true" />
      <span className={replay.failed ? "replay-chip-label" : "sr-only"}>
        {title}
      </span>
      {!replay.failed && <strong>{summary}</strong>}
    </button>
  );
  if (!open) return chip;

  const feed = feedRows(replay.shown, FEED_LIMIT);
  const counters: Array<[string, number]> = [
    ["Files checked", p.filesParsed || p.filesHashed],
    ["Records read", p.records],
    ["People & devices found", p.entities],
    ["Pattern clues (ML)", p.mlSignals],
    ["AI model calls", p.llmCalls],
    ["Searches made", p.toolCalls],
    ["AI suggestions", p.insights],
  ];
  const recordTypes = Object.entries(p.recordTypes).sort((a, b) => b[1] - a[1]);
  const percent = replay.endMs
    ? Math.min(100, (replay.clockMs / replay.endMs) * 100)
    : 0;

  return (
    <>
      {chip}
      <aside
        className="replay-hud"
        id="replay-hud"
        aria-label={title}
        data-live={live}
        data-finished={replay.finished}
      >
        <header className="replay-hud-header">
          <div className="replay-hud-title">
            <h2>{title}</h2>
            <span className="replay-badge" data-timing={replay.timing}>
              Timing: {timingLabel(replay)}
            </span>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Collapse run panel"
            onClick={() => {
              setExpanded(false);
              setDismissedFinish(true);
            }}
          >
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        </header>

        {replay.failed && (
          <div className="replay-failure" role="alert">
            <strong>Analysis failed</strong>
            <p>
              {replay.failureMessage ??
                "This analysis didn't finish. Any board you can see is from the previous completed run, and the activity list below only goes part of the way through."}
            </p>
            <a
              href="/projects"
              onClick={(event) => {
                if (
                  !onProjects ||
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey ||
                  event.button !== 0
                )
                  return;
                event.preventDefault();
                onProjects();
              }}
            >
              Back to projects
            </a>
          </div>
        )}

        {live ? (
          <p className="replay-clock">
            Running now · {formatDuration(replay.clockMs)} elapsed
          </p>
        ) : replay.loading && !replay.timing ? (
          <p className="replay-clock">Loading the run…</p>
        ) : !replay.timing ? (
          <p className="replay-clock">Timing for this run isn't available.</p>
        ) : (
          <>
            <p className="replay-clock">
              {replay.finished ? (
                <>
                  Finished —{" "}
                  {replay.timing === "recorded"
                    ? "the recorded run"
                    : "the run"}{" "}
                  lasted {formatDuration(replay.endMs)}
                </>
              ) : (
                <>
                  Playing back{" "}
                  {replay.timing === "recorded"
                    ? "the recorded run"
                    : "the run"}{" "}
                  — {formatDuration(replay.clockMs)} of{" "}
                  {formatDuration(replay.endMs)}
                </>
              )}
              {!replay.finished && (
                <>
                  <br />
                  <em className="replay-slowed" data-pace={replay.pace?.kind}>
                    {paceNote(replay.pace, replay.speed)}
                  </em>
                </>
              )}
            </p>
            <div
              className="replay-bar"
              role="progressbar"
              aria-label="Replay position"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(percent)}
            >
              <span style={{ width: `${percent}%` }} />
            </div>
            <div className="replay-controls">
              <button
                type="button"
                className="text-button"
                onClick={replay.togglePlaying}
              >
                {replay.finished ? (
                  <>
                    <RotateCcw size={14} aria-hidden="true" /> Replay run
                  </>
                ) : replay.playing ? (
                  <>
                    <Pause size={14} aria-hidden="true" /> Pause
                  </>
                ) : (
                  <>
                    <Play size={14} aria-hidden="true" /> Play
                  </>
                )}
              </button>
              <div className="replay-speeds" role="group" aria-label="Speed">
                {speeds.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={replay.speed === s}
                    onClick={() => replay.setSpeed(s)}
                  >
                    {s}×
                  </button>
                ))}
              </div>
              {!replay.finished && (
                <button
                  type="button"
                  className="text-button"
                  onClick={replay.skipToEnd}
                >
                  <SkipForward size={14} aria-hidden="true" /> Skip to end
                </button>
              )}
            </div>
          </>
        )}

        <ol className="replay-phases" aria-label="Run phases">
          {phaseOrder.map(({ id, label }) => {
            const phase = p.phases[id];
            return (
              <li key={id} data-status={phase.status}>
                <span>{label}</span>
                <small>
                  {phase.status === "done"
                    ? formatDuration(phase.durationMs ?? 0)
                    : phase.status === "running"
                      ? "running"
                      : "waiting"}
                </small>
              </li>
            );
          })}
        </ol>

        <dl className="replay-counters">
          {counters.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>
                <CountUp
                  value={value}
                  duration={name === "AI suggestions" ? 700 : 350}
                />
              </dd>
            </div>
          ))}
        </dl>
        <div className="replay-cost" aria-label="Model cost of this recording">
          <div className="replay-cost-label">
            <span>Model cost of this recording</span>
            <small>
              {formatTokens(p.inputTokens)} in · {formatTokens(p.outputTokens)}{" "}
              out
            </small>
          </div>
          <strong>{formatCost(p.costUsd)}</strong>
        </div>

        {!replay.finished ? (
          <>
            {recordTypes.length > 0 && (
              <p className="replay-types">
                {recordTypes
                  .map(([name, count]) => `${name} ${count}`)
                  .join(" · ")}
              </p>
            )}
            <ol className="replay-feed" role="log" aria-label="Run events">
              {feed.map(({ event, count }) => (
                <li key={event.seq} data-phase={event.phase}>
                  <time>{formatDuration(event.tMs)}</time>
                  {describeEvent(event)}
                  {count > 1 && (
                    <span className="replay-feed-count">×{count}</span>
                  )}
                </li>
              ))}
            </ol>
          </>
        ) : (
          <details className="replay-details">
            <summary>Event log ({feed.length})</summary>
            {recordTypes.length > 0 && (
              <p className="replay-types">
                {recordTypes
                  .map(([name, count]) => `${name} ${count}`)
                  .join(" · ")}
              </p>
            )}
            <ol className="replay-feed" role="log" aria-label="Run events">
              {feed.map(({ event, count }) => (
                <li key={event.seq} data-phase={event.phase}>
                  <time>{formatDuration(event.tMs)}</time>
                  {describeEvent(event)}
                  {count > 1 && (
                    <span className="replay-feed-count">×{count}</span>
                  )}
                </li>
              ))}
            </ol>
          </details>
        )}
      </aside>
    </>
  );
}
