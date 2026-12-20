import "#fastnode/virtual/polyfills";

import { useFastNodeApp, useFastNodeHooks } from "@khulnasoft/fastnode/app";
import { resolveWebsocketHooks } from "#fastnode/runtime/app";
import { startScheduleRunner } from "#fastnode/runtime/task";
import {
  builtinWorkerExports,
  serverEntryExports as userExports,
} from "#fastnode/virtual/server-entry";

const fastNodeApp = useFastNodeApp();

export const fetch = fastNodeApp.fetch;

export const websocket = import.meta._websocket ? { resolve: resolveWebsocketHooks } : undefined;

// Reloads re-evaluate this entry without closing the previous one: stop its Cron jobs first (#5193)
if (import.meta._tasks) {
  globalThis.__fastnode_vite_stop_schedule_runner__?.();
  globalThis.__fastnode_vite_stop_schedule_runner__ = startScheduleRunner({});
}

// Named exports of the server entry and the preset's built-in ones: the Worker exports of the
// miniflare runner (see `resolveExports` in `dev-worker.mjs`). Namespaced so they are not read as
// server options.
export const serverEntryExports = { ...builtinWorkerExports, ...userExports };

// Called by the dev worker when the runner shuts down (see `ipc.onClose` in `dev-worker.mjs`).
export const close = () => useFastNodeHooks().callHook("close");
