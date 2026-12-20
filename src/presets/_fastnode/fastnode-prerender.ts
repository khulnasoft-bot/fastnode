import { defineFastNodePreset } from "../_utils/preset.ts";

const fastNodePrerender = defineFastNodePreset(
  {
    entry: "./_fastnode/runtime/fastnode-prerenderer",
    serveStatic: true,
    output: {
      serverDir: "{{ buildDir }}/prerender",
    },
    externals: { noTrace: true },
  },
  {
    name: "fastnode-prerender" as const,
  }
);

export default [fastNodePrerender] as const;
