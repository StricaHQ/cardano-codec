import { createHash } from "crypto";
import { describe, it, expect } from "vitest";
import { CborTag } from "@stricahq/cbors";
import { conway, dijkstra, types } from "../src/index";
import { loadCbor } from "./helpers/fixtures";
import {
  BODY_FIELDS,
  CREDENTIAL_TYPE,
  WITNESS_FIELDS,
  Expected,
  build,
  diagHex,
  dijkstraNetFixtures,
  fieldsOfKeys,
  fixtureNamed,
  loadBlockNode,
  loadExpected,
  loadMessage,
  outpoints,
  presentFields,
  raw,
} from "./helpers/dijkstra";

// Expected values come from the fixture's expected file or, for a test whose name says
// "hand-built", from the values the test itself writes into the CBOR.

const { HashType, RedeemerTag, ScriptType } = types.DijkstraTypes;

/* eslint-disable @typescript-eslint/no-explicit-any */
type Parsed = any;

const lovelace = (outputs: Array<{ amount: string }>) =>
  outputs.reduce((sum, o) => sum + BigInt(o.amount), 0n).toString();

const tokens = (mint: Expected) =>
  mint.flatMap((p: Expected) =>
    p.assets.map((a: Expected) => ({
      policyId: p.policy,
      assetName: a.name,
      amount: String(a.quantity),
    }))
  );

const guards = (expected: Expected) =>
  expected.map((g: Expected) => ({ type: CREDENTIAL_TYPE[g.type], hash: g.hash }));

// The expected files write a native script in CBOR diagnostic form; the fixtures hold types 0 and 6 only.
const nativeScript = (script: Expected): Expected => {
  if (script[0] === 0) return { pubKeyHash: diagHex(script[1]) };
  if (script[0] === 6) return { requireGuard: { type: script[1][0], hash: diagHex(script[1][1]) } };
  throw new Error(`no conversion for native script type ${script[0]}`);
};

const nativeScripts = (expected: Expected) =>
  Object.fromEntries(expected.map((s: Expected) => [s.hash, nativeScript(s.script)]));

const checkBody = (tx: Parsed, exp: Expected) => {
  expect(tx.hash).toBe(exp.id);
  expect(outpoints(tx.inputs)).toEqual(exp.inputs);
  expect(tx.outputs).toHaveLength(exp.outputCount);
  expect(lovelace(tx.outputs)).toBe(exp.outputLovelace);
  expect(tx.ttl).toBe(exp.ttl);
  expect(outpoints(tx.referenceInputs)).toEqual(exp.referenceInputs ?? []);
  expect(tx.mint).toEqual(exp.mint ? tokens(exp.mint) : undefined);
  expect(tx.guards).toEqual(exp.guards ? guards(exp.guards) : undefined);
  expect(tx.requiredTopLevelGuards).toEqual(
    exp.requiredTopLevelGuards?.map((g: Expected) => ({
      type: CREDENTIAL_TYPE[g.type],
      hash: g.hash,
      datum: g.datum,
    }))
  );
  expect(tx.directDeposits).toEqual(
    exp.directDeposits?.map((d: Expected) => ({
      rewardAccount: d.rewardAccount,
      amount: String(d.amount),
    }))
  );
  expect(presentFields(tx, BODY_FIELDS)).toEqual(fieldsOfKeys(exp.bodyKeys, BODY_FIELDS));
};

const checkWitnesses = (witnesses: Parsed, exp: Expected) => {
  expect(presentFields(witnesses, WITNESS_FIELDS)).toEqual(fieldsOfKeys(exp.keys, WITNESS_FIELDS));
  expect(Object.keys(witnesses.vKeyWitnesses ?? {})).toHaveLength(exp.vkeyWitnessCount);
  expect(witnesses.nativeScripts).toEqual(
    exp.nativeScripts ? nativeScripts(exp.nativeScripts) : undefined
  );
  if (exp.plutusV4Scripts) {
    expect(
      Object.entries(witnesses.plutusScriptsV4).map(([hash, script]) => ({
        hash,
        size: (script as string).length / 2,
      }))
    ).toEqual(exp.plutusV4Scripts);
  }
  if (exp.redeemers) {
    expect(exp.redeemers.form).toBe("map");
    expect(
      witnesses.redeemers.map((r: Parsed) => ({
        tag: r.tag,
        index: r.index,
        exUnits: [r.exUnits.mem, r.exUnits.steps],
      }))
    ).toEqual(exp.redeemers.entries);
  }
};

const dijkstraFixtures = dijkstraNetFixtures.filter((fx) => fx.parser === "dijkstra");

