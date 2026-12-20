import { fileURLToPath } from "node:url";
import { join } from "pathe";
import type { UserConfig } from "vite";
import type { FastNode } from "@khulnasoft/fastnode/types";
import { afterEach, describe, expect, test } from "vitest";
import { fastnode } from "../../src/vite.ts";
import type { FastNodePluginConfig } from "../../src/vite.ts";
import { createFastNode } from "../../src/core/fastnode.ts";

const { resolveConfig } = (await import(
  process.env.FASTNODE_VITE_PKG || "vite"
)) as typeof import("vite");

const rootDir = fileURLToPath(new URL("./plugin-options-fixture", import.meta.url));

describe("vite: plugin options", () => {
  const instances: FastNode[] = [];

  afterEach(async () => {
    await Promise.all(instances.splice(0).map((instance) => instance.close()));
  });

  async function resolve(pluginConfig: FastNodePluginConfig = {}, userConfig: UserConfig = {}) {
    let fastNodeInstance: FastNode | undefined;
    const config = await resolveConfig(
      {
        root: rootDir,
        configFile: false,
        logLevel: "silent",
        ...userConfig,
        plugins: [
          fastnode(pluginConfig),
          {
            name: "capture",
            fastnode: { setup: (n) => void instances.push((fastNodeInstance = n)) },
          },
          ...(userConfig.plugins || []),
        ],
      },
      "build"
    );
    return { config, fastnode: fastNodeInstance! };
  }

  test("reads `vite` options from fastnode.config", async () => {
    const { config, fastnode } = await resolve();
    expect(Object.keys(config.environments)).toEqual(
      expect.arrayContaining(["api", "ssr", "fastnode"])
    );
    expect(fastnode.options.vite?.assetsImport).toBe(false);
    // `?assets` support makes the ssr environment emit assets
    expect(config.environments.ssr.build.emitAssets).toBe(false);
  });

  test("inline plugin options override fastnode.config", async () => {
    const { config } = await resolve({ vite: { assetsImport: true } });
    expect(config.environments.ssr.build.emitAssets).toBe(true);
  });

  test("reads `vite` options from the `@khulnasoft/fastnode` key of the vite config", async () => {
    const { config, fastnode } = await resolve(
      {},
      { fastnode: { vite: { services: { other: { entry: "./api-entry.ts" } } } } }
    );
    expect(Object.keys(config.environments)).toEqual(expect.arrayContaining(["api", "other"]));
    expect(Object.keys(fastnode.options.vite?.services || {}).sort()).toEqual(["api", "other"]);
  });

  test("reads inline `vite` options on a provided fastnode instance", async () => {
    const provided = await createFastNode({ rootDir });
    const { config, fastnode } = await resolve({
      _fastnode: provided,
      vite: { assetsImport: true, services: { other: { entry: "./api-entry.ts" } } },
    });
    expect(Object.keys(config.environments)).toEqual(
      expect.arrayContaining(["api", "other", "fastnode"])
    );
    expect(fastnode.options.vite?.assetsImport).toBe(true);
    expect(config.environments.ssr.build.emitAssets).toBe(true);
    expect(Object.keys(fastnode.options.vite?.services || {}).sort()).toEqual(["api", "other"]);
  });

  test("reads inline top-level `services` on a provided fastnode instance", async () => {
    const provided = await createFastNode({ rootDir });
    const { config, fastnode } = await resolve({
      _fastnode: provided,
      services: { other: { entry: "./api-entry" } },
    });
    expect(Object.keys(config.environments)).toEqual(expect.arrayContaining(["api", "other"]));
    // `vite.services` (alias) and server environments are registered in `services`
    expect(Object.keys(fastnode.options.services).sort()).toEqual(["api", "other", "ssr"]);
    expect(fastnode.options.services.other.entry).toBe(join(rootDir, "api-entry.ts"));
  });

  test("registers services added by fastnode modules", async () => {
    const { config, fastnode } = await resolve(
      {},
      {
        plugins: [
          {
            name: "add-services",
            fastnode: {
              setup(n) {
                n.options.vite!.services = {
                  ...n.options.vite!.services,
                  alias: { entry: "./api-entry.ts" },
                  // Overrides \`vite.services.api\` of fastnode.config
                  api: { entry: "./entry-server.ts" },
                };
                n.options.services.other = { entry: "./api-entry" };
              },
            },
          },
        ],
      }
    );
    expect(Object.keys(config.environments)).toEqual(
      expect.arrayContaining(["api", "alias", "other"])
    );
    expect(fastnode.options.services.other.entry).toBe(join(rootDir, "api-entry.ts"));
    expect(fastnode.options.services.api.entry).toBe(join(rootDir, "entry-server.ts"));
  });

  test("inline `vite.services` override `services` of the config", async () => {
    const inline = { vite: { services: { api: { entry: "./entry-server.ts" } } } };
    const { fastnode } = await resolve(inline);
    expect(fastnode.options.services.api.entry).toBe(join(rootDir, "entry-server.ts"));

    const provided = await createFastNode({
      rootDir,
      services: { api: { entry: "./api-entry.ts" } },
    });
    const { fastnode: fastnode2 } = await resolve({ _fastnode: provided, ...inline });
    expect(fastnode2.options.services.api.entry).toBe(join(rootDir, "entry-server.ts"));
  });
});
