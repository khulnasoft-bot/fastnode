import "./_runtime_warn.ts";
import type { FastNodeServerEntry } from "@khulnasoft/fastnode/types";

export const serverEntryOptions: Omit<FastNodeServerEntry, "fetch"> = {};

export const serverEntryExports: Record<string, unknown> = {};

export const builtinWorkerExports: Record<string, unknown> = {};
