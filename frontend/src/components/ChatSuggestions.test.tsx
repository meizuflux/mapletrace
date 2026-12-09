import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ChatStatus } from "../api/chat";
import { ChatComposer } from "./ChatComposer";
import { ChatFailureNotice, ChatSuggestions } from "./ChatSuggestions";

const status: ChatStatus = {
  available: true,
  live: false,
  suggestions: [
    { question: "Who was there?", recorded: true },
    { question: "Where was he?", recorded: true },
    { question: "Who uses the phone?", recorded: false },
  ],
};

describe("ChatSuggestions", () => {
  it("lists every suggestion before the first question", () => {
    const html = renderToStaticMarkup(
      <ChatSuggestions
        status={status}
        live={false}
        disabled={false}
        onAsk={() => {}}
      />,
    );
    expect(html).toContain("Suggested questions");
    expect(html).toContain("Who was there?");
    expect(html).toContain("Who uses the phone?");
  });

  it("shows only questions not yet asked once a conversation exists", () => {
    const html = renderToStaticMarkup(
      <ChatSuggestions
        status={status}
        live={false}
        disabled={false}
        onAsk={() => {}}
        compact
        asked={["Who was there?"]}
      />,
    );
    expect(html).toContain("Ask next");
    expect(html).not.toContain("Who was there?");
    expect(html).toContain("Where was he?");
  });

  it("holds suggestions while an answer is still playing", () => {
    const html = renderToStaticMarkup(
      <ChatSuggestions
        status={status}
        live={false}
        disabled
        onAsk={() => {}}
        compact
        asked={[]}
      />,
    );
    expect(html.match(/disabled=""/g)?.length).toBe(3);
  });

  it("renders nothing when every suggestion has been asked", () => {
    const html = renderToStaticMarkup(
      <ChatSuggestions
        status={status}
        live={false}
        disabled={false}
        onAsk={() => {}}
        compact
        asked={status.suggestions!.map((s) => s.question)}
      />,
    );
    expect(html).toBe("");
  });

  it("shows the server's plain availability reason", () => {
    const html = renderToStaticMarkup(
      <ChatSuggestions
        status={{
          available: true,
          live: false,
          reason:
            "Live questions aren't available right now. Suggested questions replay their recorded answers.",
          suggestions: [{ question: "Who was there?", recorded: false }],
        }}
        live={false}
        disabled={false}
        onAsk={() => {}}
      />,
    );
    expect(html).toContain("Suggested questions replay their recorded answers");
    expect(html).not.toContain("API key");
  });

  it("renders replay_only failures as a status notice without Retry", () => {
    const html = renderToStaticMarkup(
      <ChatFailureNotice
        failure={{
          code: "replay_only",
          message:
            "This demo answers only recorded questions. Suggested questions replay once their answers are recorded; new live questions are turned off.",
        }}
        pending={false}
        onRetry={() => {}}
      />,
    );
    expect(html).toContain('role="status"');
    expect(html).toContain("Recorded answers only.");
    expect(html).toContain("new live questions are turned off");
    expect(html).not.toContain("Needs an API key");
    expect(html).not.toContain("Retry");
  });
});

describe("ChatComposer", () => {
  it("explains recorded answers in plain language", () => {
    const html = renderToStaticMarkup(
      <ChatComposer
        inputId="chat-test"
        live={false}
        available
        pending={false}
        replayOnly
        onAsk={() => false}
        onCancel={() => {}}
      />,
    );
    expect(html).toContain('placeholder="Pick a suggested question"');
    expect(html).toContain(
      "Answers replay recordings made during the final run — no live model calls are made on this demo.",
    );
    expect(html).not.toContain("API key");
    expect(html).not.toContain("replay-only");
  });
});

describe("ChatFailureNotice", () => {
  it("shows the backend's plain not-recorded message", () => {
    const html = renderToStaticMarkup(
      <ChatFailureNotice
        failure={{
          code: "needs_api_key",
          message:
            "This answer hasn't been recorded, and live questions aren't available right now. Suggested questions replay once their answers are recorded.",
        }}
        pending={false}
        onRetry={() => {}}
      />,
    );
    expect(html).toContain("No recorded answer.");
    expect(html).toContain(
      "Suggested questions replay once their answers are recorded",
    );
    expect(html).not.toContain("API key");
  });

  it("renders replay_only failures as a status notice without Retry", () => {
    const html = renderToStaticMarkup(
      <ChatFailureNotice
        failure={{
          code: "replay_only",
          message:
            "This demo answers only recorded questions. Suggested questions replay once their answers are recorded; new live questions are turned off.",
        }}
        pending={false}
        onRetry={() => {}}
      />,
    );
    expect(html).toContain('role="status"');
    expect(html).toContain("Recorded answers only.");
    expect(html).toContain("new live questions are turned off");
    expect(html).not.toContain("Needs an API key");
    expect(html).not.toContain("Retry");
  });
});

describe("ChatComposer", () => {
  it("explains recorded answers in plain language", () => {
    const html = renderToStaticMarkup(
      <ChatComposer
        inputId="chat-test"
        live={false}
        available
        pending={false}
        replayOnly
        onAsk={() => false}
        onCancel={() => {}}
      />,
    );
    expect(html).toContain('placeholder="Pick a suggested question"');
    expect(html).toContain(
      "Answers replay recordings made during the final run — no live model calls are made on this demo.",
    );
    expect(html).not.toContain("API key");
    expect(html).not.toContain("replay-only");
  });
});
