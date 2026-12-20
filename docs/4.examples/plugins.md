---
navigation:
  category: features
icon: i-lucide-plug
---

# Plugins

> Extend FastNode with custom plugins for hooks and lifecycle events.

<!-- automd:ui-code-tree src="../../examples/plugins" default="server/plugins/test.ts" ignore="README.md,GUIDE.md" expandAll -->

::code-tree{defaultValue="server/plugins/test.ts" expandAll}

```ts [fastnode.config.ts]
import { defineConfig } from "@khulnasoft/fastnode";

export default defineConfig({
  serverDir: true,
});
```

```json [package.json]
{
  "type": "module",
  "scripts": {
    "dev": "fastnode dev",
    "build": "fastnode build"
  },
  "devDependencies": {
    "@khulnasoft/fastnode": "latest",
    "rolldown": "latest"
  }
}
```

```ts [server.ts]
import { defineHandler } from "@khulnasoft/fastnode";

export default defineHandler(() => "<h1>Hello FastNode!</h1>");
```

```json [tsconfig.json]
{
  "extends": "@khulnasoft/fastnode/tsconfig"
}
```

```ts [vite.config.ts]
import { defineConfig } from "vite";
import { fastnode } from "@khulnasoft/fastnode/vite";

export default defineConfig({ plugins: [fastnode()] });
```

```ts [server/plugins/test.ts]
import { definePlugin } from "@khulnasoft/fastnode";
import { useFastNodeHooks } from "@khulnasoft/fastnode/app";

export default definePlugin(() => {
  const hooks = useFastNodeHooks();
  hooks.hook("response", (res) => {
    res.headers.set("content-type", "html; charset=utf-8");
  });
});
```

::

<!-- /automd -->

<!-- automd:file src="../../examples/plugins/README.md" -->

Plugins let you hook into FastNode's runtime lifecycle. This example shows a plugin that modifies the `Content-Type` header on every response. Create files in `server/plugins/` and they're automatically loaded at startup.

## Defining a Plugin

```ts [server/plugins/test.ts]
import { definePlugin } from "@khulnasoft/fastnode";
import { useFastNodeHooks } from "@khulnasoft/fastnode/app";

export default definePlugin(() => {
  const hooks = useFastNodeHooks();
  hooks.hook("response", (res) => {
    res.headers.set("content-type", "html; charset=utf-8");
  });
});
```

The plugin uses `useFastNodeHooks()` to access the hooks system, then registers a `response` hook that runs after every request and receives the outgoing `Response`. Here it sets the content type to HTML, but you could log requests, add security headers, or modify responses in any way.

## Main Handler

```ts [server.ts]
import { defineHandler } from "@khulnasoft/fastnode";

export default defineHandler(() => "<h1>Hello FastNode!</h1>");
```

The handler returns HTML without setting a content type. The plugin automatically adds the correct `Content-Type: html; charset=utf-8` header to the response.

<!-- /automd -->

## Learn More

- [Plugins](/docs/plugins)
- [Lifecycle](/docs/lifecycle)
