import type { NestedHooks } from "hookable";
import type { TSConfig } from "pkg-types";
import type { DeployOptions } from "../../core/deploy.ts";
import type { FastNodeHooks } from "../hooks.ts";
import type { FastNode, FastNodeFrameworkInfo } from "../fastnode.ts";

export interface FastNodeAdvancedOptions {
  /**
   * TypeScript configuration options.
   *
   * @see https://fastnode.khulnasoft.com/config/advanced#typescript
   */
  typescript: {
    /**
     * TypeScript config used by the bundler (JSX options and path aliases).
     *
     * Defaults to the resolved `tsconfig.json` of the project root.
     */
    tsConfig?: Partial<TSConfig>;

    /**
     * Resolve path aliases (`compilerOptions.paths`) of `tsConfig` for the server sources.
     *
     * @default true
     */
    tsconfigPaths?: boolean;
  };

  /**
   * FastNode lifecycle hooks.
   *
   * @see https://fastnode.khulnasoft.com/config/advanced#hooks
   * @see https://fastnode.khulnasoft.com/docs/lifecycle
   * @see https://github.com/unjs/hookable
   */
  hooks: NestedHooks<FastNodeHooks>;

  /**
   * Preview and deploy command hints (usually filled by deployment presets).
   *
   * @see https://fastnode.khulnasoft.com/config/advanced#commands
   */
  commands: {
    /** Command to preview the production build locally. */
    preview?: string;
    /**
     * Command to deploy the production build.
     *
     * Can be a shell command (`./` paths are resolved relative to the output directory)
     * or a function (used by presets that deploy programmatically).
     */
    deploy?: string | ((fastnode: FastNode, opts: DeployOptions) => void | Promise<void>);
  };

  /**
   * Metadata about the higher-level framework using FastNode (e.g. Nuxt).
   *
   * Used by presets and included in build info output.
   *
   * @see https://fastnode.khulnasoft.com/config/advanced#framework
   */
  framework: FastNodeFrameworkInfo;
}
