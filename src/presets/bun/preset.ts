import { defineFastNodePreset } from "../_utils/preset.ts";

const bun = defineFastNodePreset(
  {
    entry: "./bun/runtime/bun",
    serveStatic: true,
    // https://bun.sh/docs/runtime/modules#resolution
    exportConditions: ["bun"],
    commands: {
      preview: "bun run ./server/index.mjs",
    },
  },
  {
    name: "bun" as const,
  }
);

export default [bun] as const;
