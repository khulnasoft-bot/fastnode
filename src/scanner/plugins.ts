import type { FastNode } from "@khulnasoft/fastnode/types";
import { scanFiles } from "./_shared.ts";

const pluginScans = new WeakMap<FastNode, { scanned: Set<string>; added: Set<string> }>();

export async function scanPlugins(fastnode: FastNode) {
  const files = await scanFiles(fastnode, "plugins");
  return files.map((f) => f.fullPath);
}

export async function syncScannedPlugins(fastnode: FastNode) {
  const scanned = new Set(await scanPlugins(fastnode));
  let state = pluginScans.get(fastnode);
  if (!state) {
    state = { scanned: new Set(), added: new Set() };
    pluginScans.set(fastnode, state);
  }
  for (const plugin of state.added) {
    if (!scanned.has(plugin)) {
      state.added.delete(plugin);
      const index = fastnode.options.plugins.lastIndexOf(plugin);
      if (index !== -1) {
        fastnode.options.plugins.splice(index, 1);
      }
    }
  }
  const ordered = [...scanned];
  for (const [i, plugin] of ordered.entries()) {
    if (state.scanned.has(plugin) || fastnode.options.plugins.includes(plugin)) {
      continue;
    }
    const isAdded = (p: string) => state.added.has(p) && fastnode.options.plugins.includes(p);
    const next = ordered.slice(i + 1).find(isAdded);
    const prev = ordered.slice(0, i).reverse().find(isAdded);
    const index = next
      ? fastnode.options.plugins.indexOf(next)
      : prev
        ? fastnode.options.plugins.lastIndexOf(prev) + 1
        : fastnode.options.plugins.length;
    fastnode.options.plugins.splice(index, 0, plugin);
    state.added.add(plugin);
  }
  state.scanned = scanned;
}
