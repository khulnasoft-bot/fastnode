import { defineFastNodePreset } from "../_utils/preset.ts";

const zerops = defineFastNodePreset(
  {
    extends: "node-server",
    serveStatic: true,
  },
  {
    name: "zerops" as const,
  }
);

const zeropsStatic = defineFastNodePreset(
  {
    extends: "static",
    output: {
      dir: "{{ rootDir }}/.zerops/output",
      publicDir: "{{ output.dir }}/static",
    },
  },
  {
    name: "zerops-static" as const,

    static: true,
  }
);

export default [zerops, zeropsStatic] as const;
