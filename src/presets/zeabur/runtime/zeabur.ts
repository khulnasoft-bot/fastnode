import "#fastnode/virtual/polyfills";
import { toNodeHandler } from "srvx/node";
import { useFastNodeApp } from "fastnode/app";

export default toNodeHandler(useFastNodeApp().fetch);
