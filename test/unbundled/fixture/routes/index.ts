import { defineHandler } from "@khulnasoft/fastnode";
import { greet } from "../utils";

export default defineHandler(() => greet("@khulnasoft/fastnode"));
