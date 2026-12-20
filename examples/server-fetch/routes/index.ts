import { defineHandler } from "@khulnasoft/fastnode";
import { fetch } from "@khulnasoft/fastnode";

export default defineHandler(() => fetch("/hello"));
