import type { FastNode, FastNodeBuildPluginOption, RspackConfig } from "@khulnasoft/fastnode/types";
import type {
  Configuration,
  ExternalItem,
  ExternalItemFunctionData,
  RuleSetRule,
} from "@rspack/core";
import type { Plugin } from "rollup";
import { defu } from "defu";
import { unwasmRspack } from "unwasm/plugin/rspack";
import { baseBuildConfig } from "../config.ts";
import { builtins } from "../plugins/builtins.ts";
import { excludeSourcemapSources } from "../plugins/sourcemap.ts";
import { baseBuildPlugins, flatPlugins, withBuildPlugins } from "../plugins.ts";
import { LOADER_PATH, RollupPluginsHost } from "./_plugin.ts";
import { loaderRule } from "./_filters.ts";
import { moduleFilenameTemplate } from "./_sourcemap.ts";
import { rollupOptions } from "./_rollup.ts";
import { ChunkNames } from "./_chunks.ts";

export async function getRspackConfig(
  fastnode: FastNode,
  rspack: typeof import("@rspack/core")
): Promise<RspackConfig> {
  const base = await baseBuildConfig(fastnode);

  const tsc = fastnode.options.typescript.tsConfig?.compilerOptions;

  // Covered by Rspack itself: `devtool` excludes source contents, WASM has a native Rspack plugin,
  // Rspack emits the files referenced with `new URL(..., import.meta.url)` itself and the server
  // main banner is added natively (no `renderChunk` round trip of the entry chunk)
  const plugins = (await baseBuildPlugins(fastnode, base)).filter(
    (plugin) => !/^(fastnode:sourcemap|fastnode:server-main|unwasm)/.test(plugin.name)
  );
  // Presets (and users) configure output options and plugins with `rollupConfig`
  const rollup = rollupOptions(fastnode, rspack);
  const rollupConfigs = [fastnode.options.rolldownConfig, fastnode.options.rollupConfig];
  const rollupConfigPlugins = await flatPlugins(
    rollupConfigs.flatMap((config) => (config?.plugins as FastNodeBuildPluginOption[]) || [])
  );

  // Builtins aliased to polyfills are bundled, and ids aliased to another `node:` id (e.g. `events`
  // or `buffer/`) are externalized with that id
  const externals = new Map(base.env.external.map((id) => [id, id]));
  for (const id of builtins) {
    if (!base.env.alias[id] || base.env.alias[id] === id) {
      externals.set(id, id);
    }
  }
  for (const [id, to] of Object.entries(base.env.alias)) {
    if (to !== id && to.startsWith("node:")) {
      externals.set(id, to);
    }
  }

  const pluginsHost = new RollupPluginsHost(
    fastnode,
    [...rollupConfigPlugins, ...(await withBuildPlugins(fastnode, plugins))] as Plugin[],
    {
      externals,
      runtimeBuiltins: base.env.external.filter((id) => id.startsWith("node:")),
      isExternal: rollup.isExternal,
    }
  );

  const entryFileName = rollup.entryFileName || "index.mjs";
  const chunkNames = new ChunkNames(fastnode, {
    toId: pluginsHost.toId,
    reserved: [entryFileName],
  });
  const chunkFilename = rollup.chunkFileName || chunkNames.filename;
  // Rspack loads chunks with dynamic import specifiers, which worker runtimes do not support,
  // so `inlineDynamicImports: false` of presets does not split them
  const asyncChunks = !(fastnode.options.inlineDynamicImports || rollup.inlineDynamicImports);

  const swcRule: RuleSetRule = {
    test: /\.(?:[cm]?tsx?|jsx)$/,
    loader: "builtin:swc-loader",
    options: {
      detectSyntax: "auto",
      jsc: {
        transform: {
          react: {
            runtime: tsc?.jsx === "react" ? "classic" : "automatic",
            pragma: tsc?.jsxFactory,
            pragmaFrag: tsc?.jsxFragmentFactory,
            importSource: tsc?.jsxImportSource,
            development: fastnode.options.dev,
          },
        },
      },
    },
  };

  const config: Configuration = {
    mode: fastnode.options.dev ? "development" : "production",
    context: fastnode.options.rootDir,
    target: fastnode.options.node ? "node22" : "es2022",
    entry: { index: fastnode.options.entry },
    devtool: fastnode.options.sourcemap
      ? (rollup.sourcemapExcludeSources ?? excludeSourcemapSources(fastnode))
        ? "nosources-source-map"
        : "source-map"
      : false,
    infrastructureLogging: { level: "warn" },
    node: fastnode.options.node ? undefined : false,
    externalsType: "module-import",
    externals: [(data: ExternalItemFunctionData) => pluginsHost.externals(data)],
    resolve: {
      alias: base.aliases,
      extensions: base.extensions,
      byDependency: {
        esm: { conditionNames: [...fastnode.options.exportConditions!, "import"] },
        commonjs: { conditionNames: [...fastnode.options.exportConditions!, "require"] },
      },
    },
    module: {
      parser: {
        // `import.meta.*` replacements are applied by FastNode, others are kept as is (runtime values).
        // A static `import("./mod")` is still parsed, so chunks and lazy handlers keep splitting.
        // Every other `import()` stays native (`import(expr)`, `import(\`./dir/${name}.js\`)`), as with
        // rolldown and rollup. An unknown request would otherwise compile to
        // `__rspack_empty_async_context` and reject every call.
        javascript: {
          importMeta: false,
          url: !!fastnode.options.node,
          worker: false,
          importDynamic: false,
        },
      },
      rules: [
        { test: /\.[cm]?[jt]sx?$/, resolve: { fullySpecified: false } },
        loaderRule({
          test: /\.[cm]?[jt]sx?$/,
          loader: LOADER_PATH,
          host: pluginsHost,
          virtualDir: pluginsHost.virtual.dir,
          hooks: pluginsHost.host.hooks,
        }),
        swcRule,
      ],
    },
    plugins: [
      pluginsHost,
      chunkNames,
      new rspack.BannerPlugin({
        banner: "globalThis.__fastnode_main__ = import.meta.url;",
        raw: true,
        entryOnly: true,
        test: /\.m?js$/,
      }),
      fastnode.options.wasm !== false && unwasmRspack(fastnode.options.wasm || {}),
      Object.keys(base.env.inject).length > 0 &&
        new rspack.ProvidePlugin(base.env.inject as Record<string, string | string[]>),
      // Rspack skips `resolve.alias` for URI schemes (`cloudflare:*` stubs of the prerenderer)
      Object.keys(base.aliases).some((id) => id.startsWith("cloudflare:")) &&
        new rspack.NormalModuleReplacementPlugin(/^cloudflare:/, (data) => {
          if (base.aliases[data.request] && !externals.has(data.request)) {
            data.request = base.aliases[data.request];
          }
        }),
      ...rollup.plugins,
    ],
    optimization: {
      minimize: !!fastnode.options.minify,
      nodeEnv: false,
      splitChunks: asyncChunks && chunkNames.splitChunks(chunkFilename),
    },
    output: {
      path: fastnode.options.output.serverDir,
      module: true,
      filename: entryFileName,
      chunkFilename,
      assetModuleFilename: "_assets/[name]-[hash][ext]",
      publicPath: "auto",
      library: { type: "module" },
      asyncChunks,
      devtoolModuleFilenameTemplate: moduleFilenameTemplate({
        rootDir: fastnode.options.rootDir,
        virtual: pluginsHost.virtual,
      }),
    },
  };

  const userConfig = fastnode.options.rspackConfig as Configuration | undefined;
  const merged = defu(userConfig, config);
  // `defu` only concatenates arrays, FastNode's externals function has to be kept
  if (userConfig?.externals !== undefined && !Array.isArray(userConfig.externals)) {
    merged.externals = [userConfig.externals, ...(config.externals as ExternalItem[])];
  }
  return merged as RspackConfig;
}
