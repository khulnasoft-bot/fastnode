import { readFile } from "node:fs/promises";
import { parseSync } from "rolldown/utils";
import { glob } from "tinyglobby";
import { describe, expect, it } from "vitest";
import { rewriteSelfImports } from "../../../scripts/_dts-self-imports.ts";
import pkg from "../../../package.json" with { type: "json" };

// The package can be installed under another name (e.g. `fastnode-nightly` as `fastnode`), where bare
// `@khulnasoft/fastnode/*` imports of its own build-time code would resolve to another installed FastNode version.
// Runtime files keep them: they are bundled with (and share module instances with) the app.
// `src/types` only has declarations (its side-effect imports are dropped from the output).
describe("self imports", () => {
  it("build-time code does not import `@khulnasoft/fastnode` by its package name", async () => {
    const files = await glob([
      "src/**/*.ts",
      "!src/{runtime,types}/**",
      "!src/presets/*/runtime/**",
    ]);
    const selfImports: string[] = [];
    for (const file of files) {
      const code = await readFile(file, "utf8");
      const { module } = parseSync(file, code);
      const requests = [
        ...module.staticImports
          .filter((i) => i.entries.length === 0 || i.entries.some((e) => !e.isType))
          .map((i) => i.moduleRequest.value),
        ...module.staticExports.flatMap((e) =>
          e.entries.filter((entry) => !entry.isType).map((entry) => entry.moduleRequest?.value)
        ),
        ...module.dynamicImports.map((i) =>
          code.slice(i.moduleRequest.start, i.moduleRequest.end).replace(/^["'`]|["'`]$/g, "")
        ),
      ];
      for (const id of requests) {
        if (id && (id === pkg.name || id.startsWith(`${pkg.name}/`))) {
          selfImports.push(`${file}: ${id}`);
        }
      }
    }
    expect(selfImports).toEqual([]);
  });

  it("declaration files reference `fastnode` relatively", () => {
    const exports = { ".": "./dist/runtime/fastnode.mjs", "./types": "./dist/types/index.mjs" };
    const name = "@khulnasoft/fastnode";
    const code = [
      `import {\n  FastNode,\n  FastNodeConfig\n} from "@khulnasoft/fastnode/types";`,
      `export * from "@khulnasoft/fastnode";`,
      `type Hooks = import("@khulnasoft/fastnode/types").FastNodeRuntimeHooks;`,
      `declare module '@khulnasoft/fastnode/types' {}`,
      `declare module "h3/rules" {}`,
      `type Name = "fastnode";`,
    ].join("\n");
    expect(rewriteSelfImports(code, { file: "dist/types/index.d.mts", exports, name }))
      .toMatchInlineSnapshot(`
        "import {
          FastNode,
          FastNodeConfig
        } from "./index.mjs";
        export * from "../runtime/fastnode.mjs";
        type Hooks = import("./index.mjs").FastNodeRuntimeHooks;
        declare module "./index.mjs" {}
        declare module "h3/rules" {}
        type Name = "fastnode";"
      `);
    expect(() =>
      rewriteSelfImports(`type T = import("@khulnasoft/fastnode/nope").T;`, {
        file: "dist/vite.d.mts",
        exports,
        name,
      })
    ).toThrow("Unexpected `@khulnasoft/fastnode/nope` specifier in `dist/vite.d.mts`");
  });
});
