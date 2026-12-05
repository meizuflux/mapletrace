import { afterEach, describe, expect, it, vi } from "vitest";
import { build } from "vite";

const frontendRoot = decodeURIComponent(
  new URL("../", import.meta.url).pathname,
);
const configFile = decodeURIComponent(
  new URL("../vite.config.ts", import.meta.url).pathname,
);

type BuiltAsset = {
  type: string;
  fileName: string;
  source?: string | Uint8Array;
};

type BuildOutput = {
  output?: BuiltAsset[];
};

async function renderIndexHtml(): Promise<string> {
  const result = await build({
    root: frontendRoot,
    configFile,
    mode: "production",
    logLevel: "silent",
    build: { write: false },
  });
  const outputs = (Array.isArray(result) ? result : [result]) as BuildOutput[];
  const asset = outputs
    .flatMap((output) => output.output ?? [])
    .find((item) => item.type === "asset" && item.fileName === "index.html");
  if (!asset?.source) throw new Error("Vite did not emit index.html");
  return typeof asset.source === "string"
    ? asset.source
    : new TextDecoder().decode(asset.source);
}

function metaContent(html: string, attribute: string, key: string): string {
  const pattern = new RegExp(
    `<meta\\s+${attribute}="${key}"\\s+content="([^"]*)"`,
    "g",
  );
  const matches = [...html.matchAll(pattern)];
  expect(matches, `${attribute}=${key}`).toHaveLength(1);
  return matches[0][1];
}

describe("rendered share metadata", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("defaults the public API build to the mapletrace.work cards", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "/api");
    vi.stubEnv("VITE_SITE_ORIGIN", "");
    const html = await renderIndexHtml();

    expect(metaContent(html, "property", "og:url")).toBe(
      "https://mapletrace.work/",
    );
    expect(metaContent(html, "property", "og:image")).toBe(
      "https://mapletrace.work/og.png",
    );
    expect(metaContent(html, "name", "twitter:image")).toBe(
      "https://mapletrace.work/og.png",
    );
  });

  it("uses an explicit absolute origin instead of the public default", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "/api");
    vi.stubEnv("VITE_SITE_ORIGIN", "https://preview.example.test");
    const html = await renderIndexHtml();

    expect(metaContent(html, "property", "og:url")).toBe(
      "https://preview.example.test/",
    );
    expect(metaContent(html, "property", "og:image")).toBe(
      "https://preview.example.test/og.png",
    );
    expect(metaContent(html, "name", "twitter:image")).toBe(
      "https://preview.example.test/og.png",
    );
    expect(html).not.toContain("mapletrace.work");
  });

  it("keeps the fixture build from advertising the public site", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "mock");
    vi.stubEnv("VITE_SITE_ORIGIN", "");
    const html = await renderIndexHtml();

    expect(html).not.toContain('property="og:url"');
    expect(html).not.toContain('property="og:image"');
    expect(html).not.toContain('name="twitter:image"');
  });
});
