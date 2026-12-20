import type { DateString } from "compatx";
import type { ProviderName } from "std-env";
import type { FastNodeConfig } from "./config/index.ts";

export type { PresetName, PresetNameInput, PresetOptions } from "../presets/index.ts";

export type FastNodePreset = FastNodeConfig | (() => FastNodeConfig);

export interface FastNodePresetMeta {
  name: string;
  stdName?: ProviderName;
  aliases?: string[];
  static?: boolean;
  dev?: boolean;
  compatibilityDate?: DateString;
}
