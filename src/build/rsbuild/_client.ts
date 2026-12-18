import type { FastNodeRsbuildContext } from "./_context.ts";
import { useFastNode } from "./_context.ts";
import { collectClientAssets } from "./_assets.ts";

/**
 * Collects the outputs of the client environments used by the server (assets of `?assets` imports
 * and page HTML), embedded in virtual modules. In development, the first server build waits for the
 * clients, and the server is rebuilt when they change.
 */
export function setupClientOutputs(ctx: FastNodeRsbuildContext) {
  const fastnode = useFastNode(ctx);
  const clientAssets: NonNullable<FastNodeRsbuildContext["clientAssets"]> = (ctx.clientAssets = {});
  const firstBuilds = ctx.clientEnvs.map((env) => {
    const compiler = ctx.compilers?.find((c) => c.name === env);
    if (!compiler) {
      return;
    }
    let onFirstBuild: (() => void) | undefined;
    const firstBuild = new Promise<void>((resolve) => (onFirstBuild = resolve));
    compiler.hooks.done.tap("fastnode:client", (stats) => {
      if (!stats.hasErrors()) {
        const assets = collectClientAssets(stats, fastnode.options.rootDir);
        const html =
          ctx.pageTemplate && env === ctx.clientEnvs[0]
            ? stats.compilation.getAsset("index.html")?.source.source().toString()
            : ctx.pageHTML;
        const changed =
          JSON.stringify(assets) !== JSON.stringify(clientAssets[env]) || html !== ctx.pageHTML;
        clientAssets[env] = assets;
        ctx.pageHTML = html;
        if (changed && ctx.dev && !onFirstBuild) {
          ctx.devWatch?.rebuild();
        }
      }
      onFirstBuild?.();
      onFirstBuild = undefined;
    });
    return firstBuild;
  });
  if (ctx.dev) {
    ctx.compiler?.hooks.watchRun.tapPromise({ name: "fastnode:client", stage: -100 }, () =>
      Promise.all(firstBuilds).then(() => {})
    );
  }
}
