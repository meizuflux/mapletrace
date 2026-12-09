import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LandingPage } from "./LandingPage";

const render = (props: { opening?: boolean; error?: string } = {}) =>
  renderToStaticMarkup(
    <LandingPage navigate={() => {}} onDemo={() => {}} {...props} />,
  );

const heroDemoButton = (html: string) =>
  html.match(
    /<button[^>]*class="[^"]*hero-btn-primary[^"]*"[^>]*>[\s\S]*?<\/button>/,
  )?.[0];

const retryButton = (html: string) =>
  html.match(
    /<button[^>]*class="[^"]*landing-demo-alert-retry[^"]*"[^>]*>Try again<\/button>/,
  )?.[0];

describe("landing demo recovery", () => {
  it("shows the failure as an accessible alert with a retry", () => {
    const html = render({
      error:
        "The demo case is not available on this deployment. Try again later.",
    });
    expect(html).toContain('role="alert"');
    expect(html).toContain(
      "The demo case is not available on this deployment. Try again later.",
    );
    expect(html).toContain("Try again");
    expect(retryButton(html)).not.toContain("disabled");
  });

  it("has no alert while the demo is not failing", () => {
    expect(render()).not.toContain('role="alert"');
  });

  it("disables demo triggers while a case opens", () => {
    expect(heroDemoButton(render({ opening: true }))).toContain("disabled");
    expect(heroDemoButton(render())).not.toContain("disabled");
    expect(
      retryButton(render({ opening: true, error: "Temporary failure." })),
    ).toContain("disabled");
  });

  it("discloses mock mode and that ZIP contents are never read", () => {
    const html = render();
    expect(html).toContain("ZIP contents are never read");
    expect(html).toContain("mock adapter");
  });
});

describe("landing copy", () => {
  it("leads with a plain explanation a cold reader can skim", () => {
    const html = render();
    expect(html).toContain("turns a ZIP of case evidence");
    expect(html).toContain("You never have to take a claim on trust.");
  });

  it("explains the pipeline in plain words, with the AI limits kept", () => {
    const html = render();
    expect(html).toContain("Check the files are intact");
    expect(html).toContain("Change one byte and the code changes");
    expect(html).toContain("trained only on this case");
    expect(html).toContain("labelled as leads, never findings");
    // Static markup escapes the apostrophe, so match either side of it.
    expect(html).toContain("change the findings above");
    expect(html).toContain("deterministic — they run the same way every");
    expect(html).not.toContain("deterministic until the optional AI");
    expect(html).not.toContain("SHA-256 · manifest check");
  });

  it("shows the verified Kestrel numbers", () => {
    const html = render();
    expect(html).toContain("57");
    expect(html).toContain("files in the archive");
    expect(html).toContain("5,630");
    expect(html).toContain("records read from them");
    expect(html).toContain("56 of 56");
    expect(html).toContain("manifest fingerprint checks match");
    expect(html).toContain("kinds of evidence");
  });

  it("keeps the hero citations and the fictional-case disclosure", () => {
    const html = render();
    expect(html).toContain("EV-090 · line 14");
    expect(html).toContain("EV-070 · BDG-000614");
    expect(html).toContain("Fictional case.");
  });
});
