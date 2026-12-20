import type { FastNodeAsyncContext } from "@khulnasoft/fastnode/types";
import type { ServerRequest } from "srvx";

import { AsyncLocalStorage } from "node:async_hooks";
import { HTTPError } from "h3";
import { getContext, type UseContext } from "unctx";

export const fastNodeAsyncContext: UseContext<FastNodeAsyncContext> = /* @__PURE__ */ (() =>
  getContext<FastNodeAsyncContext>("fastnode-app", {
    asyncContext: import.meta._asyncContext,
    AsyncLocalStorage: import.meta._asyncContext ? AsyncLocalStorage : undefined,
  }))();

/**
 *
 * Access to the current FastNode request.
 *
 * @experimental
 *  - Requires `experimental.asyncContext: true` config to work.
 *  - Works in Node.js and limited runtimes only
 *
 */
export function useRequest(): ServerRequest {
  try {
    return fastNodeAsyncContext.use().request;
  } catch {
    const hint = import.meta._asyncContext
      ? "Note: This is an experimental feature and might be broken on non-Node.js environments."
      : "Enable the experimental flag using `experimental.asyncContext: true`.";
    throw new HTTPError({
      message: `FastNode request context is not available. ${hint}`,
    });
  }
}