describe("DijkstraNet fixture files", () => {
  it.each(dijkstraNetFixtures)("$name holds the bytes the manifest names", (fx) => {
    expect(createHash("sha256").update(loadCbor(fx.file)).digest("hex")).toBe(fx.sha256);
  });

  it.each(dijkstraNetFixtures)("$name carries the era tag its expected file gives", (fx) => {
    expect(loadMessage(fx).at(0)!.value).toBe(loadExpected(fx).block.eraTag);
  });
});

describe.each(dijkstraFixtures)("dijkstra block $name", (fx) => {
  const block = dijkstra.parseBlock(loadBlockNode(fx)) as Parsed;
  const header = block.header.body;
  const exp = loadExpected(fx);

  it("reads the header as the chain identifies the block", () => {
    expect(header.hash).toBe(exp.block.hash);
    expect(header.prevHash).toBe(exp.block.prevHash);
    expect(header.blockHeight).toBe(exp.block.blockNo);
    expect(header.slot).toBe(exp.block.slot);
    expect(header.bodySize).toBe(exp.block.blockBodySize);
    expect(header.blockBodyHash).toBe(exp.block.blockBodyHash);
    expect(header.issuerVKey).toBe(exp.block.issuerVkey);
  });

  it("reads header_version_info, and leaves the Leios fields out of a 10-element header", () => {
    expect(exp.block.headerBodyElements).toBe(10);
    expect(header.highestSupportedMajor).toBe(exp.block.headerVersionInfo.highestSupportedMajor);
    expect(header.softwareTag).toBe(exp.block.headerVersionInfo.softwareTag);
    expect(header).not.toHaveProperty("containsLeiosCert");
    expect(header).not.toHaveProperty("ebAnnouncement");
    expect(header).not.toHaveProperty("protocolVersion");
  });

  it("reads the block body's certificates", () => {
    expect(block.leiosCertificate).toBe(exp.block.bodyShape.leiosCertificate);
    expect(block.perasCertificate).toBe(exp.block.bodyShape.perasCertificate);
  });

  it("parses every top-level transaction in order, with its id", () => {
    expect(block.transactions).toHaveLength(exp.block.txCount);
    expect(block.transactions.map((tx: Parsed) => tx.hash)).toEqual(
      exp.transactions.map((tx: Expected) => tx.id)
    );
  });

  it("keeps the Conway view of witnesses, auxiliary data and invalid transactions", () => {
    expect(block.witnesses).toEqual(block.transactions.map((tx: Parsed) => tx.witnesses));
    expect([...block.auxiliaryDataMap.keys()]).toEqual(
      exp.transactions
        .filter((tx: Expected) => tx.auxiliaryData !== null)
        .map((tx: Expected) => tx.index)
    );
    expect(block.invalidTransactions).toEqual(
      exp.transactions.filter((tx: Expected) => !tx.isValid).map((tx: Expected) => tx.index)
    );
  });

  exp.transactions.forEach((expTx: Expected) => {
    describe(`transaction ${expTx.index} (${expTx.id.slice(0, 8)})`, () => {
      const tx = block.transactions[expTx.index];

      it("reads the body", () => {
        checkBody(tx, expTx);
        expect(tx.fee).toBe(String(expTx.fee));
        expect(outpoints(tx.collaterals)).toEqual(expTx.collateralInputs ?? []);
        expect(tx.totalCollateral).toBe(
          expTx.totalCollateral === undefined ? undefined : String(expTx.totalCollateral)
        );
      });

      it("reads its own witness set, auxiliary data and validity", () => {
        checkWitnesses(tx.witnesses, expTx.witnesses);
        expect(tx.auxiliaryData).toBe(expTx.auxiliaryData);
        expect(tx.isValid).toBe(expTx.isValid);
      });

      (expTx.subTransactions ?? []).forEach((expSub: Expected) => {
        it(`reads sub-transaction ${expSub.subIndex} (${expSub.id.slice(0, 8)}), id from its body bytes as written`, () => {
          expect(expSub.parentTxId).toBe(tx.hash);
          const sub = tx.subTransactions[expSub.subIndex];
          checkBody(sub, expSub);
          expect(sub).not.toHaveProperty("fee");
          checkWitnesses(sub.witnesses, expSub.witnesses);
          expect(sub.auxiliaryData).toBe(expSub.auxiliaryData);
        });
      });

      if (expTx.subTransactions) {
        it("has as many sub-transactions as the body holds", () => {
          expect(tx.subTransactions).toHaveLength(expTx.subTransactions.length);
        });
      }
    });
  });
});

