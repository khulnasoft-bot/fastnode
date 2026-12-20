import { defineFastNodePreset } from "../_utils/preset.ts";

const koyeb = defineFastNodePreset(
  {
    extends: "node-server",
    serveStatic: true,
  },
  {
    name: "koyeb" as const,
  }
);

export default [koyeb] as const;
