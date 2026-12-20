import "#fastnode/virtual/polyfills";
import { handleLambdaEvent } from "srvx/aws-lambda";
import { useFastNodeApp } from "@khulnasoft/fastnode/app";

import type { AwsLambdaEvent } from "srvx/aws-lambda";
import type { Context } from "aws-lambda";

const fastNodeApp = useFastNodeApp();

export async function handler(event: AwsLambdaEvent, context: Context) {
  return handleLambdaEvent(fastNodeApp.fetch, event, context);
}
