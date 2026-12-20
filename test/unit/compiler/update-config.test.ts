import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "pathe";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FastNode, FastNodeConfig } from "@khulnasoft/fastnode/types";
import { addClientAssetsDir } from "../../../src/build/assets.ts";
import { createFastNode } from "../../../src/core/fastnode.ts";

const instances: { fastnode: FastNode; rootDir: string }[] = [];

async function setup(config: FastNodeConfig = {}) {
  const rootDir = await mkdtemp(join(tmpdir(), "fastnode-update-config-"));
  const fastnode = await createFastNode({
    rootDir,
    publicAssets: [{ baseURL: "build", dir: "public/build", maxAge: 3600 }],
    ...config,
  });
  instances.push({ fastnode, rootDir });
  return fastnode;
}

const immutable = { "cache-control": "public, max-age=3600, immutable" };

afterEach(async () => {
  for (const { fastnode, rootDir } of instances.splice(0)) {
    await fastnode.close();
    await rm(rootDir, { recursive: true, force: true });
  }
});

describe("fastnode.updateConfig", () => {
  it("keeps the route rules inferred from public assets", async () => {
    const fastnode = await setup();
    expect(fastnode.options.routeRules["/build/**"]).toMatchObject({ headers: immutable });

    await fastnode.updateConfig({ routeRules: { "/foo": { headers: { "x-foo": "1" } } } });
    expect(fastnode.options.routeRules["/foo"]).toMatchObject({ headers: { "x-foo": "1" } });
    expect(fastnode.options.routeRules["/build/**"]).toMatchObject({ headers: immutable });
    expect(fastnode.options.runtimeConfig.fastnode?.routeRules?.["/build/**"]).toMatchObject({
      headers: immutable,
    });
  });

  it("merges the inferred rule under a user rule for the same route", async () => {
    const fastnode = await setup();
    await fastnode.updateConfig({ routeRules: { "/build/**": { headers: { "x-build": "1" } } } });
    expect(fastnode.options.routeRules["/build/**"]).toMatchObject({
      headers: { ...immutable, "x-build": "1" },
    });

    await fastnode.updateConfig({
      routeRules: { "/build/**": { headers: { "cache-control": "no-cache" } } },
    });
    expect(fastnode.options.routeRules["/build/**"]).toMatchObject({
      headers: { "cache-control": "no-cache" },
    });
  });

  it("does not change public assets `maxAge` from updated rules", async () => {
    const fastnode = await setup();
    await fastnode.updateConfig({ routeRules: { "/build/**": { cache: { maxAge: 0 } } } });
    await fastnode.updateConfig({ routeRules: {} });
    expect(fastnode.options.publicAssets[0].maxAge).toBe(3600);
    expect(fastnode.options.routeRules["/build/**"]).toMatchObject({ headers: immutable });
  });

  it("is idempotent, including when updated with the resolved rules", async () => {
    const userRules = { "/foo": { headers: { "x-foo": "1" } } };
    const fastnode = await setup({ routeRules: structuredClone(userRules) });
    const initial = structuredClone(fastnode.options.routeRules);

    for (let i = 0; i < 2; i++) {
      await fastnode.updateConfig({ routeRules: structuredClone(userRules) });
      expect(fastnode.options.routeRules).toEqual(initial);
    }

    await fastnode.updateConfig({ routeRules: { ...fastnode.options.routeRules } });
    expect(fastnode.options.routeRules).toEqual(initial);

    const page = { "/page": { headers: { "x-page": "1" } } };
    await fastnode.updateConfig({ routeRules: { ...fastnode.options.routeRules, ...page } });
    await fastnode.updateConfig({ routeRules: { ...fastnode.options.routeRules, ...page } });
    expect(fastnode.options.routeRules).toEqual({ ...initial, ...page });
  });

  it("keeps the derived runtime config keys when updating `runtimeConfig`", async () => {
    const fastnode = await setup({
      baseURL: "/base/",
      experimental: { envExpansion: true },
      routeRules: { "/foo": { headers: { "x-foo": "1" } } },
      runtimeConfig: { foo: "bar" },
    });
    const initial = structuredClone(fastnode.options.runtimeConfig);

    await fastnode.updateConfig({ runtimeConfig: { foo: "baz" } });
    expect(fastnode.options.runtimeConfig).toEqual({ ...initial, foo: "baz" });

    await fastnode.updateConfig({
      routeRules: { "/foo": { headers: { "x-foo": "2" } } },
      runtimeConfig: { foo: "bar" },
    });
    expect(fastnode.options.runtimeConfig.foo).toBe("bar");
    expect(fastnode.options.runtimeConfig.fastnode?.routeRules).toEqual(
      fastnode.options.routeRules
    );
    expect(fastnode.options.routeRules["/build/**"]).toMatchObject({ headers: immutable });

    await fastnode.updateConfig({ routeRules: {} });
    expect(fastnode.options.runtimeConfig.foo).toBe("bar");
    expect(fastnode.options.runtimeConfig.app.baseURL).toBe("/base/");
  });

  it("keeps the route rules of client assets dirs", async () => {
    const fastnode = await setup({ publicAssets: [{ baseURL: "_assets", dir: "client" }] });
    await mkdir(join(fastnode.options.output.publicDir, "_assets"), { recursive: true });
    addClientAssetsDir(fastnode, "_assets");
    const rule = { headers: { "cache-control": "public, max-age=31536000, immutable" } };
    expect(fastnode.options.routeRules["/_assets/**"]).toEqual(rule);

    await fastnode.updateConfig({ routeRules: {} });
    expect(fastnode.options.routeRules["/_assets/**"]).toEqual(rule);

    await fastnode.updateConfig({ routeRules: { "/_assets/**": { headers: false } } });
    expect(fastnode.options.routeRules["/_assets/**"]).toEqual({ headers: false });
  });

  it("resolves after the `build:reload` hook", async () => {
    const fastnode = await setup();
    let reloaded = false;
    fastnode.hooks.hook("build:reload", async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      reloaded = true;
    });
    await fastnode.updateConfig({});
    expect(reloaded).toBe(true);
  });

  it("logs config hot reload in dev", async () => {
    const fastnode = await setup({ dev: true });
    const success = vi.spyOn(fastnode.logger, "success");
    await fastnode.updateConfig({});
    expect(success).toHaveBeenCalledWith("FastNode config hot reloaded!");
  });

  it("does not log config hot reload in build", async () => {
    const fastnode = await setup();
    const success = vi.spyOn(fastnode.logger, "success");
    await fastnode.updateConfig({});
    expect(success).not.toHaveBeenCalled();
  });
});
