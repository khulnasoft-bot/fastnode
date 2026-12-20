import { defineFastNodePreset } from "../_utils/preset.ts";
import type { FastNode } from "@khulnasoft/fastnode/types";
import { writeIISFiles, writeIISNodeFiles } from "./utils.ts";

export type { IisOptions as PresetOptions } from "./types.ts";

const iisHandler = defineFastNodePreset(
  {
    extends: "node-server",
    serveStatic: true,
    hooks: {
      async compiled(fastnode: FastNode) {
        await writeIISFiles(fastnode);
      },
    },
  },
  {
    name: "iis-handler" as const,
  }
);

const iisNode = defineFastNodePreset(
  {
    extends: "node-server",
    serveStatic: true,
    hooks: {
      async compiled(fastnode: FastNode) {
        await writeIISNodeFiles(fastnode);
      },
    },
  },
  {
    name: "iis-node" as const,
  }
);

export default [iisHandler, iisNode] as const;
