import { defineFastNodePreset } from "../_utils/preset.ts";

const genezio = defineFastNodePreset(
  {
    extends: "aws_lambda",
  },
  {
    name: "genezio" as const,
  }
);
export default [genezio] as const;
