import { runtimeDir } from "#fastnode/meta";
import type { FastNodeOptions } from "@khulnasoft/fastnode/types";
import { join } from "pathe";
import { resolveFastNodePath } from "../../utils/fs.ts";

export async function resolveErrorOptions(options: FastNodeOptions) {
  if (!options.errorHandler) {
    options.errorHandler = [];
  } else if (!Array.isArray(options.errorHandler)) {
    options.errorHandler = [options.errorHandler];
  }

  options.errorHandler = options.errorHandler.map((h) => resolveFastNodePath(h, options));

  // Always add the default error handler as the last one
  options.errorHandler.push(join(runtimeDir, `internal/error/${options.dev ? "dev" : "prod"}`));
}
