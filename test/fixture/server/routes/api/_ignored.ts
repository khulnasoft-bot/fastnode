import { HTTPError } from "@khulnasoft/fastnode/h3";

export default () => {
  throw new HTTPError("This file should be ignored!");
};
