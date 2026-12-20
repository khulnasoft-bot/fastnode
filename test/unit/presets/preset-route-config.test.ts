import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "pathe";
import { afterAll, describe, expect, it, vi } from "vitest";
import type { FastNode, FastNodeOptions } from "@khulnasoft/fastnode/types";

import { writeHeaders, writeRedirects } from "../../../src/presets/netlify/utils.ts";
import {
  moveCFRedirects,
  writeCFHeaders,
  writeCFPagesRedirects,
} from "../../../src/presets/cloudflare/utils.ts";
import { writeEdgeOneConfig } from "../../../src/presets/edgeone/utils.ts";
import { isSplatExpressible, sortRoutes } from "../../../src/presets/_utils/routes.ts";

const dirs: string[] = [];

afterAll(async () => {
  await Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true })));
});

async function createFastNode(options: Partial<FastNodeOptions>) {
  const dir = await mkdtemp(join(tmpdir(), "fastnode-preset-route-config-"));
  dirs.push(dir);
  await mkdir(join(dir, "public"));
  const fastnode = {
    _prerenderedRoutes: [],
    scannedHandlers: [],
    routing: { sync: () => {}, routes: { routes: [] } },
    logger: { info: vi.fn(), warn: vi.fn() },
    options: {
      baseURL: "/",
      static: false,
      handlers: [],
      routeRules: {},
      publicAssets: [],
      // Resolved output dirs always end with a slash
      output: {
        dir: dir + "/",
        publicDir: join(dir, "public") + "/",
        serverDir: join(dir, "server") + "/",
      },
      ...options,
    },
  } as unknown as FastNode;
  return { dir, fastnode };
}

// `_redirects` rules are matched in order, first match wins
const redirectSources = (contents: string) =>
  contents
    .split("\n")
    .filter(Boolean)
    .map((line) => line.split(/\s+/)[0]);