describe("Dijkstra features in the fixtures", () => {
  const firstTx = (name: string) =>
    (dijkstra.parseBlock(loadBlockNode(fixtureNamed(name))) as Parsed).transactions[0];
  const expectedTx = (name: string) => loadExpected(fixtureNamed(name)).transactions[0];

  it("hashes a Plutus V4 witness script with prefix byte 4 (guard-v4-1)", () => {
    const hashes = expectedTx("guard-v4-1").witnesses.plutusV4Scripts.map((s: Expected) => s.hash);
    expect(Object.keys(firstTx("guard-v4-1").witnesses.plutusScriptsV4)).toEqual(hashes);
  });

  it("reads a Plutus V4 reference script, tag 4, with its hash (v4-refscript-1)", () => {
    const [ref] = expectedTx("v4-refscript-1").referenceScripts;
    expect(ref.language).toBe(4);
    expect(firstTx("v4-refscript-1").outputs[ref.output].scriptRef).toEqual({
      type: ScriptType.PLUTUS_V4,
      script: ref.scriptBytes,
      hash: ref.hash,
    });
  });

  it("hashes a native script with a require_guard leaf over its bytes as written (guard-native-1)", () => {
    const [expScript] = expectedTx("guard-native-1").witnesses.nativeScripts;
    const scripts = firstTx("guard-native-1").witnesses.nativeScripts;
    expect(Object.keys(scripts)).toEqual([expScript.hash]);
    expect(scripts[expScript.hash]).toEqual({
      requireGuard: { type: HashType.ADDRESS, hash: diagHex(expScript.script[1][1]) },
    });
  });

  it("reads a guard redeemer as tag 6, GUARD (guard-v4-1)", () => {
    const tags = firstTx("guard-v4-1").witnesses.redeemers.map((r: Parsed) => r.tag);
    expect(tags).toEqual([RedeemerTag.MINT, RedeemerTag.GUARD]);
    expect(
      expectedTx("guard-v4-1").witnesses.redeemers.entries.map((r: Expected) => r.tag)
    ).toEqual([1, 6]);
  });

  it("derives requiredSigners when every guard is a key hash (guard-key-1)", () => {
    expect(firstTx("guard-key-1").requiredSigners).toEqual(
      expectedTx("guard-key-1").guards.map((g: Expected) => g.hash)
    );
  });

  it("keeps only the key-hash guards in requiredSigners (guard-native-1, guard-v4-1)", () => {
    const keyGuards = (name: string) =>
      expectedTx(name)
        .guards.filter((g: Expected) => g.type === "key")
        .map((g: Expected) => g.hash);
    expect(keyGuards("guard-native-1")).toHaveLength(1);
    expect(firstTx("guard-native-1").requiredSigners).toEqual(keyGuards("guard-native-1"));
    expect(keyGuards("guard-v4-1")).toEqual([]);
    expect(firstTx("guard-v4-1").requiredSigners).toEqual([]);
  });

  it("leaves guards and requiredSigners out of a body without key 14 (plain-1)", () => {
    expect(firstTx("plain-1")).not.toHaveProperty("guards");
    expect(firstTx("plain-1")).not.toHaveProperty("requiredSigners");
  });

  it("reads a pool registration with a BLS key (bls-pool-1)", () => {
    const expCert = expectedTx("bls-pool-1").certificates[0];
    expect(expCert.elements).toBe(11);
    expect(firstTx("bls-pool-1").certificates[0]).toEqual({
      type: types.DijkstraTypes.CertificateType.POOL_REG,
      cert: {
        operator: expCert.operator,
        vrfKeyHash: expCert.vrfKeyhash,
        blsKey: {
          publicKey: expCert.blsKey.pubkey,
          proofOfPossession: expCert.blsKey.proofOfPossession,
        },
        pledge: String(expCert.pledge),
        cost: String(expCert.cost),
        margin: expCert.margin,
        rewardAccount: expCert.rewardAccount,
        poolOwners: expCert.owners,
        relays: expect.any(Array),
        poolMetadata: { url: expCert.metadata.url, metadataHash: expCert.metadata.hash },
      },
    });
    expect(firstTx("bls-pool-1").certificates[0].cert.relays).toHaveLength(expCert.relayCount);
  });

  it("reads a stake delegation next to it (bls-pool-1)", () => {
    const [, stakeCred, pool] = expectedTx("bls-pool-1").certificates[1].raw;
    expect(firstTx("bls-pool-1").certificates[1]).toEqual({
      type: types.DijkstraTypes.CertificateType.STAKE_DELEGATION,
      cert: {
        stakeCredential: { type: stakeCred[0], key: diagHex(stakeCred[1]) },
        poolKeyHash: diagHex(pool),
      },
    });
  });

  it.each(["guard-key-1", "subtx-spend-1"])(
    "reads a registration with deposit, type 7 (%s)",
    (name) => {
      const [type, stakeCred, deposit] = expectedTx(name).certificates[0].raw;
      expect(firstTx(name).certificates[0]).toEqual({
        type,
        cert: {
          stakeCredential: { type: stakeCred[0], key: diagHex(stakeCred[1]) },
          deposit: String(deposit),
        },
      });
    }
  );

  it("reads account balance intervals, keys 26 (bounds) and 27 (exact) (interval-1)", () => {
    const exp = expectedTx("interval-1");
    const [[account26, [lower, upper]]] = exp.key26["@map"];
    const [[account27, exact]] = exp.key27["@map"];
    const tx = firstTx("interval-1");
    expect(tx.accountBalanceIntervals).toEqual([
      {
        rewardAccount: diagHex(account26),
        lowerBound: String(lower),
        upperBound: String(upper),
        exactValue: null,
      },
    ]);
    expect(tx.startingAccountBalanceIntervals).toEqual([
      {
        rewardAccount: diagHex(account27),
        lowerBound: null,
        upperBound: null,
        exactValue: String(exact),
      },
    ]);
  });
});

