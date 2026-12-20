import { readdir, rm } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { FastNode, FastNodeConfig } from "@khulnasoft/fastnode/types";
import type { InlineConfig } from "vite";
import { join } from "pathe";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

const { createBuilder } = (await import(
  process.env.FASTNODE_VITE_PKG || "vite"
)) as typeof import("vite");

const rootDir = fileURLToPath(new URL("./vite-base-fixture", import.meta.url));

async function createFixtureBuilder(viteConfig: InlineConfig, fastNodeConfig: FastNodeConfig = {}) {
  let fastnode: FastNode | undefined;
  const outDir = join(rootDir, ".output", String(viteConfig.base ?? "default"));
  const originalCwd = process.cwd();
  process.chdir(rootDir);
  try {
    const builder = await createBuilder({
      root: rootDir,
      logLevel: "warn",
      ...viteConfig,
      fastnode: {
        preset: "standard",
        serveStatic: true,
        ...fastNodeConfig,
        output: { dir: outDir },
      },
      plugins: [
        {
          name: "capture-fastnode",
          fastnode: {
            setup(_fastnode) {
              fastnode ??= _fastnode;
            },
          },
        },
      ],
    });
    return { builder, fastnode: fastnode!, outDir };
  } finally {
    process.chdir(originalCwd);
  }
}

// https://github.com/khulnasoft-bot/fastnode/issues/5021
describe("vite: `base` as FastNode `baseURL` (build)", () => {
  let entryFetch: (req: Request) => Promise<Response>;
  let builtAsset: string;
  let fastnode: FastNode;

  beforeAll(async () => {
    const result = await createFixtureBuilder({ base: "/app/" });
    fastnode = result.fastnode;
    const originalCwd = process.cwd();
    process.chdir(rootDir);
    try {
      await rm(result.outDir, { recursive: true, force: true });
      await result.builder.buildApp();
    } finally {
      process.chdir(originalCwd);
    }
    expect(fastnode.options.output.publicDir).toBe(join(result.outDir, "public/app/"));
    builtAsset = (await readdir(join(fastnode.options.output.publicDir, "assets"))).find((f) =>
      f.endsWith(".js")
    )!;
    const { default: entry } = await import(
      pathToFileURL(join(result.outDir, "server/index.mjs")).href
    );
    entryFetch = entry.fetch;
  }, 60_000);

  it("uses the Vite `base` as `baseURL`", () => {
    expect(fastnode.options.baseURL).toBe("/app/");
    expect(fastnode.options.runtimeConfig.app.baseURL).toBe("/app/");
  });

  it("serves client assets under the base", async () => {
    const res = await entryFetch(new Request(`http://localhost/app/assets/${builtAsset}`));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/javascript/);
  });

  it("renders routes under the base", async () => {
    const res = await entryFetch(new Request("http://localhost/app/about"));
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("<h1>renderer</h1>");
  });

  it("renders client scripts that load under the base", async () => {
    const html = await (await entryFetch(new Request("http://localhost/app/"))).text();
    const scripts = [...html.matchAll(/<script[^>]* src="([^"]+)"/g)].map((m) => m[1]!);
    expect(scripts).toEqual([`/app/assets/${builtAsset}`]);
    for (const src of scripts) {
      expect((await entryFetch(new Request(`http://localhost${src}`))).status).toBe(200);
    }
  });
});

describe("vite: `base` and FastNode `baseURL` sync (config)", () => {
  let fastnode: FastNode | undefined;

  afterEach(async () => {
    await fastnode?.close();
    fastnode = undefined;
  });

  it("uses FastNode `baseURL` as the Vite `base`", async () => {
    const result = await createFixtureBuilder({}, { baseURL: "/app/" });
    fastnode = result.fastnode;
    expect(result.builder.config.base).toBe("/app/");
    expect(fastnode.options.baseURL).toBe("/app/");
  });

  it("keeps an explicit FastNode `baseURL`", async () => {
    const result = await createFixtureBuilder({ base: "/app/" }, { baseURL: "/" });
    fastnode = result.fastnode;
    expect(result.builder.config.base).toBe("/app/");
    expect(fastnode.options.baseURL).toBe("/");
  });

  it.each(["./", "", "https://cdn.example.com/app/"])(
    "ignores a non-path Vite `base` (%j)",
    async (base) => {
      const result = await createFixtureBuilder({ base });
      fastnode = result.fastnode;
      expect(fastnode.options.baseURL).toBe("/");
    }
  );
});