describe("netlify _redirects and _headers", () => {
  it("lists more specific redirects first", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: {
        "/a/b": { redirect: { to: "/b", status: 302 } },
        "/a/:id": { redirect: { to: "/id", status: 302 } },
        "/a/**": { redirect: { to: "/all", status: 302 } },
      },
    });
    await writeRedirects(fastnode);
    const redirects = await readFile(join(dir, "public/_redirects"), "utf8");
    expect(redirectSources(redirects)).toEqual(["/a/b", "/a/:id", "/a/*"]);
  });

  it("converts named catch-all params to a splat", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: {
        "/old/**:path": { redirect: { to: "/new/**", status: 302 } },
        "/hdr/**:path": { headers: { "x-hdr": "1" } },
      },
    });
    await writeRedirects(fastnode);
    await writeHeaders(fastnode);
    expect(await readFile(join(dir, "public/_redirects"), "utf8")).toBe(
      "/old/*\t/new/:splat\t302!\n"
    );
    expect(await readFile(join(dir, "public/_headers"), "utf8")).toBe("/hdr/*\n  x-hdr: 1\n");
  });

  it("prefixes sources with the baseURL and writes to the publish root", async () => {
    const { dir, fastnode } = await createFastNode({
      baseURL: "/base/",
      static: true,
      routeRules: {
        "/old/**": { redirect: { to: "/new/**", status: 301 } },
        "/hdr/**": { headers: { "x-hdr": "1" } },
      },
    });
    // Netlify presets output public assets to `dist/{{ baseURL }}`
    fastnode.options.output.publicDir = join(dir, "public/base") + "/";
    await mkdir(fastnode.options.output.publicDir);
    await writeFile(join(fastnode.options.output.publicDir, "404.html"), "");
    await writeRedirects(fastnode);
    await writeHeaders(fastnode);
    expect(await readFile(join(dir, "public/_redirects"), "utf8")).toBe(
      "/base/old/*\t/new/:splat\t301!\n/base/* /base/404.html 404"
    );
    expect(await readFile(join(dir, "public/_headers"), "utf8")).toBe("/base/hdr/*\n  x-hdr: 1\n");

    // Rebuilding does not merge the previous output again
    await writeRedirects(fastnode);
    await writeHeaders(fastnode);
    expect(await readFile(join(dir, "public/_redirects"), "utf8")).toBe(
      "/base/old/*\t/new/:splat\t301!\n/base/* /base/404.html 404"
    );
    expect(await readFile(join(dir, "public/_headers"), "utf8")).toBe("/base/hdr/*\n  x-hdr: 1\n");
  });

  it("moves user files from the baseURL dir to the publish root", async () => {
    const { dir, fastnode } = await createFastNode({
      baseURL: "/base/",
      routeRules: {
        "/old/**": { redirect: { to: "/new/**", status: 301 } },
        "/hdr/**": { headers: { "x-hdr": "1" } },
      },
    });
    fastnode.options.output.publicDir = join(dir, "public/base") + "/";
    await mkdir(fastnode.options.output.publicDir);
    await writeFile(join(fastnode.options.output.publicDir, "_redirects"), "/user /other 302");
    await writeFile(join(fastnode.options.output.publicDir, "_headers"), "/user\n  x-user: 1");
    await writeRedirects(fastnode);
    await writeHeaders(fastnode);
    expect(await readFile(join(dir, "public/_redirects"), "utf8")).toBe(
      "/user /other 302\n/base/old/*\t/new/:splat\t301!\n"
    );
    expect(await readFile(join(dir, "public/_headers"), "utf8")).toBe(
      "/user\n  x-user: 1\n/base/hdr/*\n  x-hdr: 1\n"
    );
    expect(existsSync(join(dir, "public/base/_redirects"))).toBe(false);
    expect(existsSync(join(dir, "public/base/_headers"))).toBe(false);
  });

  it("keeps a user fallback under the baseURL", async () => {
    const { dir, fastnode } = await createFastNode({
      baseURL: "/base/",
      routeRules: { "/old/**": { redirect: { to: "/new/**", status: 301 } } },
    });
    fastnode.options.output.publicDir = join(dir, "public/base") + "/";
    await mkdir(fastnode.options.output.publicDir);
    await writeFile(
      join(fastnode.options.output.publicDir, "_redirects"),
      "/base/* /base/index.html 200"
    );
    await writeRedirects(fastnode);
    expect(await readFile(join(dir, "public/_redirects"), "utf8")).toBe(
      "/base/* /base/index.html 200"
    );
  });

  it("writes to a custom publicDir that does not end with the baseURL", async () => {
    const { dir, fastnode } = await createFastNode({
      baseURL: "/app/",
      routeRules: { "/old/**": { redirect: { to: "/new/**", status: 301 } } },
    });
    await writeRedirects(fastnode);
    expect(await readFile(join(dir, "public/_redirects"), "utf8")).toBe(
      "/app/old/*\t/new/:splat\t301!\n"
    );
    expect(existsSync(join(dir, "_redirects"))).toBe(false);
  });

  it("skips rules without headers", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: {
        "/**": { cors: {}, headers: {} },
        "/hdr/**": { headers: { "x-hdr": "1" } },
      },
    });
    await writeHeaders(fastnode);
    expect(await readFile(join(dir, "public/_headers"), "utf8")).toBe("/hdr/*\n  x-hdr: 1\n");
  });

  it("adds the CORS headers of public asset dirs", async () => {
    const { dir, fastnode } = await createFastNode({
      baseURL: "/app/",
      routeRules: { "/**": { cors: {} } },
      publicAssets: [{ dir: "public", baseURL: "/build" }],
    });
    await writeHeaders(fastnode);
    expect(await readFile(join(dir, "public/_headers"), "utf8")).toBe(
      "/app/build/*\n  access-control-allow-origin: *\n  access-control-expose-headers: *\n"
    );
  });

  it("keeps CORS headers of the user `_headers` for public asset dirs", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: { "/**": { cors: {} } },
      publicAssets: [{ dir: "public", baseURL: "/build" }],
    });
    const userHeaders =
      "/build/*\n  access-control-allow-origin: https://fastnode.khulnasoft.com\n";
    await writeFile(join(dir, "public/_headers"), userHeaders);
    await writeHeaders(fastnode);
    expect(await readFile(join(dir, "public/_headers"), "utf8")).toBe(
      userHeaders + "\n/build/*\n  access-control-expose-headers: *\n"
    );
  });

  it("skips method-scoped rules with a warning", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: {
        "GET /old/**": { redirect: { to: "/new/**", status: 302 } },
        "/plain/**": { redirect: { to: "/other/**", status: 302 } },
        "GET /hdr/**": { headers: { "x-get": "1" } },
        "/hdr/**": { headers: { "x-hdr": "1" } },
      },
    });
    await writeRedirects(fastnode);
    await writeHeaders(fastnode);
    expect(await readFile(join(dir, "public/_redirects"), "utf8")).toBe(
      "/plain/*\t/other/:splat\t302!\n"
    );
    expect(await readFile(join(dir, "public/_headers"), "utf8")).toBe("/hdr/*\n  x-hdr: 1\n");
    expect(fastnode.logger.warn).toHaveBeenCalledTimes(2);
    expect(fastnode.logger.warn).toHaveBeenCalledWith(
      expect.stringMatching(/`GET \/old\/\*\*`.*`_redirects`/)
    );
    expect(fastnode.logger.warn).toHaveBeenCalledWith(
      expect.stringMatching(/`GET \/hdr\/\*\*`.*`_headers`/)
    );
  });

  it("skips redirects that would shadow a skipped method-scoped redirect", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: {
        "/old/**": { redirect: { to: "/a/**", status: 302 } },
        "GET /old/**": { redirect: { to: "/b/**", status: 302 } },
        "/old/specific": { redirect: { to: "/sp", status: 302 } },
        "/s/**": { redirect: { to: "/t/**", status: 302 } },
        "GET /s/a": { redirect: { to: "/u", status: 302 } },
        "/keep/**": { redirect: { to: "/k/**", status: 302 } },
      },
    });
    await writeRedirects(fastnode);
    const redirects = await readFile(join(dir, "public/_redirects"), "utf8");
    expect(redirectSources(redirects).sort()).toEqual(["/keep/*", "/old/specific"]);
    expect(fastnode.logger.warn).toHaveBeenCalledTimes(4);
    expect(fastnode.logger.warn).toHaveBeenCalledWith(
      expect.stringMatching(/`\/old\/\*\*`.*`GET \/old\/\*\*`/)
    );
    expect(fastnode.logger.warn).toHaveBeenCalledWith(
      expect.stringMatching(/`\/s\/\*\*`.*`GET \/s\/a`/)
    );
  });
  it("skips route rules the splat syntax cannot express", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: {
        "/ok/:id": { redirect: { to: "/id", status: 302 } },
        "/num/:id(\\d+)": { redirect: { to: "/num", status: 302 } },
        "/opt/:id?": { redirect: { to: "/opt", status: 302 } },
        "/ok/**": { headers: { "x-ok": "1" } },
        "/files/*.png": { headers: { "x-png": "1" } },
        "/a/**/b": { headers: { "x-ab": "1" } },
      },
    });
    await writeRedirects(fastnode);
    await writeHeaders(fastnode);
    expect(await readFile(join(dir, "public/_redirects"), "utf8")).toBe("/ok/:id\t/id\t302!\n");
    expect(await readFile(join(dir, "public/_headers"), "utf8")).toBe(
      "/files/*.png\n  x-png: 1\n/ok/*\n  x-ok: 1\n"
    );
    expect(fastnode.logger.warn).toHaveBeenCalledTimes(3);
    expect(fastnode.logger.warn).toHaveBeenCalledWith(
      expect.stringMatching(/`\/a\/\*\*\/b`.*`_headers`/)
    );
  });

  it("skips redirects that would shadow an unexpressible redirect", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: {
        "/num/:id(\\d+)": { redirect: { to: "/n", status: 302 } },
        "/num/**": { redirect: { to: "/all", status: 302 } },
        "/keep/**": { redirect: { to: "/k", status: 302 } },
      },
    });
    await writeRedirects(fastnode);
    expect(await readFile(join(dir, "public/_redirects"), "utf8")).toBe("/keep/*\t/k\t302!\n");
    expect(fastnode.logger.warn).toHaveBeenCalledTimes(2);
    expect(fastnode.logger.warn).toHaveBeenCalledWith(
      expect.stringMatching(/`\/num\/\*\*`.*`\/num\/:id\(\\d\+\)`/)
    );
  });

  // https://github.com/khulnasoft-bot/fastnode/issues/1415
  it("forces redirects so that they apply where a file exists", async () => {
    const { dir, fastnode } = await createFastNode({
      static: true,
      routeRules: {
        "/old/**": { redirect: { to: "/new/**", status: 307 } },
        "/moved": { redirect: { to: "https://fastnode.khulnasoft.com", status: 301 } },
      },
    });
    await writeFile(join(dir, "public/404.html"), "");
    await writeRedirects(fastnode);
    expect(await readFile(join(dir, "public/_redirects"), "utf8")).toBe(
      "/moved\thttps://fastnode.khulnasoft.com\t301!\n/old/*\t/new/:splat\t302!\n/* /404.html 404"
    );
  });

  it("does not force redirects that a more specific rule opts out of", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: {
        "/old/**": { redirect: { to: "/new/**", status: 302 } },
        "/old/keep": { redirect: false },
        "/old/keep/sub": { redirect: { to: "/sub", status: 302 } },
        "/other/**": { redirect: { to: "/o/**", status: 302 } },
      },
    });
    await writeRedirects(fastnode);
    expect(await readFile(join(dir, "public/_redirects"), "utf8")).toBe(
      "/other/*\t/o/:splat\t302!\n/old/keep/sub\t/sub\t302!\n/old/*\t/new/:splat\t302\n"
    );
    expect(fastnode.logger.warn).toHaveBeenCalledTimes(1);
    expect(fastnode.logger.warn).toHaveBeenCalledWith(
      expect.stringMatching(/`\/old\/\*\*`.*`\/old\/keep`/)
    );
  });

  it("does not force redirects to the same path with or without a trailing slash", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: {
        "/docs": { redirect: { to: "/docs/", status: 301 } },
        "/guide/": { redirect: { to: "/guide", status: 301 } },
      },
    });
    await writeRedirects(fastnode);
    expect(await readFile(join(dir, "public/_redirects"), "utf8")).toBe(
      "/guide/\t/guide\t301\n/docs\t/docs/\t301\n"
    );
  });
});