describe("conway block on DijkstraNet (conway-1)", () => {
  const fx = fixtureNamed("conway-1");
  const exp = loadExpected(fx);

  it("still parses with the conway parser, with the ids and header the chain has", () => {
    const block = conway.parseBlock(loadBlockNode(fx));
    expect(block.header.body.hash).toBe(exp.block.hash);
    expect(block.header.body.protocolVersion).toEqual([
      exp.block.headerVersionInfo.highestSupportedMajor,
      exp.block.headerVersionInfo.softwareTag,
    ]);
    expect(block.transactions.map((tx) => tx.hash)).toEqual(
      exp.transactions.map((tx: Expected) => tx.id)
    );
    const cert = block.transactions[0].certificates![0] as Parsed;
    expect(exp.transactions[0].certificates[0].elements).toBe(10);
    expect(cert.cert.pledge).toBe(String(exp.transactions[0].certificates[0].pledge));
    expect(cert.cert).not.toHaveProperty("blsKey");
  });

  it("is rejected by the dijkstra parser, which reads a 2-element block", () => {
    expect(() => dijkstra.parseBlock(loadBlockNode(fx))).toThrow(
      "Expected a Dijkstra block of 2 elements, got 5"
    );
  });
});

// Hand-built CBOR: shapes no DijkstraNet block has. Each is assembled from a real fixture's
// items as written plus the values the test states, which are the expected values.

const emptyBlock = loadBlockNode(fixtureNamed("empty-1"));
const emptyExpected = loadExpected(fixtureNamed("empty-1"));
const headerBodyItems = emptyBlock.at(0)!.at(0)!.items!;
const kesSignature = emptyBlock.at(0)!.at(1)!;

const headerWith = (bodyItems: Array<unknown>) => build([bodyItems, raw(kesSignature)]);

const plainBlock = loadBlockNode(fixtureNamed("plain-1"));
const plainExpected = loadExpected(fixtureNamed("plain-1"));
const [plainBody, plainWitnesses, plainAux] = plainBlock.at(1)!.at(0)!.items![0].items!;

const blockWith = (transactions: Array<unknown>, leios: unknown = null, peras: unknown = null) =>
  build([raw(plainBlock.at(0)!), [transactions, leios, peras]]);

const bytes = (byte: number, length: number) => new Uint8Array(length).fill(byte);
const hexOf = (byte: number, length: number) => byte.toString(16).padStart(2, "0").repeat(length);

// one input, one output and a fee unless `fee` is false; `fields` follow or override them
const body = (fields: Array<[number, unknown]> = [], fee: boolean = true) =>
  new Map<number, unknown>([
    [0, [[bytes(0x11, 32), 0]]],
    [1, [[bytes(0x61, 29), 2000000]]],
    ...(fee ? ([[2, 170000]] as Array<[number, unknown]>) : []),
    ...fields,
  ]);

const subTransaction = (fields: Array<[number, unknown]>) => [body(fields, false), new Map(), null];

