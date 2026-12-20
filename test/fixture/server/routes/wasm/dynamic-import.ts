import { defineLazyEventHandler, defineHandler } from "@khulnasoft/fastnode/h3";

export default defineLazyEventHandler(async () => {
  // @ts-ignore
  const { sum } = await import("./sum.wasm").then((r) => r.default());
  return defineHandler(() => {
    return `2+3=${sum(2, 3)}`;
  });
});
