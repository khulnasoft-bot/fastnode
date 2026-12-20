import type { ViteBuilder } from "vite";
import type { FastNodePluginContext } from "./types.ts";

import { basename, resolve } from "pathe";
import { formatCompatibilityDate } from "compatx";
import { colors as C } from "consola/utils";
import { copyPublicAssets, prerender } from "../../builder.ts";
import { addClientAssetsDir } from "../assets.ts";
import { compressPublicAssets } from "../../utils/compress.ts";
import { existsSync } from "node:fs";
import { writeBuildInfo } from "../info.ts";
import { readFile, rm } from "node:fs/promises";
import { isTest, isCI } from "std-env";
import { readBuiltServiceEntry } from "./services.ts";
import { writeAssetsManifest } from "./_assets-build.ts";
import type { RolldownOutput } from "rolldown";

const BuilderNames = {
  fastnode: C.magenta("FastNode"),
  client: C.green("Client"),
  ssr: C.blue("SSR"),
} as Record<string, string>;

export async function buildEnvironments(ctx: FastNodePluginContext, builder: ViteBuilder) {
  const fastnode = ctx.fastnode!;

  // ----------------------------------------------
  // Stage 1: Build all environments before FastNode
  // ----------------------------------------------

  for (const [envName, env] of Object.entries(builder.environments)) {
    // prettier-ignore
    const fmtName = BuilderNames[envName] || (envName.length <= 3 ? envName.toUpperCase() : envName[0].toUpperCase() + envName.slice(1));
    if (env.isBuilt && ctx.services[envName] && !ctx._entryPoints[envName]) {
      const outDir = resolve(env.config.root, env.config.build.outDir);
      const entry = await readBuiltServiceEntry(outDir);
      if (entry) {
        ctx._entryPoints[envName] = entry;
      }
    }
    if (envName === "fastnode" || !env.config.build.rollupOptions.input || env.isBuilt) {
      if (!["fastnode", "ssr", "client"].includes(envName)) {
        fastnode.logger.info(
          env.isBuilt
            ? `Skipping ${fmtName} (already built)`
            : `Skipping ${fmtName} (no input defined)`
        );
      }
      continue;
    }
    if (!isTest && !isCI && fastnode.options.logLevel > 2) console.log();
    fastnode.logger.start(`Building [${fmtName}]`);
    await builder.build(env);
  }

  // Page template: the client HTML built by Vite when the renderer template is the client input
  const template = fastnode.options.renderer?.template;
  const clientInput = builder.environments.client?.config?.build?.rollupOptions?.input;
  let pageHTML: string | undefined;
  if (template && template === clientInput) {
    const outputPath = resolve(fastnode.options.output.publicDir, basename(template));
    if (existsSync(outputPath)) {
      pageHTML = await readFile(outputPath, "utf8");
      await rm(outputPath);
    }
  }
  fastnode._pageTemplate = {
    ...fastnode._pageTemplate,
    html: pageHTML === undefined ? undefined : () => pageHTML,
  };

  // Write the manifest of `?assets` imports (server environments import it)
  if (ctx._assetsImport) {
    await writeAssetsManifest(builder, ctx._assetsImport);
  }

  // ----------------------------------------------
  // Stage 2: Build FastNode
  // ----------------------------------------------

  if (!isTest && !isCI && fastnode.options.logLevel > 2) console.log();
  const buildInfo = [
    ["preset", fastnode.options.preset],
    ["compatibility", formatCompatibilityDate(fastnode.options.compatibilityDate)],
  ].filter((e) => e[1]);
  fastnode.logger.start(
    `Building [${BuilderNames.fastnode}] ${C.dim(`(${buildInfo.map(([k, v]) => `${k}: \`${v}\``).join(", ")})`)}`
  );

  // Copy public assets to the final output directory
  await copyPublicAssets(fastnode);

  // Hashed client assets are immutable, missing ones get a `no-store` 404
  for (const env of Object.values(builder.environments)) {
    if (env.config.consumer === "client") {
      addClientAssetsDir(fastnode, env.config.build.assetsDir);
    }
  }
  ctx.fastnode!.routing.sync();

  // Prerender routes if configured
  await prerender(fastnode);

  // Call vite:compile:before hook
  await fastnode.hooks.callHook("vite:compile:before", fastnode);

  if (fastnode.options.compressPublicAssets) {
    await compressPublicAssets(fastnode);
  }

  // Build the FastNode server bundle
  let output: RolldownOutput | undefined;
  if (fastnode.options.static) {
    // Mark as built to opt out of Vite's fallback that builds every environment
    // when a `buildApp` hook left all of them unbuilt.
    builder.environments.fastnode.isBuilt = true;
  } else {
    output = (await builder.build(builder.environments.fastnode)) as RolldownOutput;
  }

  // Close the FastNode instance
  await fastnode.close();

  // Call compiled hook
  await fastnode.hooks.callHook("compiled", fastnode);

  if (fastnode.options.compressPublicAssets) {
    await compressPublicAssets(fastnode);
  }

  // Write build info
  await writeBuildInfo(fastnode, output);

  // Show deploy and preview commands
  if (!isTest && !isCI && fastnode.options.logLevel > 2) console.log();
  const previewCommand = fastnode.options.framework.previewCommand || "npx vite preview";
  fastnode.logger.success(`You can preview this build using \`${previewCommand}\``);
  if (fastnode.options.commands.deploy) {
    const deployCommand =
      fastnode.options.framework.deployCommand || "npx @khulnasoft/fastnode deploy --prebuilt";
    fastnode.logger.success(`You can deploy this build using \`${deployCommand}\``);
  }
}
