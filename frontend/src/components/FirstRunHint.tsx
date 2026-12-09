import { useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import "./first-run-hint.css";

/** Global (not per-case) dismissal flag, namespaced like the rest of the app. */
export const FIRST_RUN_HINT_STORAGE_KEY = "mapletrace:first-run-hint-dismissed";

export function isFirstRunHintDismissed(): boolean {
  try {
    return globalThis.localStorage.getItem(FIRST_RUN_HINT_STORAGE_KEY) === "1";
  } catch {
    // No storage (private mode, SSR tests): show the hint for this visit.
    return false;
  }
}

export function persistFirstRunHintDismissed(): void {
  try {
    globalThis.localStorage.setItem(FIRST_RUN_HINT_STORAGE_KEY, "1");
  } catch {
    // Dismissal still holds for this session via component state.
  }
}

/**
 * One-time "Start here" orientation strip for first-time board visitors.
 * Rendered by Board only inside the canvas and hidden while a replay is
 * growing; it never takes focus on mount, and Escape dismisses it while
 * focus is inside. `onDismiss` moves focus to a sensible board target
 * before the focused dismiss button unmounts.
 */
export function FirstRunHint({
  hidden = false,
  onDismiss,
}: {
  hidden?: boolean;
  onDismiss?: () => void;
}) {
  const [dismissed, setDismissed] = useState(isFirstRunHintDismissed);

  const dismiss = () => {
    persistFirstRunHintDismissed();
    onDismiss?.();
    setDismissed(true);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape") return;
    // Escape closes the hint only; it must not also collapse the toolbar
    // or close the inspector (same guard as the board Key popover).
    event.stopPropagation();
    dismiss();
  };

  if (hidden || dismissed) return null;

  return (
    <div
      className="first-run-hint"
      role="status"
      aria-live="polite"
      onKeyDown={onKeyDown}
    >
      <span className="first-run-hint-title">Start here</span>
      <ol className="first-run-hint-steps">
        <li>Read the Key finding</li>
        <li>Open a source to check it</li>
        <li>Ask a question or check the gaps</li>
      </ol>
      <button
        type="button"
        className="first-run-hint-dismiss"
        aria-label="Dismiss start here hint"
        onClick={dismiss}
      >
        <X size={13} aria-hidden="true" />
      </button>
    </div>
  );
}