describe("cloudflare pages _redirects and _headers", () => {
  it("lists more specific redirects first", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: {
        "/a/b": { redirect: { to: "/b", status: 302 } },
        "/a/:id": { redirect: { to: "/id", status: 302 } },
        "/a/**": { redirect: { to: "/all", status: 302 } },
      },
    });
    await writeCFPagesRedirects(fastnode);
    const redirects = await readFile(join(dir, "_redirects"), "utf8");
    expect(redirectSources(redirects)).toEqual(["/a/b", "/a/:id", "/a/*"]);
  });

  it("interpolates the splat into redirect targets", async () => {
    const { dir, fastnode } = await createFastNode({
      baseURL: "/base/",
      routeRules: {
        "/old/**:path": { redirect: { to: "/new/**", status: 301 } },
        "/ext/**": { redirect: { to: "https://fastnode.khulnasoft.com/**", status: 302 } },
        "/cdn/**": { redirect: { to: "//cdn.fastnode.khulnasoft.com/**", status: 302 } },
        "/hdr/**:path": { headers: { "x-hdr": "1" } },
      },
    });
    await writeCFPagesRedirects(fastnode);
    await writeCFHeaders(fastnode, "output");
    expect(await readFile(join(dir, "_redirects"), "utf8")).toBe(
      "/base/cdn/*\t//cdn.fastnode.khulnasoft.com/:splat\t302\n/base/ext/*\thttps://fastnode.khulnasoft.com/:splat\t302\n/base/old/*\t/new/:splat\t301\n"
    );
    expect(await readFile(join(dir, "_headers"), "utf8")).toBe("/base/hdr/*\n  x-hdr: 1");
  });

  it("skips rules without headers", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: {
        "/**": { cors: {}, headers: {} },
        "/hdr/**": { headers: { "x-hdr": "1" } },
      },
    });
    await writeCFHeaders(fastnode, "output");
    expect(await readFile(join(dir, "_headers"), "utf8")).toBe("/hdr/*\n  x-hdr: 1");
  });

  it("adds the CORS headers of public asset dirs", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: { "/**": { cors: {} }, "/hdr/**": { headers: { "x-hdr": "1" } } },
      publicAssets: [{ dir: "public", baseURL: "/build" }],
    });
    await writeCFHeaders(fastnode, "output");
    expect(await readFile(join(dir, "_headers"), "utf8")).toBe(
      "/hdr/*\n  x-hdr: 1\n/build/*\n  access-control-allow-origin: *\n  access-control-expose-headers: *"
    );
  });

  it("keeps CORS headers of the user `_headers` for public asset dirs", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: { "/**": { cors: {} } },
      publicAssets: [{ dir: "public", baseURL: "/build" }],
    });
    const userHeaders = "/build/*\n  access-control-allow-origin: https://fastnode.khulnasoft.com";
    await writeFile(join(dir, "_headers"), userHeaders);
    await writeCFHeaders(fastnode, "output");
    expect(await readFile(join(dir, "_headers"), "utf8")).toBe(
      userHeaders + "\n/build/*\n  access-control-expose-headers: *"
    );
  });

  it("skips method-scoped rules with a warning", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: {
        "GET /old/**": { redirect: { to: "/new/**", status: 302 } },
        "/plain/**": { redirect: { to: "/other/**", status: 302 } },
        "GET /hdr/**": { headers: { "x-get": "1" } },
        "/hdr/**": { headers: { "x-hdr": "1" } },
      },
    });
    await writeCFPagesRedirects(fastnode);
    await writeCFHeaders(fastnode, "output");
    expect(await readFile(join(dir, "_redirects"), "utf8")).toBe("/plain/*\t/other/:splat\t302\n");
    expect(await readFile(join(dir, "_headers"), "utf8")).toBe("/hdr/*\n  x-hdr: 1");
    expect(fastnode.logger.warn).toHaveBeenCalledTimes(2);
    expect(fastnode.logger.warn).toHaveBeenCalledWith(
      expect.stringMatching(/`GET \/old\/\*\*`.*`_redirects`/)
    );
    expect(fastnode.logger.warn).toHaveBeenCalledWith(
      expect.stringMatching(/`GET \/hdr\/\*\*`.*`_headers`/)
    );
  });

  it("skips redirects that would shadow a skipped method-scoped redirect", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: {
        "/old/**": { redirect: { to: "/a/**", status: 302 } },
        "GET /old/**": { redirect: { to: "/b/**", status: 302 } },
        "/old/specific": { redirect: { to: "/sp", status: 302 } },
        "/s/**": { redirect: { to: "/t/**", status: 302 } },
        "GET /s/a": { redirect: { to: "/u", status: 302 } },
        "/keep/**": { redirect: { to: "/k/**", status: 302 } },
      },
    });
    await writeCFPagesRedirects(fastnode);
    const redirects = await readFile(join(dir, "_redirects"), "utf8");
    expect(redirectSources(redirects).sort()).toEqual(["/keep/*", "/old/specific"]);
    expect(fastnode.logger.warn).toHaveBeenCalledTimes(4);
    expect(fastnode.logger.warn).toHaveBeenCalledWith(
      expect.stringMatching(/`\/old\/\*\*`.*`GET \/old\/\*\*`/)
    );
    expect(fastnode.logger.warn).toHaveBeenCalledWith(
      expect.stringMatching(/`\/s\/\*\*`.*`GET \/s\/a`/)
    );
  });
  it("skips route rules the splat syntax cannot express", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: {
        "/ok/:id": { redirect: { to: "/id", status: 302 } },
        "/num/:id(\\d+)": { redirect: { to: "/num", status: 302 } },
        "/files/*.png": { redirect: { to: "/png", status: 302 } },
        "/ok/**": { headers: { "x-ok": "1" } },
        "/a/:id/*.png": { headers: { "x-png": "1" } },
        "/a/**/b": { headers: { "x-ab": "1" } },
      },
    });
    await writeCFPagesRedirects(fastnode);
    await writeCFHeaders(fastnode, "output");
    expect(await readFile(join(dir, "_redirects"), "utf8")).toBe("/ok/:id\t/id\t302\n");
    expect(await readFile(join(dir, "_headers"), "utf8")).toBe(
      "/a/:id/*.png\n  x-png: 1\n/ok/*\n  x-ok: 1"
    );
    expect(fastnode.logger.warn).toHaveBeenCalledTimes(3);
  });

  // `_redirects` also applies to static files, so the opted out ones are rewritten to themselves
  const optOutRules = {
    "/blog/**": { redirect: { to: "https://example.com/**", status: 302 } },
    "/blog/feed.xml": { redirect: false },
    "/blog/keep/**": { redirect: false },
    "/other": { redirect: false },
  } as Partial<FastNodeOptions>["routeRules"];

  it("keeps `redirect: false` paths out of broader redirects", async () => {
    const { dir, fastnode } = await createFastNode({ routeRules: optOutRules });
    await writeCFPagesRedirects(fastnode);
    expect(await readFile(join(dir, "_redirects"), "utf8")).toBe(
      "/blog/keep\t/blog/keep\t200\n/blog/keep/*\t/blog/keep/:splat\t200\n/blog/feed.xml\t/blog/feed.xml\t200\n/blog/*\thttps://example.com/:splat\t302\n"
    );
  });

  it("writes the same opt-out rewrites, with the baseURL, in static builds", async () => {
    const { dir, fastnode } = await createFastNode({
      static: true,
      baseURL: "/base/",
      routeRules: optOutRules,
    });
    await writeCFPagesRedirects(fastnode);
    expect(await readFile(join(dir, "_redirects"), "utf8")).toBe(
      "/base/blog/keep\t/base/blog/keep\t200\n/base/blog/keep/*\t/base/blog/keep/:splat\t200\n/base/blog/feed.xml\t/base/blog/feed.xml\t200\n/base/blog/*\thttps://example.com/:splat\t302\n"
    );
  });

  it("skips opt-outs that `_redirects` cannot rewrite or that no written redirect covers", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: {
        "/blog/**": { redirect: { to: "/new/**", status: 302 } },
        // A single-segment `*` would match any depth as a splat
        "/blog/one/*": { redirect: false },
        "/blog/:id(\\d+)": { redirect: false },
        "GET /blog/get": { redirect: false },
        // Method-scoped redirects are not written to `_redirects`
        "GET /api/**": { redirect: { to: "/v2/**", status: 302 } },
        "/api/keep": { redirect: false },
      },
    });
    await writeCFPagesRedirects(fastnode);
    expect(await readFile(join(dir, "_redirects"), "utf8")).toBe("/blog/*\t/new/:splat\t302\n");
    expect(fastnode.logger.warn).toHaveBeenCalledTimes(1);
    expect(fastnode.logger.warn).toHaveBeenCalledWith(expect.stringMatching(/`GET \/api\/\*\*`/));
  });
});

