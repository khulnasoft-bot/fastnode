---
navigation:
  category: config
icon: i-lucide-settings
---

# Runtime Config

> Environment-aware configuration with runtime access.

<!-- automd:ui-code-tree src="../../examples/runtime-config" default="fastnode.config.ts" ignore="README.md,GUIDE.md" expandAll -->

::code-tree{defaultValue="fastnode.config.ts" expandAll}

```ts [fastnode.config.ts]
import { defineConfig } from "@khulnasoft/fastnode";

export default defineConfig({
  serverDir: "./",
  runtimeConfig: {
    apiKey: "",
  },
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
import { useRuntimeConfig } from "@khulnasoft/fastnode/runtime-config";

export default defineHandler((event) => {
  const runtimeConfig = useRuntimeConfig();
  return { runtimeConfig };
});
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

::

<!-- /automd -->

<!-- automd:file src="../../examples/runtime-config/README.md" -->

Runtime config lets you define configuration values that can be overridden by environment variables at runtime.

## Define Config Schema

Declare your runtime config with default values in `fastnode.config.ts`:

```ts [fastnode.config.ts]
import { defineConfig } from "@khulnasoft/fastnode";

export default defineConfig({
  serverDir: "./",
  runtimeConfig: {
    apiKey: "",
  },
});
```

## Access at Runtime

Use `useRuntimeConfig` to access configuration values in your handlers:

```ts [server.ts]
import { defineHandler } from "@khulnasoft/fastnode";
import { useRuntimeConfig } from "@khulnasoft/fastnode/runtime-config";

export default defineHandler((event) => {
  const runtimeConfig = useRuntimeConfig();
  return { runtimeConfig };
});
```

## Environment Variables

Override config values via environment variables prefixed with `FASTNODE_`:

```sh [.env]
# NEVER COMMIT SENSITIVE DATA. THIS IS ONLY FOR DEMO PURPOSES.
FASTNODE_API_KEY=secret-api-key
```

<!-- /automd -->

## Learn More

- [Configuration](/docs/configuration)
