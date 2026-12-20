import "#fastnode/virtual/polyfills";
import { HTTPError } from "h3";
import { useFastNodeApp, useFastNodeHooks } from "@khulnasoft/fastnode/app";

const fastNodeApp = useFastNodeApp();
const fastNodeHooks = useFastNodeHooks();

export default {
  fetch: fastNodeApp.fetch,
  close: () => fastNodeHooks.callHook("close"),
};

fastNodeHooks.hook("error", (error, context) => {
  if (
    !(error as HTTPError).unhandled &&
    (error as HTTPError).status >= 500 &&
    context.event?.req?.headers instanceof Headers &&
    context.event.req.headers.get("x-fastnode-prerender")
  ) {
    console.error(
      `[prerender error]`,
      `[${context.event.req.method}]`,
      `[${context.event.req.url}]`,
      error
    );
  }
});