describe("header body length (hand-built headers)", () => {
  const ebHash = bytes(0xeb, 32);

  it("reads containsLeiosCert and ebAnnouncement from a 12-element header (hand-built)", () => {
    const header = dijkstra.parseHeader(
      headerWith([...headerBodyItems.map(raw), true, [ebHash, 4096]])
    );
    expect(header.body.blockHeight).toBe(emptyExpected.block.blockNo);
    expect(header.body.highestSupportedMajor).toBe(
      emptyExpected.block.headerVersionInfo.highestSupportedMajor
    );
    expect(header.body.softwareTag).toBe(emptyExpected.block.headerVersionInfo.softwareTag);
    expect(header.body.containsLeiosCert).toBe(true);
    expect(header.body.ebAnnouncement).toEqual({ hash: hexOf(0xeb, 32), size: 4096 });
  });

  it("reads a nil eb announcement as null, distinct from absent (hand-built 12-element header)", () => {
    const header = dijkstra.parseHeader(headerWith([...headerBodyItems.map(raw), false, null]));
    expect(header.body.containsLeiosCert).toBe(false);
    expect(header.body).toHaveProperty("ebAnnouncement", null);
  });

  it("throws on a 9-element header body (hand-built)", () => {
    expect(() => dijkstra.parseHeader(headerWith(headerBodyItems.slice(0, 9).map(raw)))).toThrow(
      "Expected a header body of 10 or 12 elements, got 9"
    );
  });

  it("throws on an 11-element header body (hand-built)", () => {
    expect(() => dijkstra.parseHeader(headerWith([...headerBodyItems.map(raw), true]))).toThrow(
      "Expected a header body of 10 or 12 elements, got 11"
    );
  });

  it("throws on a 13-element header body (hand-built)", () => {
    expect(() =>
      dijkstra.parseHeader(headerWith([...headerBodyItems.map(raw), true, null, 0]))
    ).toThrow("Expected a header body of 10 or 12 elements, got 13");
  });
});

describe("block body (hand-built blocks)", () => {
  const plainTx = [raw(plainBody), raw(plainWitnesses), raw(plainAux)];

  it("reads a Leios certificate and a Peras certificate (hand-built)", () => {
    const block = dijkstra.parseBlock(
      blockWith([], [bytes(0x0f, 4), bytes(0x5a, 48)], bytes(0xce, 10))
    );
    expect(block.leiosCertificate).toEqual({ signers: hexOf(0x0f, 4), signature: hexOf(0x5a, 48) });
    expect(block.perasCertificate).toBe(hexOf(0xce, 10));
  });

  it("reads is_valid false into the transaction and invalidTransactions (invalid-1, hand-built: CDDL only)", () => {
    const block = dijkstra.parseBlock(
      blockWith([
        [...plainTx, true],
        [...plainTx, false],
      ])
    );
    expect(block.transactions.map((tx) => tx.isValid)).toEqual([true, false]);
    expect(block.invalidTransactions).toEqual([1]);
    expect(block.transactions[1].hash).toBe(plainExpected.transactions[0].id);
  });

  it("indexes auxiliary data by transaction (hand-built)", () => {
    const aux = new Map([[674, "hi"]]);
    const block = dijkstra.parseBlock(
      blockWith([
        [...plainTx, true],
        [raw(plainBody), new Map(), aux, true],
      ])
    );
    expect([...block.auxiliaryDataMap.keys()]).toEqual([1]);
    expect(block.transactions[1].auxiliaryData).toEqual({ metadata: [{ label: 674, data: "hi" }] });
    expect(block.auxiliaryDataMap.get(1)).toBe(block.transactions[1].auxiliaryData);
  });

  it("throws on a block body that is not 3 elements (hand-built)", () => {
    const header = raw(plainBlock.at(0)!);
    expect(() => dijkstra.parseBlock(build([header, [[], null]]))).toThrow(
      "Expected a Dijkstra block body of 3 elements, got 2"
    );
    expect(() => dijkstra.parseBlock(build([header, [[], null, null, null]]))).toThrow(
      "Expected a Dijkstra block body of 3 elements, got 4"
    );
  });

  it("throws on a Leios certificate that is not [signers, signature] (hand-built)", () => {
    expect(() => dijkstra.parseBlock(blockWith([], [bytes(0x0f, 4)]))).toThrow(
      "Expected a Leios certificate of 2 elements, got 1"
    );
  });

  it("throws on a block transaction without the is_valid flag (hand-built)", () => {
    expect(() => dijkstra.parseBlock(blockWith([plainTx]))).toThrow(
      "Expected a block transaction of 4 elements, got 3"
    );
  });

  it("throws on a block transaction with the flag in the Conway position (hand-built)", () => {
    expect(() =>
      dijkstra.parseBlock(blockWith([[raw(plainBody), raw(plainWitnesses), true, null]]))
    ).toThrow();
  });
});

