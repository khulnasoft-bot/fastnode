import type { FastNode } from "@khulnasoft/fastnode/types";
import { scanModules } from "./modules.ts";
import { syncScannedPlugins } from "./plugins.ts";
import { syncScannedTasks } from "./tasks.ts";

export async function scanAndSyncOptions(fastnode: FastNode) {
  await syncScannedPlugins(fastnode);
  await syncScannedTasks(fastnode);

  // Scan modules
  const scannedModules = await scanModules(fastnode);
  fastnode.options.modules = fastnode.options.modules || [];
  for (const modPath of scannedModules) {
    if (!fastnode.options.modules.includes(modPath)) {
      fastnode.options.modules.push(modPath);
    }
  }
}
