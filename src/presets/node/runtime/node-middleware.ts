import "#fastnode/virtual/polyfills";
import { toNodeHandler } from "srvx/node";
import wsAdapter from "crossws/adapters/node";

import { useFastNodeApp } from "@khulnasoft/fastnode/app";
import { startScheduleRunner } from "#fastnode/runtime/task";
import { resolveWebsocketHooks } from "#fastnode/runtime/app";

const fastNodeApp = useFastNodeApp();

export const middleware = toNodeHandler(fastNodeApp.fetch);

const ws = import.meta._websocket ? wsAdapter({ resolve: resolveWebsocketHooks }) : undefined;

export const handleUpgrade = ws?.handleUpgrade;

// Scheduled tasks
if (import.meta._tasks) {
  startScheduleRunner();
}