describe("standalone transaction (built from plain-1's items)", () => {
  const expectedId = plainExpected.transactions[0].id;

  it("reads the 3-element form [body, witness_set, aux / nil]", () => {
    const tx = dijkstra.parseStandaloneTransaction(
      build([raw(plainBody), raw(plainWitnesses), raw(plainAux)])
    );
    expect(tx.hash).toBe(expectedId);
    expect(Object.keys(tx.witnesses.vKeyWitnesses!)).toHaveLength(
      plainExpected.transactions[0].witnesses.vkeyWitnessCount
    );
    expect(tx.auxiliaryData).toBeNull();
    expect(tx.isValid).toBe(true);
  });

  it("reads the 4-element form with true third", () => {
    const tx = dijkstra.parseStandaloneTransaction(
      build([raw(plainBody), raw(plainWitnesses), true, raw(plainAux)])
    );
    expect(tx.hash).toBe(expectedId);
    expect(tx.auxiliaryData).toBeNull();
    expect(tx.isValid).toBe(true);
  });

  it("throws on the 4-element form with false third", () => {
    expect(() =>
      dijkstra.parseStandaloneTransaction(build([raw(plainBody), raw(plainWitnesses), false, null]))
    ).toThrow("Expected a transaction of 3 elements, or of 4 with is_valid last or true third");
  });

  it.each([true, false])("reads the block form, flag last: %s", (isValid) => {
    const aux = new Map([[674, "hi"]]);
    const tx = dijkstra.parseStandaloneTransaction(
      build([raw(plainBody), raw(plainWitnesses), aux, isValid])
    );
    expect(tx.hash).toBe(expectedId);
    expect(tx.auxiliaryData).toEqual({ metadata: [{ label: 674, data: "hi" }] });
    expect(tx.isValid).toBe(isValid);
  });
});

