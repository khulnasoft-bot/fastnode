import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { FastNodeConfig } from "@khulnasoft/fastnode/types";
import { createFastNode } from "../../../src/core/fastnode.ts";
import { getRollupConfig } from "../../../src/build/rollup/config.ts";
import { getBundlerConfig } from "../../../src/build/vite/bundler.ts";
import type { FastNodePluginContext } from "../../../src/build/vite/types.ts";

const fastNodeFor = (config?: FastNodeConfig) =>
  createFastNode({
    rootDir: mkdtempSync(join(tmpdir(), "fastnode-import-attributes-")),
    compatibilityDate: "latest",
    ...config,
  });

const viteRollupOutput = async (config?: FastNodeConfig) => {
  const fastnode = await fastNodeFor(config);
  const { rollupConfig } = await getBundlerConfig({
    fastnode,
    _isRolldown: false,
  } as unknown as FastNodePluginContext);
  return rollupConfig!.output!;
};

// Rollup 4 defaults to `assert`, which Node.js removed in v22.
describe("import attributes", () => {
  it("emits external imports with the `with` key", async () => {
    const { output } = await getRollupConfig(await fastNodeFor());
    expect((output as { importAttributesKey?: string }).importAttributesKey).toBe("with");
  });

  it("uses the same key in the vite builder's rollup output", async () => {
    expect((await viteRollupOutput()).importAttributesKey).toBe("with");
  });

  it("keeps an explicit key from user config", async () => {
    const userConfig: FastNodeConfig = {
      rollupConfig: { output: { importAttributesKey: "assert" } },
    };
    const { output } = await getRollupConfig(await fastNodeFor(userConfig));
    expect((output as { importAttributesKey?: string }).importAttributesKey).toBe("assert");
    expect((await viteRollupOutput(userConfig)).importAttributesKey).toBe("assert");
  });
});
