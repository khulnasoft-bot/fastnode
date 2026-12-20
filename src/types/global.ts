import type { FastNodeOptions } from "./config/index.ts";

export interface FastNodeImportMeta {
  dev?: boolean;
  envName?: string;
  preset?: FastNodeOptions["preset"];
  prerender?: boolean;
  fastnode?: boolean;
  server?: boolean;
  client?: boolean;
  baseURL?: string;
  runtimeConfig?: Record<string, any>;
  _asyncContext?: boolean;
  _tasks?: boolean;
  _websocket?: boolean;
}

declare global {
  interface ImportMeta extends FastNodeImportMeta {}
}

// eslint-disable-next-line unicorn/require-module-specifiers
export type {};