describe("cloudflare workers _headers and _redirects", () => {
  it("writes `_headers` to the assets root and moves user files from the baseURL dir", async () => {
    const { dir, fastnode } = await createFastNode({
      baseURL: "/base/",
      routeRules: { "/hdr/**": { headers: { "x-hdr": "1" } } },
    });
    // Resolved output paths end with a slash
    fastnode.options.output.publicDir = join(dir, "public/base") + "/";
    await mkdir(fastnode.options.output.publicDir);
    await writeFile(join(fastnode.options.output.publicDir, "_headers"), "/user\n  x-user: 1");
    await writeFile(join(fastnode.options.output.publicDir, "_redirects"), "/user /other 302");
    await writeCFHeaders(fastnode, "assets");
    await moveCFRedirects(fastnode);
    expect(await readFile(join(dir, "public/_headers"), "utf8")).toBe(
      "/user\n  x-user: 1\n/base/hdr/*\n  x-hdr: 1"
    );
    expect(await readFile(join(dir, "public/_redirects"), "utf8")).toBe("/user /other 302");
    expect(existsSync(join(dir, "public/base/_headers"))).toBe(false);
    expect(existsSync(join(dir, "public/base/_redirects"))).toBe(false);
  });

  it("keeps a user `_headers` with a fallback as is", async () => {
    const { dir, fastnode } = await createFastNode({
      baseURL: "/base/",
      routeRules: { "/hdr/**": { headers: { "x-hdr": "1" } } },
    });
    fastnode.options.output.publicDir = join(dir, "public/base") + "/";
    await mkdir(fastnode.options.output.publicDir);
    await writeFile(join(fastnode.options.output.publicDir, "_headers"), "/* \n  x-all: 1");
    await writeCFHeaders(fastnode, "assets");
    expect(await readFile(join(dir, "public/_headers"), "utf8")).toBe("/* \n  x-all: 1");
    expect(existsSync(join(dir, "public/base/_headers"))).toBe(false);
  });

  it("writes to the public dir without a baseURL", async () => {
    const { dir, fastnode } = await createFastNode({
      routeRules: { "/hdr/**": { headers: { "x-hdr": "1" } } },
    });
    await writeFile(join(dir, "public/_redirects"), "/user /other 302");
    await writeCFHeaders(fastnode, "assets");
    await moveCFRedirects(fastnode);
    expect(await readFile(join(dir, "public/_headers"), "utf8")).toBe("/hdr/*\n  x-hdr: 1");
    expect(await readFile(join(dir, "public/_redirects"), "utf8")).toBe("/user /other 302");
  });
});

