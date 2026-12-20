import { existsSync, readFileSync } from "node:fs";
import { consola } from "consola";
import type { FastNodeOptions } from "@khulnasoft/fastnode/types";
import { resolve } from "pathe";
import { isBun } from "std-env";
import { assertBunRuntime } from "../../build/bun/_runtime.ts";
import { resolveRolldown } from "../../build/rolldown/_import.ts";
import { ensureDep, isDepInstalled, missingDepError } from "../../utils/dep.ts";
import { getEngineEnv } from "../env.ts";

const VALID_BUILDERS = ["rolldown", "rollup", "rspack", "vite", "bun"] as const;

export async function resolveBuilder(options: FastNodeOptions) {
  // FASTNODE_BUILDER environment variable
  options.builder ??= getEngineEnv().FASTNODE_BUILDER as any;

  // `FASTNODE_BUILDER=false` (also when forwarded from a config)
  if ((options.builder as unknown) === "false") {
    options.builder = false;
  }

  // Run without a builder
  if (options.builder === false) {
    return;
  }

  // Builder is explicitly set
  if (options.builder) {
    // Validate builder name
    if (!VALID_BUILDERS.includes(options.builder)) {
      throw new Error(
        `Invalid fastnode builder "${options.builder}". Valid builders are: ${VALID_BUILDERS.join(", ")}.`
      );
    }
    // `Bun.build` is provided by the runtime
    if (options.builder === "bun") {
      assertBunRuntime();
      return;
    }
    // Check if the builder package is installed (`rolldown` and `vite` are resolved when used)
    const pkg = options.builder === "rspack" ? ("@rspack/core" as const) : options.builder;
    if (pkg === "rolldown" || pkg === "vite") {
      return;
    }
    const depOpts = {
      id: pkg,
      dir: options.rootDir,
      deps: options.deps,
    };
    if (!(await ensureDep(depOpts))) {
      throw missingDepError(depOpts);
    }
    return;
  }

  // Auto-detect: check for vite.config with fastnode() plugin
  if (
    isDepInstalled("vite", { dir: options.rootDir, deps: options.deps }) &&
    hasFastNodeViteConfig(options)
  ) {
    if (!options.dev) {
      options.builder = "vite";
      return;
    }
    if (!_viteHintShown) {
      _viteHintShown = true;
      consola.warn(
        "Detected a `vite.config` with the `fastnode()` plugin, but the FastNode dev server does not run Vite, so Vite plugins and features are not available. Use `vite dev` for the full Vite experience."
      );
    }
  }

  // With the Bun runtime (`bun --bun`) and neither `rolldown` nor `vite` in the project, bundle with
  // `Bun.build` instead of installing rolldown (build) or running without a builder (dev)
  if (
    isBun &&
    !resolveRolldown(options.rootDir, { paths: options.deps?.paths }) &&
    !isDepInstalled("vite", { dir: options.rootDir, deps: options.deps })
  ) {
    if (!_bunHintShown) {
      _bunHintShown = true;
      consola.info(
        "Using the experimental `bun` builder (Bun runtime, `rolldown` is not installed in your project). Install `rolldown` or set the `builder` option to use another builder."
      );
    }
    options.builder = "bun";
    return;
  }

  // Default to rolldown when installed in the project, and otherwise install it on build, unless
  // the dev server can run without a builder (no bundler config that `builder: false` would ignore)
  if (
    !options.dev ||
    resolveRolldown(options.rootDir, { paths: options.deps?.paths }) ||
    hasConfig(options.rollupConfig) ||
    hasConfig(options.rolldownConfig)
  ) {
    options.builder = "rolldown";
    return;
  }

  // Development without rolldown: run the server sources without a builder
  if (!_hintShown) {
    _hintShown = true;
    consola.info(
      "`rolldown` is not installed in your project. Running the dev server without a builder (experimental `builder: false`), so bundler plugins added by modules (`build:config` hook) do not apply. Install `rolldown` to bundle the server in development."
    );
  }
  options.builder = false;
}

let _hintShown = false;
let _viteHintShown = false;
let _bunHintShown = false;

function hasConfig(config: object | undefined): boolean {
  return !!config && Object.keys(config).length > 0;
}

function hasFastNodeViteConfig(options: FastNodeOptions): boolean {
  const configExts = [".ts", ".mts", ".cts", ".js", ".mjs", ".cjs"];
  for (const ext of configExts) {
    const configPath = resolve(options.rootDir, `vite.config${ext}`);
    if (existsSync(configPath)) {
      try {
        const content = readFileSync(configPath, "utf8");
        if (content.includes("fastnode(")) {
          return true;
        }
      } catch {}
    }
  }
  return false;
}
