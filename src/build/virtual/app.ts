import type { FastNode } from "@khulnasoft/fastnode/types";

export default function app(fastnode: FastNode) {
  return {
    id: "#fastnode/virtual/app",
    template: () => {
      const hasRoutes = fastnode.routing.routes.hasRoutes();
      const hasRouteRules = fastnode.routing.routeRules.hasRoutes();
      const hasRoutedMiddleware = fastnode.routing.routedMiddleware.hasRoutes();
      const hasGlobalMiddleware = fastnode.routing.globalMiddleware.length > 0;
      const hasPlugins = fastnode.options.plugins.length > 0;
      const hasHooks = fastnode.options.features?.runtimeHooks ?? hasPlugins;
      const hasAsyncContext = !!fastnode.options.experimental.asyncContext;
      const routeMethods = new Set(
        fastnode.routing.routes.routes.filter((r) => r.method).map((r) => r.method.toUpperCase())
      );
      // `GET` routes also match `HEAD` (unless opted out), so `405` responses list it too
      if (routeMethods.has("GET")) {
        routeMethods.add("HEAD");
      }
      const allowMethods = [...routeMethods].sort();
      const hasMethodRoutes = allowMethods.length > 0;
      const hasWebSocketRoutes = fastnode.routing.webSocketRoutes.hasRoutes();

      const routingImports = [
        hasRoutes && "findRoute",
        hasWebSocketRoutes && "findWebSocketRoute",
        hasRoutedMiddleware && "findRoutedMiddleware",
        hasGlobalMiddleware && "globalMiddleware",
      ].filter(Boolean);

      const imports: string[] = [];
      const code: string[] = [];

      imports.push(
        `import { H3Core } from "h3";`,
        `import errorHandler from "#fastnode/virtual/error-handler";`
      );

      // --- createFastNodeApp() ---

      code.push(``, `export function createFastNodeApp() {`);

      if (hasHooks) {
        imports.push(`import { HookableCore } from "#fastnode/runtime/hookable";`);
        code.push(`  const hooks = new HookableCore();`);
      }

      code.push(``, `const captureError = (error, errorCtx) => {`);
      if (hasHooks) {
        code.push(
          `    const promise = hooks.callHook("error", error, errorCtx)?.catch?.((hookError) => {`,
          `      console.error("Error while capturing another error", hookError);`,
          `    });`
        );
      }
      code.push(
        `    if (errorCtx?.event) {`,
        `      const errors = errorCtx.event.req.context?.fastnode?.errors;`,
        `      if (errors) {`,
        `        errors.push({ error, context: errorCtx });`,
        `      }`
      );
      if (hasHooks) {
        code.push(
          `      if (promise && typeof errorCtx.event.req.waitUntil === "function") {`,
          `        errorCtx.event.req.waitUntil(promise);`,
          `      }`
        );
      }
      code.push(`    }`, `  };`);

      code.push(``, `  const h3App = createH3App({`, `    onError(error, event) {`);
      if (hasHooks) {
        code.push(`      captureError(error, { event });`);
      }
      code.push(`      return errorHandler(error, event);`, `    },`, `  });`);

      if (hasHooks) {
        code.push(
          ``,
          `  h3App.config.onRequest = (event) => {`,
          `    return hooks.callHook("request", event)?.catch?.((error) => {`,
          `      captureError(error, { event, tags: ["request"] });`,
          `    });`,
          `  };`,
          `  h3App.config.onResponse = (res, event) => {`,
          `    return hooks.callHook("response", res, event)?.catch?.((error) => {`,
          `      captureError(error, { event, tags: ["response"] });`,
          `    });`,
          `  };`
        );
      }

      code.push(
        ``,
        `  let appHandler = (req) => {`,
        `    req.context ||= {};`,
        `    req.context.fastnode = req.context.fastnode || { errors: [] };`,
        `    return h3App.fetch(req);`,
        `  };`
      );

      if (hasAsyncContext) {
        imports.push(`import { fastNodeAsyncContext } from "#fastnode/runtime/context";`);
        code.push(
          ``,
          `  const originalHandler = appHandler;`,
          `  appHandler = (req) => {`,
          `    return fastNodeAsyncContext.callAsync({ request: req }, () => originalHandler(req));`,
          `  };`
        );
      }

      code.push(
        ``,
        `  return {`,
        `    fetch: appHandler,`,
        `    h3: h3App,`,
        `    hooks: ${hasHooks ? "hooks" : "undefined"},`,
        `    captureError,`,
        `  };`,
        `}`
      );

      // --- initFastNodePlugins() ---

      code.push(``, `export function initFastNodePlugins(app) {`);
      if (hasPlugins) {
        imports.push(
          `import { plugins } from "#fastnode/virtual/plugins";`,
          `import { initAsyncPlugins } from "#fastnode/runtime/async-plugins";`
        );
        code.push(
          `  for (let i = 0; i < plugins.length; i++) {`,
          `    let result;`,
          `    try {`,
          `      result = plugins[i](app);`,
          `    } catch (error) {`,
          `      app.captureError?.(error, { tags: ["plugin"] });`,
          `      throw error;`,
          `    }`,
          `    if (typeof result?.then === "function") {`,
          `      return initAsyncPlugins(app, result, plugins.slice(i + 1));`,
          `    }`,
          `  }`,
          // h3 composes `~middleware` into a dispatcher on first dispatch and
          // never re-reads it. A plugin may have dispatched already (warm-up
          // fetch) before a later plugin (e.g. tracing) touched the chain.
          `  app.h3["~dispatch"] = app.h3["~composed"] = undefined;`
        );
      }
      code.push(`  return app;`, `}`);

      // --- createH3App() ---

      if (routingImports.length) {
        imports.push(`import { ${routingImports.join(", ")} } from "#fastnode/virtual/routing";`);
      }

      code.push(``, `function createH3App(config) {`, `  const h3App = new H3Core(config);`);
      // `~findRoute` runs before dispatch on the original pathname, so route
      // rules are resolved there and `event.context.routeRules` is populated for
      // every middleware, including ones plugins unshift onto `~middleware`.
      if (hasRoutes || hasRouteRules || hasWebSocketRoutes) {
        code.push(`  h3App["~findRoute"] = (event) => {`);
        if (hasRouteRules) {
          code.push(
            `    event.context.routeRules = getRouteRules(event.req.method, event.url.pathname).routeRules;`
          );
        }
        if (hasWebSocketRoutes) {
          code.push(
            `    if (event.req.headers.get("upgrade")?.toLowerCase() === "websocket") {`,
            `      const route = findWebSocketRoute("", event.url.pathname);`,
            `      if (route) return route;`,
            `    }`
          );
        }
        code.push(
          hasMethodRoutes
            ? `    return findRoute(event.req.method, event.url.pathname) ?? findMethodNotAllowed(event.req.method, event.url.pathname);`
            : hasRoutes
              ? `    return findRoute(event.req.method, event.url.pathname);`
              : `    return undefined;`,
          `  };`
        );
      }
      // Route rules, global, routed middleware and the `cache` rule (which
      // dispatches the route handler itself) are registered on `~middleware`
      // in that order so h3 precomposes the chain once on first dispatch.
      const runtimeAppImports = [
        hasRouteRules && "createRouteRulesMiddleware",
        hasRoutedMiddleware && "createRoutedMiddleware",
        hasRouteRules && "createCacheRuleMiddleware",
        hasRouteRules && "getRouteRules",
        hasMethodRoutes && "createMethodNotAllowedMatcher",
      ].filter(Boolean);
      if (runtimeAppImports.length) {
        imports.push(`import { ${runtimeAppImports.join(", ")} } from "#fastnode/runtime/app";`);
      }
      if (hasMethodRoutes) {
        code.push(
          `  const findMethodNotAllowed = createMethodNotAllowedMatcher(findRoute, ${JSON.stringify(allowMethods)});`
        );
      }
      if (hasRouteRules) {
        code.push(`  h3App["~middleware"].push(createRouteRulesMiddleware());`);
      }
      if (hasGlobalMiddleware) {
        code.push(`  h3App["~middleware"].push(...globalMiddleware);`);
      }
      if (hasRoutedMiddleware) {
        code.push(`  h3App["~middleware"].push(createRoutedMiddleware(findRoutedMiddleware));`);
      }
      if (hasRouteRules) {
        code.push(`  h3App["~middleware"].push(createCacheRuleMiddleware());`);
      }
      code.push(`  return h3App;`, `}`);

      return [...imports, ...code].join("\n");
    },
  };
}
