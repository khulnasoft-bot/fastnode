// Config
import type { FastNodeConfig } from "@khulnasoft/fastnode/types";
import { createSubRequest, type FetchContext } from "./internal/sub-request.ts";

declare global {
  var __fastnode_builder__:
    | {
        fetch: (req: Request) => Promise<Response>;
      }
    | undefined;
}

export function defineConfig(
  config: Omit<FastNodeConfig, "rootDir">
): Omit<FastNodeConfig, "rootDir"> {
  return config;
}

// Type (only) helpers
export { definePlugin } from "./internal/plugin.ts";
export { defineRouteMeta } from "./internal/meta.ts";
export { defineErrorHandler } from "./internal/error/utils.ts";
export { defineServerEntry } from "./internal/server-entry.ts";

// H3
export {
  defineHandler,
  defineMiddleware,
  defineWebSocketHandler,
  html,
  HTTPError,
  HTTPResponse,
} from "h3";
export type { H3Event, EventHandlerRequest, EventHandlerWithFetch } from "h3";

// srvx
export type { FastResponse } from "srvx";

// Runtime
/**
 * Call a route of the FastNode app in-process.
 *
 * @param context Context of the request, or the current request (`event.req`) or event to inherit
 *   its context, `runtime` (without `runtime.node`), `waitUntil` and `ip` from. Only the context is
 *   inherited when `resource` is a `Request` passed without `init`.
 */
export function serverFetch(
  resource: string | URL | Request,
  init?: RequestInit,
  context?: FetchContext
): Promise<Response> {
  const fastnode =
    globalThis.__fastnode__?.default ||
    globalThis.__fastnode__?.prerender ||
    globalThis.__fastnode_builder__;
  if (!fastnode) {
    return Promise.reject(new Error("FastNode instance is not available."));
  }
  const req = createSubRequest(resource, init, context);
  try {
    return Promise.resolve(fastnode.fetch(req));
  } catch (error) {
    return Promise.reject(error);
  }
}

/**
 * Call a route of the FastNode app in-process for paths starting with `/`, or use global `fetch` otherwise.
 *
 * @param context Context of an in-process request, or the current request (`event.req`) or event to
 *   inherit its context, `runtime` (without `runtime.node`), `waitUntil` and `ip` from.
 */
export function fetch(
  resource: string | URL | Request,
  init?: RequestInit,
  context?: FetchContext
): Promise<Response> {
  if (typeof resource === "string" && resource.charCodeAt(0) === 47) {
    return serverFetch(resource, init, context);
  }
  resource = (resource as any)._request || resource; // unwrap srvx request
  return globalThis.fetch(resource, init);
}
