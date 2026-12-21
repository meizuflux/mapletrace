import { ArrowUp, ChevronUp, MessageSquareText } from "lucide-react";
import { useId, useState, type CSSProperties } from "react";
import { queueQuestion } from "./chat-handoff";
import { useCaseChat } from "./useCaseChat";
import "./chat-panel.css";
import "./ask-widget.css";

/** Queues the question for the chat tab and asks the host to open it. Returns whether it was submitted. */
export function submitToChat(
  caseId: string,
  text: string,
  available: boolean,
  live: boolean,
  recordedSuggestion = false,
  onAsk: () => void,
) {
  const question = text.trim();
  if (!question || !available || (!live && !recordedSuggestion)) return false;
  queueQuestion(caseId, question);
  onAsk();
  return true;
}

/**
 * Small "Ask a question" box on the evidence board. It renders no answers: submitting opens the chat tab, which asks the
 * question and plays the answer there. Sits in the bottom strip, clear of the minimap, controls and legend. Suggested
 * questions stay hidden until the box is hovered or focused, then rise above it without moving it.
 */
export function AskWidget({
  caseId,
  enabled = true,
  onAsk,
}: {
  caseId: string;
  enabled?: boolean;
  /** Called after the question is queued; the host navigates to the chat tab. */
  onAsk: () => void;
}) {
  const chat = useCaseChat(caseId, { enabled });
  const [draft, setDraft] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const suggestionsId = useId();
  const available = enabled && chat.status?.available === true;
  const freeFormEnabled = available && chat.live;
  const suggestions = (chat.status?.suggestions ?? []).filter(
    (s) => s.recorded || chat.live,
  );
  const hasSuggestions = available && suggestions.length > 0;
  const canSend = Boolean(draft.trim()) && freeFormEnabled;
  const suggestionsOpen =
    hasSuggestions && !dismissed && (showSuggestions || hovered);

  const submit = (text: string, recordedSuggestion = false) => {
    if (
      submitToChat(
        caseId,
        text,
        available,
        chat.live,
        recordedSuggestion,
        onAsk,
      )
    ) {
      setDraft("");
      setShowSuggestions(false);
      setDismissed(false);
    }
  };

  return (
    <form
      className="ask-widget"
      aria-label="Ask a question"
      data-suggestions-open={suggestionsOpen}
      data-suggestions-dismissed={dismissed}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") {
          setHovered(false);
          setDismissed(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && suggestionsOpen) {
          event.stopPropagation();
          setShowSuggestions(false);
          setDismissed(true);
        }
      }}
      onSubmit={(event) => {
        event.preventDefault();
        submit(draft);
      }}
    >
      {hasSuggestions && (
        <ul
          id={suggestionsId}
          className="ask-chips"
          aria-label="Suggested questions"
        >
          {suggestions.slice(0, 3).map((s, i, all) => (
            // Nearest the box rises first.
            <li
              key={s.question}
              style={
                {
                  "--chip-delay": `${(all.length - 1 - i) * 45}ms`,
                } as CSSProperties
              }
            >
              <button
                type="button"
                className="ask-chip"
                onClick={() => submit(s.question, s.recorded)}
              >
                {s.question}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="ask-box">
        <MessageSquareText size={16} aria-hidden="true" />
        <label className="sr-only" htmlFor="ask-widget-input">
          Ask a question
        </label>
        <input
          id="ask-widget-input"
          value={draft}
          maxLength={1000}
          onChange={(event) => setDraft(event.target.value)}
          disabled={!freeFormEnabled}
          placeholder={
            !available ? "Chat is unavailable" : "Ask a question about the data"
          }
        />
        {hasSuggestions && (
          <button
            type="button"
            className="ask-suggestions-trigger"
            aria-label={
              suggestionsOpen
                ? "Hide suggested questions"
                : "Suggested questions"
            }
            aria-expanded={suggestionsOpen}
            aria-controls={suggestionsId}
            onClick={(event) => {
              if (suggestionsOpen) {
                setShowSuggestions(false);
                setDismissed(true);
                event.currentTarget.blur();
              } else {
                setDismissed(false);
                setShowSuggestions(true);
              }
            }}
          >
            <ChevronUp size={15} aria-hidden="true" />
          </button>
        )}
        <button
          type="submit"
          className={`ask-send${canSend ? " is-ready" : ""}`}
          aria-label="Send question"
          disabled={!canSend}
        >
          <ArrowUp size={15} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
