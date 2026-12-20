import type { FastNodeRsbuildContext } from "./_context.ts";
import { ASSETS_ID } from "./_assets.ts";

/** FastNode plugin passing the runtime modules to the services (development). */
export const RUNTIME_MODULES_ID = "#fastnode/virtual/rsbuild-runtime-modules";

/** Runtime modules shared with services (one instance, from the FastNode server). */
export const FASTNODE_RUNTIME_IDS = [
  ASSETS_ID,
  "@khulnasoft/fastnode",
  "@khulnasoft/fastnode/app",
  "@khulnasoft/fastnode/cache",
  "@khulnasoft/fastnode/context",
  "@khulnasoft/fastnode/database",
  "@khulnasoft/fastnode/kv",
  "@khulnasoft/fastnode/runtime-config",
  "@khulnasoft/fastnode/services",
  "@khulnasoft/fastnode/storage",
  "@khulnasoft/fastnode/task",
];

/**
 * In development, the service outputs are imported from disk, with the runtime modules they use
 * passed with a global (`__fastnode_rsbuild_modules__`), set up by this plugin before any request.
 */
export function runtimeModulesTemplate(ctx: FastNodeRsbuildContext): string {
  // Every module when no service import is known yet (e.g. from a persistent build cache)
  const ids = ctx.runtimeIds.size > 0 ? [...ctx.runtimeIds] : FASTNODE_RUNTIME_IDS;
  return /* js */ `
${ids.map((id, i) => `import * as _m${i} from ${JSON.stringify(id)};`).join("\n")}
globalThis.__fastnode_rsbuild_modules__ = { ${ids.map((id, i) => `${JSON.stringify(id)}: _m${i}`).join(", ")} };
export default function rsbuildRuntimeModules() {}
`;
}
