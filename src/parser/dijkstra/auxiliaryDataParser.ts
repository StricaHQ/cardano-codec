import { CborNode } from "@stricahq/cbors";
import { AuxiliaryData } from "../../types/dijkstraTypes";
import { hex, isNil, items, tagged } from "../../utils/node";
import { parseDijkstraNativeScript, parseMetadata } from "../common";

export const parseAuxiliaryData = (metadata: CborNode) => {
  const data: AuxiliaryData = {};
  let m: CborNode | undefined;
  let nativeScripts: CborNode | undefined;
  let plutusScripts: CborNode | undefined;
  let plutusScriptsV2: CborNode | undefined;
  let plutusScriptsV3: CborNode | undefined;
  let plutusScriptsV4: CborNode | undefined;
  // shelley AuxiliaryData is Map
  if (metadata.kind === "map") {
    m = metadata;
  }
  // Allegra format AuxiliaryData
  else if (metadata.kind === "array") {
    [m, nativeScripts] = items(metadata);
  }
  // Alonzo onwards AuxiliaryData
  else {
    const auxData = tagged(metadata, 259);
    m = auxData.at(0);
    nativeScripts = auxData.at(1);
    plutusScripts = auxData.at(2);
    plutusScriptsV2 = auxData.at(3);
    plutusScriptsV3 = auxData.at(4);
    plutusScriptsV4 = auxData.at(5);
  }
  if (m?.kind === "map") {
    data.metadata = parseMetadata(m);
  }
  if (!isNil(nativeScripts)) {
    data.nativeScripts = items(nativeScripts).map((ns) => parseDijkstraNativeScript(ns));
  }
  if (!isNil(plutusScripts)) {
    data.plutusScripts = items(plutusScripts).map(hex);
  }
  if (!isNil(plutusScriptsV2)) {
    data.plutusScriptsV2 = items(plutusScriptsV2).map(hex);
  }
  if (!isNil(plutusScriptsV3)) {
    data.plutusScriptsV3 = items(plutusScriptsV3).map(hex);
  }
  if (!isNil(plutusScriptsV4)) {
    data.plutusScriptsV4 = items(plutusScriptsV4).map(hex);
  }

  return data;
};

export default parseAuxiliaryData;
