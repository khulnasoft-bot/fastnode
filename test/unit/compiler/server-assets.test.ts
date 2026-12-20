import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "pathe";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastNode } from "@khulnasoft/fastnode/types";
import serverAssets from "../../../src/build/virtual/server-assets.ts";

describe("server assets", () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "fastnode-server-assets-"));
    await writeFile(join(dir, "data.txt"), "data");
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  async function meta(assetsMtime: boolean | Date) {
    const fastnode = {
      options: {
        dev: false,
        preset: "node-server",
        assetsMtime,
        serverAssets: [{ baseName: "server", dir }],
      },
    } as unknown as FastNode;
    const code = await (serverAssets(fastnode).template as () => Promise<string>)();
    return JSON.parse(code.match(/meta: (\{.*\})/)![1]);
  }

  it("leaves mtime out with `assetsMtime: false`", async () => {
    expect((await meta(true)).mtime).toBeTypeOf("string");
    expect(await meta(false)).toEqual({
      type: "text/plain; charset=utf-8",
      etag: expect.any(String),
    });
  });

  it("uses the `assetsMtime` date for all assets", async () => {
    expect((await meta(new Date(0))).mtime).toBe("1970-01-01T00:00:00.000Z");
  });
});
