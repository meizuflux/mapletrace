// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { demoCase } from "../api/fixtures";
import { Inspector } from "../components/Inspector";
import { UPLOADS_OFF_REASON } from "../config";
import { LandingPage } from "./LandingPage";
import { ProjectManager } from "./Onboarding";
import { UploadModal } from "./UploadModal";

const flags = vi.hoisted(() => ({ mockUpload: false }));
vi.mock("../config", async (load) => {
  const config = await load<typeof import("../config")>();
  return {
    ...config,
    get UPLOADS_ENABLED() {
      return flags.mockUpload || config.UPLOADS_ENABLED;
    },
  };
});

let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  flags.mockUpload = false;
  vi.unstubAllGlobals();
});

it("explains disabled uploads and keeps the demo accessible", () => {
  const navigate = vi.fn();
  const onDemo = vi.fn();
  act(() =>
    root.render(
      <>
        <LandingPage navigate={navigate} onDemo={onDemo} />
        <ProjectManager
          projects={[]}
          persistent
          navigate={navigate}
          onDemo={onDemo}
          opening={false}
          error=""
        />
      </>,
    ),
  );
  for (const id of ["hero-upload-note", "project-upload-note"]) {
    const button = document.querySelector<HTMLButtonElement>(
      `button[aria-describedby="${id}"]`,
    )!;
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(document.getElementById(id)?.textContent).toContain(
      UPLOADS_OFF_REASON,
    );
    button.click();
  }
  expect(navigate).not.toHaveBeenCalled();
  expect(onDemo).not.toHaveBeenCalled();
  const demo = Array.from(document.querySelectorAll("button")).find((button) =>
    button.textContent?.includes("Explore the demo case"),
  );
  demo!.click();
  expect(onDemo).toHaveBeenCalledOnce();
});

function key(key: string, shiftKey = false) {
  const event = new KeyboardEvent("keydown", {
    key,
    shiftKey,
    bubbles: true,
    cancelable: true,
  });
  act(() => {
    window.dispatchEvent(event);
  });
  return event.defaultPrevented;
}

it("keeps focus and Escape with the active dialog through upload and handoff", () => {
  flags.mockUpload = true;
  const closeInspector = vi.fn();
  const closeUpload = vi.fn();
  const inspector = (
    <Inspector
      selection={{ kind: "source", id: demoCase.sources[0].id }}
      data={demoCase}
      onClose={closeInspector}
      onSelect={vi.fn()}
    />
  );
  act(() => root.render(<>{inspector}</>));
  const previous = document.activeElement;
  function show(uploading: boolean, ready = false) {
    act(() =>
      root.render(
        <>
          {inspector}
          <UploadModal
            projectName=""
            file={new File([], "preview.zip")}
            error=""
            uploading={uploading}
            confirmOpen={false}
            llmLive={false}
            progress={
              ready
                ? {
                    status: "ready",
                    progress: 1,
                    stage: "done",
                    message: "Ready",
                  }
                : undefined
            }
            statusError={false}
            readyCaseId={undefined}
            openingCase={false}
            onOpenCase={vi.fn()}
            onClose={closeUpload}
            onRetryStatus={vi.fn()}
            onProjectNameChange={vi.fn()}
            onFileChange={vi.fn()}
            onShowConfirm={vi.fn()}
            onUpload={vi.fn()}
          />
        </>,
      ),
    );
  }
  show(false);
  const dialog = document.querySelector('[role="dialog"]')!;
  expect(dialog.textContent).toMatch(
    /fictional case data and simulated progress/,
  );
  expect(dialog.textContent).toMatch(/ZIP contents are not read or uploaded/);
  const buttons = dialog.querySelectorAll("button");
  expect(document.activeElement).toBe(buttons[0]);
  expect(key("Tab", true)).toBe(true);
  expect(document.activeElement).toBe(buttons[buttons.length - 1]);
  expect(key("Tab")).toBe(true);
  expect(document.activeElement).toBe(buttons[0]);
  key("Escape");
  expect(closeUpload).toHaveBeenCalledOnce();
  show(true);
  key("Escape");
  expect(closeUpload).toHaveBeenCalledOnce();
  show(true, true);
  key("Escape");
  expect(closeUpload).toHaveBeenCalledTimes(2);
  expect(closeInspector).not.toHaveBeenCalled();
  act(() => root.render(<>{inspector}</>));
  expect(document.activeElement).toBe(previous);
  key("Escape");
  expect(closeInspector).toHaveBeenCalledOnce();
});
