import { defineFastNodePreset } from "../_utils/preset.ts";

const flightControl = defineFastNodePreset(
  {
    extends: "node-server",
    serveStatic: true,
  },
  {
    name: "flight-control" as const,
  }
);

export default [flightControl] as const;
