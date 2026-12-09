import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FirstRunHint,
  FIRST_RUN_HINT_STORAGE_KEY,
  isFirstRunHintDismissed,
  persistFirstRunHintDismissed,
} from "./FirstRunHint";

function stubStorage(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  });
  return store;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("FirstRunHint", () => {
  it("shows the three steps as a polite status with a dismiss button", () => {
    stubStorage();
    const html = renderToStaticMarkup(<FirstRunHint />);
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("Start here");
    expect(html).toContain("Read the Key finding");
    expect(html).toContain("Open a source to check it");
    expect(html).toContain("Ask a question or check the gaps");
    expect(html).toContain('aria-label="Dismiss start here hint"');
  });

  it("renders nothing while hidden (replay growing)", () => {
    stubStorage();
    expect(renderToStaticMarkup(<FirstRunHint hidden />)).toBe("");
  });

  it("renders nothing once dismissal is remembered", () => {
    stubStorage({ [FIRST_RUN_HINT_STORAGE_KEY]: "1" });
    expect(renderToStaticMarkup(<FirstRunHint />)).toBe("");
  });

  it("persists dismissal globally under the namespaced key", () => {
    const store = stubStorage();
    expect(isFirstRunHintDismissed()).toBe(false);
    persistFirstRunHintDismissed();
    expect(store.get(FIRST_RUN_HINT_STORAGE_KEY)).toBe("1");
    expect(FIRST_RUN_HINT_STORAGE_KEY).toMatch(/^mapletrace:/);
    expect(isFirstRunHintDismissed()).toBe(true);
  });

  it("tolerates unavailable storage", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    });
    expect(isFirstRunHintDismissed()).toBe(false);
    expect(() => persistFirstRunHintDismissed()).not.toThrow();
    expect(renderToStaticMarkup(<FirstRunHint />)).toContain("Start here");
  });
});
