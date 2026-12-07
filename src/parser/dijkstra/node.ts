import { CborNode } from "@stricahq/cbors";

export const bool = (n: CborNode | undefined): boolean => {
  if (n?.kind === "bool") return n.value as boolean;
  throw new Error(
    n
      ? `Expected bool at bytes [${n.span[0]}, ${n.span[1]}), got ${n.kind}`
      : "Expected bool, got nothing"
  );
};
