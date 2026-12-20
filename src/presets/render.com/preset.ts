import { defineFastNodePreset } from "../_utils/preset.ts";

const renderCom = defineFastNodePreset(
  {
    extends: "node-server",
    serveStatic: true,
  },
  {
    name: "render-com" as const,
  }
);

export default [renderCom] as const;
