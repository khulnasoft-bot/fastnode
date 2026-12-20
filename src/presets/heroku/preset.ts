import { defineFastNodePreset } from "../_utils/preset.ts";

const heroku = defineFastNodePreset(
  {
    extends: "node-server",
    serveStatic: true,
  },
  {
    name: "heroku" as const,
  }
);

export default [heroku] as const;
