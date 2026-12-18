import "./_runtime_warn.ts";
import type { FastNodeRouteMeta } from "fastnode/types";

export const handlersMeta: {
  route?: string;
  method?: string;
  ws?: boolean;
  meta?: FastNodeRouteMeta;
}[] = [];
