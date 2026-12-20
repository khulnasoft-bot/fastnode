import { existsSync, promises as fsp } from "node:fs";
import type { FastNode, PublicAssetDir } from "@khulnasoft/fastnode/types";
import { dirname, join } from "pathe";
import { joinURL, withoutTrailingSlash } from "ufo";
import { escapeRegExp } from "../../utils/regex.ts";
import { getPublicAssetCorsHeaders } from "../_utils/cors.ts";
import {
  findShadowedRoute,
  hasHeaders,
  routeToSplat,
  skipUnsupportedRoute,
  sortRoutes,
} from "../_utils/routes.ts";

export async function writeRedirects(fastnode: FastNode) {
  let contents = "";

  // Most specific first, as the first matching rule wins
  const routes = sortRoutes(Object.keys(fastnode.options.routeRules));
  const redirects = routes.filter((key) => fastnode.options.routeRules[key].redirect);
  const optOuts = routes.filter((key) => fastnode.options.routeRules[key].redirect === false);
  for (const key of routes) {
    const redirect = fastnode.options.routeRules[key].redirect;
    if (
      !redirect ||
      skipUnsupportedRoute(fastnode, { route: key, file: "_redirects", routes: redirects })
    ) {
      continue;
    }
    let code = redirect.status;
    // TODO: Remove map when netlify support 307/308
    // Netlify _redirects currently only supports 301, 302, 404, 200.
    // Tracking: https://docs.netlify.com/manage/routing/redirects/redirect-options/
    if (code === 307) {
      code = 302;
    }
    if (code === 308) {
      code = 301;
    }
    const from = joinURL(fastnode.options.baseURL, routeToSplat(key));
    const to = redirect.to.replaceAll("**", ":splat");
    const force = shouldForceRedirect(fastnode, { route: key, from, to, optOuts });
    contents += `${from}\t${to}\t${code}${force ? "!" : ""}\n`;
  }

  if (fastnode.options.static && existsSync(join(fastnode.options.output.publicDir, "404.html"))) {
    contents += `${joinURL(fastnode.options.baseURL, "/*")} ${joinURL(fastnode.options.baseURL, "/404.html")} 404`;
  }

  await writePublishFile(fastnode, "_redirects", contents);
}

export async function writeHeaders(fastnode: FastNode) {
  let contents = "";

  for (const path of sortRoutes(Object.keys(fastnode.options.routeRules))) {
    const routeRules = fastnode.options.routeRules[path];
    if (
      !hasHeaders(routeRules) ||
      skipUnsupportedRoute(fastnode, { route: path, file: "_headers" })
    ) {
      continue;
    }
    const headers = [
      joinURL(fastnode.options.baseURL, routeToSplat(path)),
      ...Object.entries({ ...routeRules.headers }).map(
        ([header, value]) => `  ${header}: ${value}`
      ),
    ].join("\n");

    contents += headers + "\n";
  }

  const userHeadersPath = join(fastnode.options.output.publicDir, "_headers");
  const headersFile = existsSync(userHeadersPath)
    ? await fsp.readFile(userHeadersPath, "utf8")
    : undefined;
  for (const { base, headers } of getPublicAssetCorsHeaders(fastnode, { headersFile })) {
    contents +=
      [
        joinURL(fastnode.options.baseURL, base, "*"),
        ...Object.entries(headers).map(([header, value]) => `  ${header}: ${value}`),
      ].join("\n") + "\n";
  }

  await writePublishFile(fastnode, "_headers", contents);
}

export async function writeConfig(fastnode: FastNode, configPath: string) {
  const netlify = fastnode.options.netlify;
  if (Object.keys(netlify?.config || {}).length === 0) {
    await fsp.rm(configPath, { force: true });
    return;
  }
  await fsp.mkdir(dirname(configPath), { recursive: true });
  await fsp.writeFile(configPath, JSON.stringify(netlify!.config), "utf8");
}

// `/.netlify/*` is reserved for Netlify's own functions and services.
// TODO: should this be also be prefixed with baseURL?
const netlifyPaths = ["/.netlify/*"];

export function getStaticPaths(publicAssets: PublicAssetDir[], baseURL: string): string[] {
  return [
    ...netlifyPaths,
    ...publicAssets
      .filter((a) => a.fallthrough !== true && a.baseURL && a.baseURL !== "/")
      .map((a) => joinURL(baseURL, a.baseURL!, "*")),
  ];
}