describe("transaction body (hand-built)", () => {
  it("reads guards written as plain key hashes, and derives requiredSigners", () => {
    const tx = dijkstra.parseTransaction(build(body([[14, [bytes(0xaa, 28), bytes(0xbb, 28)]]])));
    expect(tx.guards).toEqual([
      { type: HashType.ADDRESS, hash: hexOf(0xaa, 28) },
      { type: HashType.ADDRESS, hash: hexOf(0xbb, 28) },
    ]);
    expect(tx.requiredSigners).toEqual([hexOf(0xaa, 28), hexOf(0xbb, 28)]);
  });

  it("throws on guards that mix plain key hashes and credentials", () => {
    expect(() =>
      dijkstra.parseTransaction(build(body([[14, [bytes(0xaa, 28), [1, bytes(0xcc, 28)]]]])))
    ).toThrow("Guards mix plain key hashes and credentials");
    expect(() =>
      dijkstra.parseTransaction(build(body([[14, [[1, bytes(0xcc, 28)], bytes(0xaa, 28)]]])))
    ).toThrow("Guards mix plain key hashes and credentials");
  });

  it("throws on a guard credential of type 2", () => {
    expect(() => dijkstra.parseTransaction(build(body([[14, [[2, bytes(0xcc, 28)]]]])))).toThrow(
      "Unknown credential type 2"
    );
  });

  it("keeps credential guards in written order, tag 258 or not", () => {
    const written = [
      [1, bytes(0xcc, 28)],
      [0, bytes(0xaa, 28)],
    ];
    const expected = [
      { type: HashType.SCRIPT, hash: hexOf(0xcc, 28) },
      { type: HashType.ADDRESS, hash: hexOf(0xaa, 28) },
    ];
    expect(dijkstra.parseTransaction(build(body([[14, written]]))).guards).toEqual(expected);
    expect(
      dijkstra.parseTransaction(build(body([[14, new CborTag(written, 258)]]))).guards
    ).toEqual(expected);
  });

  it("reads a required top-level guard with a datum", () => {
    const tx = dijkstra.parseTransaction(
      build(body([[24, new Map([[[1, bytes(0xcc, 28)], 42]])]]))
    );
    expect(tx.requiredTopLevelGuards).toEqual([
      { type: HashType.SCRIPT, hash: hexOf(0xcc, 28), datum: "182a" },
    ]);
  });

  it("reads an interval with only an upper bound", () => {
    const account = bytes(0xe0, 29);
    const tx = dijkstra.parseTransaction(build(body([[26, new Map([[account, [null, 5]]])]])));
    expect(tx.accountBalanceIntervals).toEqual([
      { rewardAccount: hexOf(0xe0, 29), lowerBound: null, upperBound: "5", exactValue: null },
    ]);
  });

  it("reads a pool registration whose BLS key is nil as null", () => {
    const cert = [
      3,
      bytes(0x01, 28),
      bytes(0x02, 32),
      null,
      0,
      340000000,
      new CborTag([1, 100], 30),
      bytes(0xe0, 29),
      [bytes(0x03, 28)],
      [],
      null,
    ];
    const [parsed] = dijkstra.parseTransaction(build(body([[4, [cert]]]))).certificates! as Parsed;
    expect(parsed.cert.blsKey).toBeNull();
    expect(parsed.cert.pledge).toBe("0");
    expect(parsed.cert.cost).toBe("340000000");
    expect(parsed.cert.margin).toEqual([1, 100]);
  });

  it("reads parameter keys 34 to 56 and the Plutus V4 cost model (param-update-1, hand-built: CDDL only)", () => {
    const update = new Map<number, unknown>([
      [18, new Map([[3, [100788, 420, -900]]])],
      [34, 1048576],
      [35, 204800],
      [36, 25600],
      [37, new CborTag([6, 5], 30)],
      [38, null],
      [39, new CborTag([3, 200], 30)],
      [40, 1000],
      [41, 4000],
      [42, 7000],
      [43, 900],
      [44, new CborTag([3, 4], 30)],
      [45, 40000],
      [46, 260000],
      [47, [720000000, 200000000000]],
      [48, 1048576],
      [49, 90],
      [50, new CborTag([1, 2], 30)],
      [51, 15],
      [52, 800],
      [53, 7],
      [54, new CborTag([1, 20], 30)],
      [55, 13],
      [56, 17],
    ]);
    const proposal = [
      100000000000,
      bytes(0xe0, 29),
      [0, null, update, null],
      ["https://a", bytes(0, 32)],
    ];
    const tx = dijkstra.parseTransaction(build(body([[20, [proposal]]])));
    const action = tx.proposalProcedures![0].govAction as Parsed;
    expect(action.action.protocolParamUpdate).toEqual({
      costMdls: {
        plutusV1: undefined,
        plutusV2: undefined,
        plutusV3: undefined,
        plutusV4: [100788, 420, -900],
      },
      maxRefScriptSizePerBlock: 1048576,
      maxRefScriptSizePerTx: 204800,
      refScriptCostStride: 25600,
      refScriptCostMultiplier: 1.2,
      maxPledgeLeverage: null,
      minPoolMargin: 0.015,
      leiosAnnouncementPeriodLength: 1000,
      leiosVotePeriodLength: 4000,
      leiosDiffusionPeriodLength: 7000,
      leiosCommitteeSize: 900,
      leiosQuorumStakeThreshold: 0.75,
      maxEndorserBlockReferencesSize: 40000,
      maxEndorserBlockTxsSize: 260000,
      maxEndorserBlockExecutionUnits: { mem: 720000000, steps: 200000000000 },
      maxRefScriptSizePerEndorserBlock: 1048576,
      perasMinCandidateBlockAge: 90,
      perasHealingFactor: 0.5,
      perasCertBoost: 15,
      perasTargetCommitteeSize: 800,
      perasBootstrapRound: 7,
      perasQuorumThresholdSafetyMargin: 0.05,
      refInputsCostPerMultiAssetByte: "13",
      refInputsCostPerDatumByte: "17",
    });
  });

  it("reads maxPledgeLeverage as a rational and perasBootstrapRound as nil (param-update-1, hand-built: CDDL only)", () => {
    const update = new Map<number, unknown>([
      [38, new CborTag([20, 1], 30)],
      [53, null],
    ]);
    const proposal = [0, bytes(0xe0, 29), [0, null, update, null], ["https://a", bytes(0, 32)]];
    const action = dijkstra.parseTransaction(build(body([[20, [proposal]]]))).proposalProcedures![0]
      .govAction as Parsed;
    expect(action.action.protocolParamUpdate).toEqual({
      maxPledgeLeverage: 20,
      perasBootstrapRound: null,
    });
  });

  it("throws on certificate type 0", () => {
    expect(() =>
      dijkstra.parseTransaction(build(body([[4, [[0, [0, bytes(0xaa, 28)]]]]])))
    ).toThrow("Certificate types 0 and 1 are not allowed in Dijkstra");
  });

  it("throws on certificate type 1", () => {
    expect(() =>
      dijkstra.parseTransaction(build(body([[4, [[1, [0, bytes(0xaa, 28)]]]]])))
    ).toThrow("Certificate types 0 and 1 are not allowed in Dijkstra");
  });

  it("throws on a pool registration of 12 elements", () => {
    const cert = [
      3,
      bytes(1, 28),
      bytes(2, 32),
      null,
      null,
      0,
      0,
      new CborTag([0, 1], 30),
      bytes(0xe0, 29),
      [],
      [],
      null,
    ];
    expect(() => dijkstra.parseTransaction(build(body([[4, [cert]]])))).toThrow(
      "Expected a pool registration of 10 or 11 elements"
    );
  });

  it("throws on an unknown body key, 28", () => {
    expect(() => dijkstra.parseTransaction(build(body([[28, 0]])))).toThrow(
      "Unknown transaction field"
    );
  });
});

