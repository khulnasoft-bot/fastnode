import "#fastnode/virtual/polyfills";
import { useFastNodeApp } from "@khulnasoft/fastnode/app";

import { Server } from "node:http";
import type { NodeHttp1Handler } from "srvx";
import { toNodeHandler } from "srvx/node";

const fastNodeApp = useFastNodeApp();

const server = new Server(toNodeHandler(fastNodeApp.fetch) as NodeHttp1Handler);

// @ts-ignore
server.listen(3000, (err) => {
  if (err) {
    console.error(err);
  } else {
    console.log(`Listening on http://localhost:3000 (AWS Amplify Hosting)`);
  }
});
