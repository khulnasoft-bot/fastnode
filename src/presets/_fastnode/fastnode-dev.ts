import { runtimeDir } from "#fastnode/meta";
import { defineFastNodePreset } from "../_utils/preset.ts";
import { join } from "pathe";

const fastNodeDev = defineFastNodePreset(
  {
    entry: "./_fastnode/runtime/fastnode-dev",
    output: {
      dir: "{{ buildDir }}/dev",
      serverDir: "{{ buildDir }}/dev",
      publicDir: "{{ buildDir }}/dev",
    },
    handlers: [
      {
        route: "/_fastnode/tasks/**",
        lazy: true,
        handler: join(runtimeDir, "internal/routes/dev-tasks"),
      },
    ],
    externals: { noTrace: true },
    serveStatic: true,
    inlineDynamicImports: true, // externals plugin limitation
    sourcemap: true,
  },
  {
    name: "fastnode-dev" as const,
    dev: true,
  }
);

export default [fastNodeDev] as const;
