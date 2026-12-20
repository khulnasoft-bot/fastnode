import "#fastnode/virtual/polyfills";
import { toNodeHandler } from "srvx/node";
import { useFastNodeApp } from "@khulnasoft/fastnode/app";

export default toNodeHandler(useFastNodeApp().fetch);
