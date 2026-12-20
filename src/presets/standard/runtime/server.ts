import "#fastnode/virtual/polyfills";
import { useFastNodeApp } from "@khulnasoft/fastnode/app";

const fastNodeApp = useFastNodeApp();

export default {
  fetch: fastNodeApp.fetch,
};
