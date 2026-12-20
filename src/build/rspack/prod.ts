import type { FastNode } from "@khulnasoft/fastnode/types";
import type { Configuration, Stats } from "@rspack/core";
import { formatCompatibilityDate } from "compatx";

import { relative } from "pathe";
import { scanHandlers } from "../../scanner/handlers.ts";
import { generateFSTree } from "../../utils/fs-tree.ts";
import { writeBuildInfo } from "../info.ts";
import { compressPublicAssets } from "../../utils/compress.ts";

export async function buildProduction(
  fastnode: FastNode,
  config: Configuration,
  rspack: typeof import("@rspack/core")
) {
  const buildStartTime = Date.now();
  await beforeServerBuild(fastnode);

  let stats: Stats | undefined;
  if (!fastnode.options.static) {
    const compiler = rspack.rspack(config);
    stats = await new Promise<Stats | undefined>((resolve, reject) =>
      compiler.run((error, stats) => (error ? reject(error) : resolve(stats)))
    ).finally(() => new Promise((resolve) => compiler.close(resolve)));
    if (stats?.hasErrors()) {
      throw new Error(`Rspack build failed:\n${stats.toString("errors-only")}`);
    }
  }

  await afterServerBuild(fastnode, { stats, startTime: buildStartTime });
}

/** Scans handlers before the server build (and compresses public assets). */
export async function beforeServerBuild(fastnode: FastNode) {
  await scanHandlers(fastnode);

  if (fastnode.options.compressPublicAssets) {
    await compressPublicAssets(fastnode);
  }

  if (!fastnode.options.static) {
    fastnode.logger.info(
      `Building server (builder: \`rspack\`, preset: \`${fastnode.options.preset}\`, compatibility date: \`${formatCompatibilityDate(fastnode.options.compatibilityDate)}\`)`
    );
  }
}

/** Writes the build info and logs the output after a (successful) server build. */
export async function afterServerBuild(
  fastnode: FastNode,
  opts: { stats?: Stats; startTime: number }
) {
  const { stats } = opts;
  if (stats?.hasWarnings()) {
    fastnode.logger.warn(stats.toString("errors-warnings"));
  }

  // Split initial chunks (`_libs/*`) come first in the files of the entrypoint. The entry is
  // `index` unless `rspackConfig.entry` replaces it (a single string entry is named `main`).
  const entrypoints = stats?.compilation.entrypoints;
  const entrypoint =
    entrypoints?.get("index") ??
    (entrypoints?.size === 1 ? [...entrypoints.values()][0] : undefined);
  const entryChunk = entrypoint?.getEntrypointChunk();
  const entryFileName = [...(entryChunk?.files || [])].find((file) => /\.m?js$/.test(file));

  // Build info only needs the entry chunk of the output
  const output = entryFileName
    ? { output: [{ type: "chunk", isEntry: true, fileName: entryFileName }] }
    : undefined;
  await writeBuildInfo(fastnode, output as Parameters<typeof writeBuildInfo>[1]);

  if (!fastnode.options.static) {
    if (fastnode.options.logging.buildSuccess) {
      fastnode.logger.success(`Server built in ${Date.now() - opts.startTime}ms`);
    }
    if (fastnode.options.logLevel > 1) {
      process.stdout.write(
        (await generateFSTree(fastnode.options.output.serverDir, {
          compressedSizes: fastnode.options.logging.compressedSizes,
        })) || ""
      );
    }
  }

  await fastnode.hooks.callHook("compiled", fastnode);

  // Show deploy and preview hints
  const rOutput = relative(process.cwd(), fastnode.options.output.dir);
  const rewriteRelativePaths = (input: string) => {
    return input.replace(/([\s:])\.\/(\S*)/g, `$1${rOutput}/$2`);
  };
  const previewCommand =
    fastnode.options.framework.previewCommand || "npx @khulnasoft/fastnode preview";
  fastnode.logger.success(`You can preview this build using \`${previewCommand}\``);
  if (fastnode.options.commands.deploy) {
    const deployCommand =
      fastnode.options.framework.deployCommand || "npx @khulnasoft/fastnode deploy --prebuilt";
    fastnode.logger.success(
      rewriteRelativePaths(`You can deploy this build using \`${deployCommand}\``)
    );
  }
}