// This is written to the (edge) functions directory. It just re-exports the compiled handler,
// along with its config. We do this instead of compiling the entrypoint directly because
// the Netlify platform actually statically analyzes the function file to read the config;
// if we compiled the entrypoint directly, it would be chunked and wouldn't be analyzable.
//
// Public asset dirs are intentionally not excluded from the server function: with
// `preferStatic`, existing assets are still served by the CDN, while missing ones
// reach the function, which answers them with a `no-store` 404. Excluding them would
// make Netlify answer with its own 404 page, served with the `_headers` rules of the
// asset dir (https://github.com/khulnasoft-bot/fastnode/issues/5035).
export function generateNetlifyFunction(fastnode: FastNode) {
  return /* js */ `
export { default } from "./main.mjs";
export const config = {
  name: "server handler",
  generator: "${getGeneratorString(fastnode)}",
  path: "/*",
  nodeBundler: "none",
  includedFiles: ["**"],
  excludedPath: ${JSON.stringify(netlifyPaths)},
  preferStatic: true,
};
    `.trim();
}

export function generateNetlifyEdgeFunction(fastnode: FastNode) {
  return /* js */ `
export { default } from "./main.mjs";
export const config = {
  name: "edge server handler",
  generator: "${getGeneratorString(fastnode)}",
  path: "/*",
  excludedPath: ${JSON.stringify(getStaticPaths(fastnode.options.publicAssets, fastnode.options.baseURL))},
};
    `.trim();
}

export function getGeneratorString(fastnode: FastNode) {
  return `${fastnode.options.framework.name}@${fastnode.options.framework.version}`;
}

/**
 * Write `_redirects` or `_headers` to the root of the publish directory, where
 * Netlify reads them, merged after the user's own file from `public/`.
 *
 * Public assets are output to `dist/{{ baseURL }}`, so with a baseURL the
 * user's file is read from there and moved to the root. The root copy itself
 * is never read: it is the output of a previous build.
 */
async function writePublishFile(
  fastnode: FastNode,
  name: "_redirects" | "_headers",
  contents: string
) {
  const sourcePath = join(fastnode.options.output.publicDir, name);
  const targetPath = join(getPublishDir(fastnode), name);

  if (existsSync(sourcePath)) {
    const current = await fsp.readFile(sourcePath, "utf8");
    if (sourcePath !== targetPath) {
      await fsp.rm(sourcePath);
    }
    const fallbackRE = new RegExp(
      `^(?:/|${escapeRegExp(joinURL(fastnode.options.baseURL, "/"))})\\* `,
      "m"
    );
    if (fallbackRE.test(current)) {
      fastnode.logger.info(
        `Not adding FastNode fallback to \`${name}\` (as an existing fallback was found).`
      );
      contents = current;
    } else {
      fastnode.logger.info(
        `Adding FastNode fallback to \`${name}\` to handle all unmatched routes.`
      );
      contents = current + "\n" + contents;
    }
  }

  await fsp.writeFile(targetPath, contents);
}

/**
 * Whether to force (`!`) a `_redirects` rule, so that Netlify also redirects
 * where a file exists (prerendered routes, public assets), like the runtime
 * that applies route rules first. Not forced:
 * - when a more specific rule opts out with `redirect: false`, as a file there
 *   would be redirected too: Netlify cannot exclude a path from a splat rule.
 * - when the target is the same path with or without a trailing slash, which
 *   Netlify matches as the same path, as it would redirect in a loop.
 */
function shouldForceRedirect(
  fastnode: FastNode,
  opts: { route: string; from: string; to: string; optOuts: string[] }
): boolean {
  if (withoutTrailingSlash(opts.from) === withoutTrailingSlash(opts.to)) {
    return false;
  }
  const optOut = findShadowedRoute(opts.route, opts.optOuts);
  if (optOut) {
    fastnode.logger.warn(
      `Not forcing route rule \`${opts.route}\` in \`_redirects\`, as the route rule \`${optOut}\` opts out of it. Netlify serves files matching it instead of redirecting.`
    );
    return false;
  }
  return true;
}

// Public assets are output to `dist/{{ baseURL }}`, unless `publicDir` is customized
function getPublishDir(fastnode: FastNode) {
  const publicDir = withoutTrailingSlash(fastnode.options.output.publicDir);
  const base = withoutTrailingSlash(fastnode.options.baseURL);
  return base && publicDir.endsWith(base) ? publicDir.slice(0, -base.length) : publicDir;
}
