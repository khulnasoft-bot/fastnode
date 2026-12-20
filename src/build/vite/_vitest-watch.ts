import type { EnvironmentModuleNode, ViteDevServer } from "vite";
import type { VitestPluginContext } from "vitest/node";
import type { FastNodePluginContext } from "./types.ts";
import { normalize } from "pathe";
import { debounce } from "perfect-debounce";
import { rescanHandlers, watchScanDirs } from "./_scan-watch.ts";

const RENDERER_TEMPLATE_ID = "#fastnode/virtual/renderer-template";

// Projects can share a Vite server (and so its plugins and module graph)
const _watchedServers = new WeakSet<ViteDevServer>();

/**
 * Reruns tests in watch mode on server changes that Vitest does not track itself (no dev server
 * reload runs in Vitest mode).
 */
export function setupVitestWatch(
  ctx: FastNodePluginContext,
  { vitest, project }: VitestPluginContext
): void {
  const server = project.vite;
  if (!vitest.config.watch || _watchedServers.has(server)) {
    return;
  }
  _watchedServers.add(server);
  const fastnode = ctx.fastnode!;
  const fastNodeEnv = server.environments.fastnode;
  const affectedTests = (modules: Iterable<EnvironmentModuleNode>) =>
    _affectedTests(modules, {
      testFiles: () => fastNodeEnv.moduleGraph.fileToModulesMap.keys(),
      isTestFile: (file) => vitest.getModuleSpecifications(file).length > 0,
      isSetupFile: (file) =>
        vitest.projects.some((p) => p.vite === server && p.config.setupFiles.includes(file)),
    });

  // Edits: Vitest walks importers up to the test files, but stops at virtual modules (no `file`),
  // which are the only importers of routes, middleware and plugins
  vitest.config.watchTriggerPatterns = [
    ...(vitest.config.watchTriggerPatterns || []),
    {
      pattern: /.*/,
      testsToRun: (file) => {
        const modules = fastNodeEnv.moduleGraph.getModulesByFile(file);
        const result = modules && affectedTests(modules);
        if (!result?.throughVirtual || result.tests.size === 0) {
          return;
        }
        for (const dep of result.files) {
          vitest.watcher.invalidates.add(dep);
        }
        return [...result.tests];
      },
    },
  ];

  // Reruns the tests depending on modules (Vitest does not walk importers through virtual ones)
  const rerun = async (modules: Iterable<EnvironmentModuleNode>) => {
    let specs = [...affectedTests(modules).tests].flatMap((file) =>
      vitest.getModuleSpecifications(file)
    );
    // Same filter as Vitest's own watch reruns (`filenamePattern` is internal, set from the `p` prompt)
    const filenamePattern = (vitest as { filenamePattern?: string[] }).filenamePattern;
    if (Array.isArray(filenamePattern) && filenamePattern.length > 0) {
      const selected = await vitest.globTestSpecifications(filenamePattern);
      specs = specs.filter((spec) => selected.some((s) => s.moduleId === spec.moduleId));
    }
    if (specs.length > 0) {
      await vitest.waitForTestRunEnd();
      await vitest.rerunTestSpecifications(specs);
    }
  };

  // Added or removed handlers: rescan, then rerun the tests depending on virtual modules
  const rescan = debounce(async () => {
    await rescanHandlers(fastnode, fastNodeEnv);
    await rerun(
      [...fastNodeEnv.moduleGraph.idToModuleMap.values()].filter((mod) =>
        mod.id?.startsWith("#fastnode/virtual/")
      )
    );
  });
  watchScanDirs(fastnode, server, () => {
    rescan().catch((error) => fastnode.logger.error(error));
  });

  // Renderer template: compiled into a virtual module
  const template = fastnode.options.renderer?.template;
  if (template) {
    const reloadTemplate = debounce(async () => {
      const mod = fastNodeEnv.moduleGraph.getModuleById(RENDERER_TEMPLATE_ID);
      if (mod) {
        fastNodeEnv.moduleGraph.invalidateModule(mod);
        await rerun([mod]);
      }
    });
    server.watcher.add(template);
    server.watcher.on("all", (event, file) => {
      if (event !== "addDir" && event !== "unlinkDir" && normalize(file) === template) {
        reloadTemplate().catch((error) => fastnode.logger.error(error));
      }
    });
  }

  // FastNode config: Vitest only restarts on its own config files (its `restart` reruns everything)
  const configFile = fastnode.options._c12.configFile;
  if (configFile) {
    const restart = debounce(() => vitest.vite.restart());
    server.watcher.add(configFile);
    server.watcher.on("change", (file) => {
      if (normalize(file) === configFile) {
        restart().catch((error) => fastnode.logger.error(error));
      }
    });
  }
}

/**
 * Walks importers (virtual ones included) up to the test files. Reaching a setup file affects
 * every test file of the environment.
 */
function _affectedTests(
  modules: Iterable<EnvironmentModuleNode>,
  opts: {
    testFiles: () => Iterable<string>;
    isTestFile: (file: string) => boolean;
    isSetupFile: (file: string) => boolean;
  }
) {
  const tests = new Set<string>();
  const files = new Set<string>();
  const seen = new Set<EnvironmentModuleNode>();
  const queue = [...modules];
  let throughVirtual = false;
  let throughSetup = false;
  for (const mod of queue) {
    if (seen.has(mod)) {
      continue;
    }
    seen.add(mod);
    if (!mod.file) {
      throughVirtual = true;
    } else if (opts.isTestFile(mod.file)) {
      tests.add(mod.file);
    } else {
      files.add(mod.file);
      throughSetup ||= opts.isSetupFile(mod.file);
    }
    queue.push(...mod.importers);
  }
  if (throughSetup) {
    for (const file of opts.testFiles()) {
      if (opts.isTestFile(file)) {
        tests.add(file);
      }
    }
  }
  return { tests, files, throughVirtual };
}
