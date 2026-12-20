import { existsSync, promises as fsp } from "node:fs";
import { glob } from "tinyglobby";
import { isDirectory, prettyPath } from "../utils/fs.ts";
import type { FastNode, FastNodeOptions } from "@khulnasoft/fastnode/types";
import { join, relative, resolve } from "pathe";
import { withoutTrailingSlash } from "ufo";
import { compressPublicAssets } from "../utils/compress.ts";
import { addClientAssetsRouteRule } from "../config/resolvers/assets.ts";

const NEGATION_RE = /^(!?)(.*)$/;
const PARENT_DIR_GLOB_RE = /!?\.\.\//;

export async function scanUnprefixedPublicAssets(fastnode: FastNode) {
  const scannedPaths: string[] = [];
  for (const asset of fastnode.options.publicAssets) {
    if (asset.baseURL && asset.baseURL !== "/" && !asset.fallthrough) {
      // we can statically detect these without scanning
      continue;
    }
    const publicAssets = await globPublicAssets(fastnode, asset);
    scannedPaths.push(...publicAssets.map((file) => join(asset.baseURL || "/", file)));
  }
  return scannedPaths;
}

export async function copyPublicAssets(fastnode: FastNode) {
  if (fastnode.options.noPublicDir) {
    return;
  }
  for (const asset of fastnode.options.publicAssets) {
    const dstDir = join(fastnode.options.output.publicDir, asset.baseURL!);
    const publicAssets = await globPublicAssets(fastnode, asset);
    await Promise.all(
      publicAssets.map(async (file) => {
        const src = join(asset.dir, file);
        const dst = join(dstDir, file);
        if (!existsSync(dst)) {
          await fsp.cp(src, dst);
        }
      })
    );
  }
  if (fastnode.options.compressPublicAssets) {
    await compressPublicAssets(fastnode);
  }
  fastnode.logger.success("Generated public " + prettyPath(fastnode.options.output.publicDir));
}

/**
 * Serves a dir of hashed client assets (in the public output) as immutable, without fallthrough:
 * a missing (e.g. stale) asset gets a `no-store` 404 instead of reaching routes or the renderer.
 * A route rule setting its own `cache-control` (or `headers: false`) is kept.
 */
export function addClientAssetsDir(fastnode: FastNode, base: string | undefined) {
  const baseURL = normalizeBase(base);
  const dir = join(fastnode.options.output.publicDir, baseURL);
  if (baseURL === "/" || !existsSync(dir)) {
    return;
  }
  (fastnode._clientAssetsDirs ??= new Set()).add(baseURL);
  const immutable = addClientAssetsRouteRule(fastnode.options.routeRules, baseURL);
  if (!fastnode.options.publicAssets.some((asset) => normalizeBase(asset.baseURL) === baseURL)) {
    fastnode.options.publicAssets.push({
      dir,
      baseURL,
      fallthrough: false,
      maxAge: immutable ? 31536000 : 0,
    });
  }
}

/** Files of a public asset directory (relative paths), without the ignored ones. */
export async function globPublicAssets(
  fastnode: FastNode,
  asset: FastNodeOptions["publicAssets"][number]
): Promise<string[]> {
  if (!(await isDirectory(asset.dir))) {
    return [];
  }
  return glob(getIncludePatterns(fastnode, asset.dir, asset.ignore), {
    cwd: asset.dir,
    absolute: false,
    dot: true,
  });
}

function getIncludePatterns(
  fastnode: FastNode,
  assetDir: string,
  ignorePatterns: string[] | false = fastnode.options.ignore
) {
  return [
    "**",
    ...(ignorePatterns || []).map((p) => {
      const [_, negation, pattern] = p.match(NEGATION_RE) || [];
      return (
        // Convert ignore to include patterns
        (negation ? "" : "!") +
        // Make non-glob patterns relative to publicAssetDir
        (pattern.startsWith("*")
          ? pattern
          : relative(assetDir, resolve(fastnode.options.rootDir, pattern)))
      );
    }),
  ].filter((p) => !PARENT_DIR_GLOB_RE.test(p));
}

function normalizeBase(base: string = "/"): string {
  return withoutTrailingSlash(join("/", base));
}