describe("isSplatExpressible", () => {
  it.each([
    ["/a/b", true, true],
    ["/a/:id", true, true],
    ["/a/:id_2", true, true],
    ["/a/**", true, true],
    ["/a/**:path", true, true],
    ["/a/*", true, true],
    ["/files/*.png", false, true],
    ["/a/*/b", false, true],
    ["/a/:id/*.png", false, true],
    ["/a/:_id", false, false],
    ["/a/:2nd", false, false],
    ["/a/:id(\\d+)", false, false],
    ["/a/:id?", false, false],
    ["/a/:x+", false, false],
    ["/a/:x*", false, false],
    ["/a/{b}?", false, false],
    ["/a/**/b", false, false],
  ])("%s -> _redirects: %s, _headers: %s", (route, redirects, headers) => {
    expect(isSplatExpressible(route, { file: "_redirects" })).toBe(redirects);
    expect(isSplatExpressible(route, { file: "_headers" })).toBe(headers);
  });
});

describe("edgeone config.json", () => {
  type Route = {
    src?: string;
    status?: number;
    headers?: Record<string, string>;
    methods?: string[];
    continue?: boolean;
  };

  async function buildRoutes(options: Partial<FastNodeOptions>): Promise<Route[]> {
    const { dir, fastnode } = await createFastNode(options);
    await writeEdgeOneConfig(fastnode);
    return JSON.parse(await readFile(join(dir, "server/config.json"), "utf8")).routes;
  }

  // EdgeOne stops at the first matching route that does not `continue`
  const firstMatch = (routes: Route[], path: string) =>
    routes.find((r) => r.src && !r.continue && new RegExp(r.src).test(path));
  const headersFor = (routes: Route[], path: string) =>
    routes
      .filter((r) => r.src && r.headers && new RegExp(r.src).test(path))
      .reduce((headers, r) => ({ ...headers, ...r.headers }), {});

  it("matches route rules like the runtime does", async () => {
    const routes = await buildRoutes({
      baseURL: "/base/",
      routeRules: {
        "/file.json": { headers: { "x-file": "1" } },
        "/docs/**": { headers: { "x-docs": "1" } },
        "/single/*": { headers: { "x-single": "1" } },
      },
    });
    expect(headersFor(routes, "/base/file.json")).toEqual({ "x-file": "1" });
    expect(headersFor(routes, "/base/fileXjson")).toEqual({});
    expect(headersFor(routes, "/base/docs")).toEqual({ "x-docs": "1" });
    expect(headersFor(routes, "/base/docs/a/b")).toEqual({ "x-docs": "1" });
    expect(headersFor(routes, "/base/single/a/b")).toEqual({ "x-single": "1" });
  });

  it("skips rules without headers", async () => {
    const routes = await buildRoutes({
      routeRules: {
        "/**": { cors: {}, headers: {} },
        "/hdr/**": { headers: { "x-hdr": "1" } },
      },
    });
    expect(routes.filter((r) => r.headers && Object.keys(r.headers).length === 0)).toEqual([]);
    expect(headersFor(routes, "/hdr/a")).toEqual({ "x-hdr": "1" });
  });

  it("adds the CORS headers of public asset dirs", async () => {
    const routes = await buildRoutes({
      baseURL: "/base/",
      routeRules: { "/**": { cors: {} } },
      publicAssets: [{ dir: "public", baseURL: "/build" }],
    });
    expect(headersFor(routes, "/base/build/a.js")).toEqual({
      "access-control-allow-origin": "*",
      "access-control-expose-headers": "*",
    });
    expect(headersFor(routes, "/base/buildings")).toEqual({});
  });

  it("matches the most specific redirect first", async () => {
    const routes = await buildRoutes({
      routeRules: {
        "/r/**": { redirect: { to: "/all/**", status: 302 } },
        "/r/special": { redirect: { to: "/special", status: 301 } },
        "/ext/**": { redirect: { to: "https://fastnode.khulnasoft.com/**", status: 302 } },
      },
    });
    expect(firstMatch(routes, "/r/special")?.headers?.Location).toBe("/special");
    const catchAll = firstMatch(routes, "/r/a/b")!;
    expect("/r/a/b".replace(new RegExp(catchAll.src!), catchAll.headers!.Location)).toBe(
      "/all/a/b"
    );
    const external = firstMatch(routes, "/ext/a")!;
    expect("/ext/a".replace(new RegExp(external.src!), external.headers!.Location)).toBe(
      "https://fastnode.khulnasoft.com/a"
    );
  });

  it("uses redirect targets as written with a baseURL", async () => {
    const routes = await buildRoutes({
      baseURL: "/base/",
      routeRules: {
        "/r/**": { redirect: { to: "/all/**", status: 302 } },
        "/r/special": { redirect: { to: "/special", status: 301 } },
        "/ext/**": { redirect: { to: "https://fastnode.khulnasoft.com/**", status: 302 } },
        "/cdn/**": { redirect: { to: "//cdn.fastnode.khulnasoft.com/**", status: 302 } },
      },
    });
    const resolve = (path: string) => {
      const route = firstMatch(routes, path)!;
      return path.replace(new RegExp(route.src!), route.headers!.Location);
    };
    expect(firstMatch(routes, "/base/r/special")?.headers?.Location).toBe("/special");
    expect(resolve("/base/r/a/b")).toBe("/all/a/b");
    expect(resolve("/base/ext/a")).toBe("https://fastnode.khulnasoft.com/a");
    expect(resolve("/base/cdn/a")).toBe("//cdn.fastnode.khulnasoft.com/a");
  });

  it("scopes method-scoped rules to their methods", async () => {
    const routes = await buildRoutes({
      routeRules: {
        "GET /old/**": { redirect: { to: "/new/**", status: 302 } },
        "POST /form": { redirect: { to: "/thanks", status: 303 } },
        "/old/**": { redirect: { to: "/all", status: 302 } },
        "GET /hdr/**": { headers: { "x-get": "1" } },
        "/hdr/**": { headers: { "x-hdr": "1" } },
      },
    });
    const matches = (path: string) =>
      routes.filter((r) => r.src && !r.continue && new RegExp(r.src).test(path));
    expect(matches("/old/a").map((r) => [r.methods, r.headers?.Location])).toEqual([
      [["GET", "HEAD"], "/new/$1"],
      [undefined, "/all"],
      [undefined, undefined],
    ]);
    expect(matches("/form")[0]).toMatchObject({ methods: ["POST"], status: 303 });
    expect(
      routes.filter((r) => r.headers && r.continue && new RegExp(r.src!).test("/hdr/a"))
    ).toEqual([
      expect.objectContaining({ headers: { "x-hdr": "1" } }),
      expect.objectContaining({ headers: { "x-get": "1" }, methods: ["GET", "HEAD"] }),
    ]);
  });
});

describe("sortRoutes", () => {
  it("ranks method-scoped keys by their path", () => {
    expect(sortRoutes(["/a/**", "GET /a/**", "POST /a/b", "/**"])).toEqual([
      "POST /a/b",
      "GET /a/**",
      "/a/**",
      "/**",
    ]);
  });

  it("ranks HEAD before GET for the same path", () => {
    expect(sortRoutes(["HEAD /a", "/a", "GET /a"])).toEqual(["HEAD /a", "GET /a", "/a"]);
  });
});
