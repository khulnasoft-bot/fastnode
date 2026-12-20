import type { FastNode } from "@khulnasoft/fastnode/types";

export type PrerenderMeta = Record<string, { contentType?: string }>;

const prerenderMetas = new WeakMap<FastNode, PrerenderMeta>();

export function getPrerenderMeta(fastnode: FastNode): PrerenderMeta {
  let meta = prerenderMetas.get(fastnode);
  if (!meta) {
    meta = {};
    prerenderMetas.set(fastnode, meta);
  }
  return meta;
}
