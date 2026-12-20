import type { FastNode } from "./fastnode.ts";

/**
 * Accepted input formats for FastNode modules.
 *
 * Can be a module path string, a {@link FastNodeModule} object, a bare setup
 * function, or an object with a `fastnode` key containing a {@link FastNodeModule}.
 *
 * @see https://fastnode.khulnasoft.com/config/features#modules
 */
export type FastNodeModuleInput =
  | string
  | FastNodeModule
  | FastNodeModule["setup"]
  | { fastnode: FastNodeModule };

/**
 * A FastNode module that extends behavior during initialization.
 *
 * Modules receive the {@link FastNode} instance and can register hooks,
 * add handlers, modify options, or perform other setup tasks.
 *
 * @example
 * ```ts
 * export default {
 *   name: "my-module",
 *   fastnode: {
 *     setup(fastnode) {
 *       fastnode.hooks.hook("compiled", () => {
 *         console.log("Build complete!");
 *       });
 *     },
 *   },
 * };
 * ```
 *
 * @see https://fastnode.khulnasoft.com/config/features#modules
 */
export interface FastNodeModule {
  name?: string;
  setup: (this: void, fastnode: FastNode) => void | Promise<void>;
}
