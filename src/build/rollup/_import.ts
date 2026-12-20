import type { FastNode } from "@khulnasoft/fastnode/types";
import { importDep } from "../../utils/dep.ts";

/**
 * Import `rollup` from the user project.
 *
 * FastNode does not depend on `rollup` itself: the `rollup` builder is opt-in and
 * the version installed next to the app is the version that runs.
 */
export function importRollup(fastnode: FastNode): Promise<typeof import("rollup")> {
  return importDep({
    id: "rollup",
    dir: fastnode.options.rootDir,
    deps: fastnode.options.deps,
  });
}
