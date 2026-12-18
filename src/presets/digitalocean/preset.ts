import { defineFastNodePreset } from "../_utils/preset.ts";

const digitalOcean = defineFastNodePreset(
  {
    extends: "node-server",
    serveStatic: true,
  },
  {
    name: "digital-ocean" as const,
  }
);

export default [digitalOcean] as const;
