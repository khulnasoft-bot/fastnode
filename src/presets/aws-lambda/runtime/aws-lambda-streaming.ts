import "#fastnode/virtual/polyfills";
import { handleLambdaEventWithStream } from "srvx/aws-lambda";
import { useFastNodeApp } from "@khulnasoft/fastnode/app";

const fastNodeApp = useFastNodeApp();

export const handler = awslambda.streamifyResponse((event, responseStream, context) =>
  handleLambdaEventWithStream(fastNodeApp.fetch, event, responseStream, context)
);
