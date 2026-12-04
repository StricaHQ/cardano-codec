import fs from "fs";
import path from "path";
import { CborNode, EncodedCbor, encode } from "@stricahq/cbors";
import { decodeCbor } from "./build";
import { loadCbor } from "./fixtures";

// The DijkstraNet fixtures: real [eraTag, block] messages and their expected values.
// Nothing here parses Cardano data.

const FIXTURES = path.join(process.cwd(), "tests", "fixtures");

export type DijkstraNetFixture = {
  name: string;
  note: string;
  file: string;
  expected: string;
  eraTag: number;
  parser: "conway" | "dijkstra";
  sha256: string;
};

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Expected = any;

const manifest = JSON.parse(fs.readFileSync(path.join(FIXTURES, "manifest.json"), "utf-8"));

export const dijkstraNetFixtures: Array<DijkstraNetFixture> = manifest.dijkstranet.blocks;

export const fixtureNamed = (name: string) => dijkstraNetFixtures.find((fx) => fx.name === name)!;

export const loadExpected = (fx: DijkstraNetFixture): Expected =>
  JSON.parse(fs.readFileSync(path.join(FIXTURES, fx.expected), "utf-8"));

/** The [eraTag, block] message, decoded. */
export const loadMessage = (fx: DijkstraNetFixture): CborNode => decodeCbor(loadCbor(fx.file));

/** The block inside the message, as a chain-sync or block-fetch client hands it to a parser. */
export const loadBlockNode = (fx: DijkstraNetFixture): CborNode => loadMessage(fx).at(1)!;

/** An item copied as written, for splicing into hand-built CBOR. */
export const raw = (n: CborNode) => new EncodedCbor(n.bytes);

export const build = (value: unknown): CborNode => decodeCbor(encode(value));

/** A value of the expected files written as `h'…'` (CBOR diagnostic bytes), as plain hex. */
export const diagHex = (value: string) => value.replace(/^h'(.*)'$/, "$1");

export const outpoints = (inputs: Array<{ txId: string; index: number }> | undefined) =>
  (inputs ?? []).map((i) => `${i.txId}#${i.index}`);

export const BODY_FIELDS: Record<number, string> = {
  0: "inputs",
  1: "outputs",
  2: "fee",
  3: "ttl",
  4: "certificates",
  5: "withdrawals",
  7: "auxiliaryDataHash",
  8: "validityIntervalStart",
  9: "mint",
  11: "scriptDataHash",
  13: "collaterals",
  14: "guards",
  15: "networkId",
  16: "collateralOutput",
  17: "totalCollateral",
  18: "referenceInputs",
  19: "votingProcedures",
  20: "proposalProcedures",
  21: "treasuryAmount",
  22: "donation",
  23: "subTransactions",
  24: "requiredTopLevelGuards",
  25: "directDeposits",
  26: "accountBalanceIntervals",
  27: "startingAccountBalanceIntervals",
};

export const WITNESS_FIELDS: Record<number, string> = {
  0: "vKeyWitnesses",
  1: "nativeScripts",
  2: "bootstrapWitness",
  3: "plutusScripts",
  4: "plutusData",
  5: "redeemers",
  6: "plutusScriptsV2",
  7: "plutusScriptsV3",
  8: "plutusScriptsV4",
};

/** The expected files write a credential type as a word; the codec as the CDDL number. */
export const CREDENTIAL_TYPE: Record<string, number> = { key: 0, script: 1 };

export const presentFields = (parsed: Record<string, unknown>, names: Record<number, string>) =>
  Object.values(names)
    .filter((name) => parsed[name] !== undefined)
    .sort();

export const fieldsOfKeys = (keys: Array<number>, names: Record<number, string>) =>
  keys.map((key) => names[key]).sort();