describe("sub-transaction body (hand-built)", () => {
  it("parses a sub-transaction with no fee, its id from the sub-body bytes", () => {
    const [sub] = dijkstra.parseTransaction(
      build(body([[23, [subTransaction([[25, new Map([[bytes(0xe0, 29), 5]])]])]]]))
    ).subTransactions!;
    expect(sub).not.toHaveProperty("fee");
    expect(sub.directDeposits).toEqual([{ rewardAccount: hexOf(0xe0, 29), amount: "5" }]);
    expect(sub.witnesses).toEqual({});
    expect(sub.auxiliaryData).toBeNull();
  });

  it.each<[number, string, unknown]>([
    [2, "a fee", 170000],
    [13, "collateral inputs", [[bytes(0x11, 32), 1]]],
    [16, "a collateral return", [bytes(0x61, 29), 1000000]],
    [17, "total collateral", 1000000],
    [23, "nested sub-transactions", [[body([], false), new Map(), null]]],
    [27, "starting balance intervals", new Map([[bytes(0xe0, 29), 0]])],
  ])("throws on key %i, %s", (key, _description, value) => {
    expect(() =>
      dijkstra.parseTransaction(build(body([[23, [subTransaction([[key, value]])]]])))
    ).toThrow(`Transaction field ${key} is not allowed in a sub-transaction`);
    expect(() => dijkstra.parseSubTransactionBody(build(body([[key, value]], false)))).toThrow(
      `Transaction field ${key} is not allowed in a sub-transaction`
    );
  });

  it("throws on a sub-transaction of 4 elements", () => {
    expect(() =>
      dijkstra.parseTransaction(build(body([[23, [[body([], false), new Map(), null, true]]]])))
    ).toThrow("Expected a sub-transaction of 3 elements, got 4");
  });
});

describe("witness set and auxiliary data (hand-built)", () => {
  const datum = 42;

  it("throws on array-form redeemers", () => {
    expect(() => dijkstra.parseWitnessMap(build(new Map([[5, [[0, 0, datum, [1, 2]]]]])))).toThrow(
      "Array-form redeemers are not allowed in Dijkstra"
    );
  });

  it("reads map-form redeemers with tag 6", () => {
    const witnesses = dijkstra.parseWitnessMap(
      build(
        new Map([
          [
            5,
            new Map([
              [
                [6, 1],
                [datum, [3, 4]],
              ],
            ]),
          ],
        ])
      )
    );
    expect(witnesses.redeemers).toEqual([
      { index: 1, tag: RedeemerTag.GUARD, plutusData: "182a", exUnits: { mem: 3, steps: 4 } },
    ]);
  });

  it("throws on an unknown redeemer tag, 7", () => {
    expect(() =>
      dijkstra.parseWitnessMap(
        build(
          new Map([
            [
              5,
              new Map([
                [
                  [7, 0],
                  [datum, [1, 1]],
                ],
              ]),
            ],
          ])
        )
      )
    ).toThrow("unknown redeemer tag");
  });

  it("reads Plutus V4 scripts and require_guard native scripts in auxiliary data", () => {
    const aux = new CborTag(
      new Map<number, unknown>([
        [1, [[6, [1, bytes(0xcc, 28)]]]],
        [5, [new Uint8Array([0x01, 0x02])]],
      ]),
      259
    );
    expect(dijkstra.parseAuxiliaryData(build(aux))).toEqual({
      nativeScripts: [{ requireGuard: { type: HashType.SCRIPT, hash: hexOf(0xcc, 28) } }],
      plutusScriptsV4: ["0102"],
    });
  });

  it("leaves the conway parser throwing on native script type 6 (guard-native-1's witness set)", () => {
    const witnessSet = loadBlockNode(fixtureNamed("guard-native-1")).at(1)!.at(0)!.at(0)!.at(1)!;
    expect(() => conway.parseWitnessMap(witnessSet)).toThrow("Error parsing Native Script");
    expect(() => dijkstra.parseWitnessMap(witnessSet)).not.toThrow();
  });
});

describe("enums the Dijkstra types share with Conway", () => {
  it("are the Conway enum objects", () => {
    expect(types.DijkstraTypes.HashType).toBe(types.ConwayTypes.HashType);
    expect(types.DijkstraTypes.DRepDelegType).toBe(types.ConwayTypes.DRepDelegType);
    expect(types.DijkstraTypes.VoteType).toBe(types.ConwayTypes.VoteType);
    expect(types.DijkstraTypes.GovActionType).toBe(types.ConwayTypes.GovActionType);
    expect(types.DijkstraTypes.VoterType).toBe(types.ConwayTypes.VoterType);
  });

  it("extend Conway's script types and redeemer tags by one member each", () => {
    expect({ ...types.DijkstraTypes.ScriptType }).toEqual({
      ...types.ConwayTypes.ScriptType,
      PLUTUS_V4: 4,
      4: "PLUTUS_V4",
    });
    expect({ ...types.DijkstraTypes.RedeemerTag }).toEqual({
      ...types.ConwayTypes.RedeemerTag,
      GUARD: 6,
      6: "GUARD",
    });
  });
});
