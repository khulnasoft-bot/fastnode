import type { FastNodeOptions } from "fastnode/types";
import { resolveCompatibilityDatesFromEnv } from "compatx";

export async function resolveCompatibilityOptions(options: FastNodeOptions) {
  options.compatibilityDate = resolveCompatibilityDatesFromEnv(options.compatibilityDate);
}
