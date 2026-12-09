import { ArrowUp } from "lucide-react";
import { type Ref, useState } from "react";

/** Free-typed questions always go to the model live (billed), so they need a live connection. */
export function ChatComposer({
  inputId,
  inputRef,
  live,
  available,
  pending,
  holding = false,
  onAsk,
  onCancel,
}: {
  inputId: string;
  inputRef?: Ref<HTMLTextAreaElement>;
  live: boolean;
  available: boolean;
  pending: boolean;
  /** The previous answer is still playing: the draft can be typed but not sent yet. */
  holding?: boolean;
  /** Kept for callers: the plain recorded-answers copy is the same either way when not live. */
  replayOnly?: boolean;
  onAsk: (text: string) => boolean;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState("");
  const enabled = available && live && !holding;
  const hintId = `${inputId}-hint`;
  return (
    <form
      className="chat-composer-wrap"
      onSubmit={(event) => {
        event.preventDefault();
        if (enabled && onAsk(draft)) setDraft("");
      }}
    >
      <div className="chat-composer">
        <label className="sr-only" htmlFor={inputId}>
          Ask a question
        </label>
        <textarea
          id={inputId}
          ref={inputRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={
            !available
              ? "Chat is unavailable"
              : live
                ? "Ask about the evidence…"
                : "Pick a suggested question"
          }
          rows={2}
          maxLength={1000}
          aria-describedby={hintId}
          disabled={!available || !live || pending}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
        />
        {pending ? (
          <button
            type="button"
            className="chat-send"
            onClick={onCancel}
            aria-label="Cancel request"
          >
            Cancel
          </button>
        ) : (
          <button
            type="submit"
            className="chat-send"
            disabled={!draft.trim() || !enabled}
            aria-label="Send question"
          >
            <ArrowUp size={17} />
          </button>
        )}
      </div>
      <p className="chat-footnote" id={hintId}>
        {!available
          ? "Chat isn't available for this case yet."
          : live
            ? "Typed questions call the model live and are billed per question. Answers cite their source records."
            : "Answers replay recordings made during the final run — no live model calls are made on this demo."}
      </p>
    </form>
  );
}
