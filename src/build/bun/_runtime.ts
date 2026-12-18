import { isBun } from "std-env";

export function assertBunRuntime() {
  if (!isBun) {
    throw new Error(
      "The `bun` builder requires the Bun runtime. Run FastNode with Bun (e.g. `bun --bun fastnode build`) or use another builder."
    );
  }
}
