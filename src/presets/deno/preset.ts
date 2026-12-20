import { defineFastNodePreset } from "../_utils/preset.ts";
import { writeFile } from "../_utils/fs.ts";
import { resolve } from "pathe";
import { isNodeBuiltin } from "../../build/plugins/builtins.ts";

const denoServer = defineFastNodePreset(
  {
    entry: "./deno/runtime/deno-server",
    serveStatic: true,
    exportConditions: ["deno"],
    commands: {
      preview: "deno -A ./server/index.mjs",
    },
    rollupConfig: {
      external: (id) => id.startsWith("https://") || id.startsWith("node:") || isNodeBuiltin(id),
      output: {
        hoistTransitiveImports: false,
      },
    },
    hooks: {
      async compiled(fastnode) {
        // https://docs.deno.com/runtime/fundamentals/configuration/
        const denoJSON = {
          tasks: {
            start: "deno run -A ./server/index.mjs",
          },
        };
        await writeFile(
          resolve(fastnode.options.output.dir, "deno.json"),
          JSON.stringify(denoJSON, null, 2)
        );
      },
    },
  },
  {
    name: "deno-server" as const,
    stdName: "deno-deploy",
    aliases: ["deno"],
  }
);

export default [denoServer] as const;
