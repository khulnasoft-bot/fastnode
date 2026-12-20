import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join } from "pathe";
import { copyPublicAssets, createFastNode, prepare, prerender } from "@khulnasoft/fastnode/builder";
import type { FastNodeConfig, PrerenderRoute } from "@khulnasoft/fastnode/types";
import { describe, expect, it } from "vitest";

const fixtureDir = fileURLToPath(new URL("./status-fixture", import.meta.url));

describe("prerender failOnError", () => {
  it("fails the build when a route errors", async () => {
    const { error, failedRoutes } = await prerenderRoutes(["/", "/status/404"], {
      failOnError: true,
    });
    expect(error).toMatchObject({ message: "Exiting due to prerender errors." });
    const cause = (error as Error).cause as string;
    expect(cause).toContain("/status/404 (404)");
    expect(cause).toContain("prerender.ignore");
    expect(cause).toContain("prerender.ignoreStatusCodes");
    expect(cause).toContain("prerender.failOnError");
    expect(failedRoutes.map((route) => route.route)).toEqual(["/status/404"]);
    expect(failedRoutes.map((route) => route.error?.status)).toEqual([404]);
  }, 120_000);

  it("does not fail the build for errors with an ignored status code", async () => {
    const { error, fastnode, failedRoutes } = await prerenderRoutes(["/", "/status/404"], {
      failOnError: true,
      ignoreStatusCodes: [404],
    });
    expect(error).toBeUndefined();
    expect(fastnode._prerenderedRoutes!.map((r) => r.route)).toEqual(["/"]);
    // the route is still reported as failed and not written
    expect(failedRoutes.map((r) => [r.route, r.error?.status])).toEqual([["/status/404", 404]]);
  }, 120_000);

  it("still fails the build for errors with other status codes", async () => {
    const { error, logs } = await prerenderRoutes(["/", "/status/404", "/status/500"], {
      failOnError: true,
      ignoreStatusCodes: [404],
    });
    expect(error).toMatchObject({ message: "Exiting due to prerender errors." });
    const cause = (error as Error).cause as string;
    expect(cause).toContain("/status/500 (500)");
    expect(cause).not.toContain("/status/404");
    // only the routes failing the build are listed
    const summary = logs
      .slice(logs.findIndex((l) => l.includes("Errors prerendering:")))
      .join("\n");
    expect(summary).toContain("/status/500");
    expect(summary).not.toContain("/status/404");
  }, 120_000);

  it("fails the build when generating a route throws", async () => {
    const { error, fastnode, failedRoutes } = await prerenderRoutes(
      ["/", "/about"],
      { failOnError: true, ignoreStatusCodes: [500] },
      {
        "prerender:generate"(route) {
          if (route.route === "/about") {
            throw new Error("boom");
          }
        },
      }
    );
    expect(error).toMatchObject({ message: "Exiting due to prerender errors." });
    expect((error as Error).cause).toContain("  - /about\n");
    expect(fastnode._prerenderedRoutes!.map((r) => r.route)).toEqual(["/"]);
    expect(failedRoutes.map((r) => [r.route, r.error?.status, r.error?.message])).toEqual([
      ["/about", undefined, "boom"],
    ]);
  }, 120_000);
});

async function prerenderRoutes(
  routes: string[],
  options: FastNodeConfig["prerender"],
  hooks?: FastNodeConfig["hooks"]
) {
  const outDir = await mkdtemp(join(tmpdir(), "fastnode-prerender-errors-"));

  const fastnode = await createFastNode({
    rootDir: fixtureDir,
    preset: "static",
    output: { dir: outDir },
    prerender: { crawlLinks: false, routes, ...options },
    hooks,
  });

  const logs: string[] = [];
  fastnode.logger.log = ((...args: unknown[]) => {
    logs.push(args.map(String).join(" "));
  }) as typeof fastnode.logger.log;

  let failedRoutes: PrerenderRoute[] = [];
  fastnode.hooks.hook("prerender:done", (result) => {
    failedRoutes = result.failedRoutes;
  });

  let error: unknown;
  try {
    await prepare(fastnode);
    await copyPublicAssets(fastnode);
    await prerender(fastnode);
  } catch (error_) {
    error = error_;
  } finally {
    await fastnode.close();
    await rm(outDir, { recursive: true, force: true });
  }

  return { fastnode, logs, failedRoutes, error };
}
