import "#fastnode/virtual/polyfills";

import { useFastNodeApp, useFastNodeHooks } from "@khulnasoft/fastnode/app";
import { startScheduleRunner } from "#fastnode/runtime/task";
import { trapUnhandledErrors } from "#fastnode/runtime/error/hooks";
import { resolveWebsocketHooks } from "#fastnode/runtime/app";
import { tracingSrvxPlugins } from "#fastnode/virtual/tracing";
import { serverEntryOptions } from "#fastnode/virtual/server-entry";

import type { AppEntry } from "env-runner";

const fastNodeApp = useFastNodeApp();
const fastNodeHooks = useFastNodeHooks();

trapUnhandledErrors();

// Scheduled tasks
if (import.meta._tasks) {
  startScheduleRunner({});
}

export default {
  ...serverEntryOptions,
  fetch: fastNodeApp.fetch,
  plugins: [...tracingSrvxPlugins],
  websocket: import.meta._websocket
    ? ({ resolve: resolveWebsocketHooks } as AppEntry["websocket"])
    : undefined,
  ipc: {
    onClose: () => fastNodeHooks.callHook("close"),
  },
} satisfies AppEntry;
