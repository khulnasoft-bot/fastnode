import {
  serverFetch as runtimeServerFetch,
  fetch as runtimeFetch,
  useFastNodeApp,
} from "fastnode/app";

import { serverFetch as fastNodeServerFetch, fetch as fastNodeFetch } from "fastnode";

export default async () => {
  const fastNodeApp = useFastNodeApp();
  return {
    "fastNodeApp.fetch": await Promise.resolve(
      fastNodeApp.fetch(new Request(new URL("/api/hello", "http://localhost")))
    ).then((res) => res.json()),
    "fastnode/runtime.serverFetch": await runtimeServerFetch("/api/hello").then((res) =>
      res.json()
    ),
    "fastnode/runtime.fetch": await runtimeFetch("/api/hello").then((res) => res.json()),
    "fastnode/runtime.fetch.url": await runtimeFetch(new URL("http://localhost/api/hello")).then(
      (res) => res.json()
    ),
    "fastnode/serverFetch": await fastNodeServerFetch("/api/hello").then((res) => res.json()),
    "fastnode/fetch": await fastNodeFetch("/api/hello").then((res) => res.json()),
  };
};
