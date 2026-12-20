import { defineFastNodePreset } from "../_utils/preset.ts";

const fastNodeServe = defineFastNodePreset(
  {
    entry: "./_fastnode/runtime/fastnode-serve",
    serveStatic: false,
  },
  {
    name: "fastnode-serve" as const,
  }
);

export default [fastNodeServe] as const;
