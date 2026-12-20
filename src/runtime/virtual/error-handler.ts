import "./_runtime_warn.ts";
import { H3Event, toResponse } from "h3";
import type { FastNodeErrorHandler } from "@khulnasoft/fastnode/types";

type EParams = Parameters<FastNodeErrorHandler>;
type EReturn = ReturnType<FastNodeErrorHandler>;

const errorHandler: (error: EParams[0], event: EParams[1]) => EReturn = (error, event) => {
  if (error.status !== 404) {
    console.error(error as any);
  }
  return toResponse(error, event as H3Event);
};

export default errorHandler;
