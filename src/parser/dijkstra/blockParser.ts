import { CborNode } from "@stricahq/cbors";
import { parseTransaction } from "./transactionBodyParser";
import parseHeader from "./headerParser";
import {
  DijkstraBlock,
  AuxiliaryData,
  BlockTransaction,
  InvalidTransaction,
  LeiosCertificate,
  Witnesses,
} from "../../types/dijkstraTypes";
import { hex, isNil, items } from "../../utils/node";
import parseWitnessMap from "./witnessesParser";
import { parseAuxiliaryData } from "./auxiliaryDataParser";
import { bool } from "./node";

const parseBlockTransaction = (trx: CborNode): BlockTransaction => {
  const fields = items(trx);
  if (fields.length !== 4) {
    throw new Error(`Expected a block transaction of 4 elements, got ${fields.length}`);
  }
  const [body, witnessSet, auxiliaryData, isValid] = fields;
  return {
    ...parseTransaction(body),
    witnesses: parseWitnessMap(witnessSet),
    auxiliaryData: isNil(auxiliaryData) ? null : parseAuxiliaryData(auxiliaryData),
    isValid: bool(isValid),
  };
};

const parseLeiosCertificate = (certificate: CborNode): LeiosCertificate => {
  const fields = items(certificate);
  if (fields.length !== 2) {
    throw new Error(`Expected a Leios certificate of 2 elements, got ${fields.length}`);
  }
  const [signers, signature] = fields;
  return {
    signers: hex(signers),
    signature: hex(signature),
  };
};

export const parseBlock = (input: CborNode): DijkstraBlock => {
  // [header, [transactions, leios_certificate / nil, peras_certificate / nil]]
  const block = items(input);
  if (block.length !== 2) {
    throw new Error(`Expected a Dijkstra block of 2 elements, got ${block.length}`);
  }
  const header = parseHeader(block[0]);
  const blockBody = items(block[1]);
  if (blockBody.length !== 3) {
    throw new Error(`Expected a Dijkstra block body of 3 elements, got ${blockBody.length}`);
  }
  const [blockTransactions, leiosCertificate, perasCertificate] = blockBody;

  const transactions: Array<BlockTransaction> = [];
  for (const trx of items(blockTransactions)) {
    transactions.push(parseBlockTransaction(trx));
  }

  // the view a Conway block gives, over the same top-level transactions
  const witnesses: Array<Witnesses> = [];
  const auxiliaryDataMap: Map<number, AuxiliaryData> = new Map();
  const invalidTransactions: Array<InvalidTransaction> = [];
  transactions.forEach((transaction, index) => {
    witnesses.push(transaction.witnesses);
    if (transaction.auxiliaryData) {
      auxiliaryDataMap.set(index, transaction.auxiliaryData);
    }
    if (!transaction.isValid) {
      invalidTransactions.push(index);
    }
  });

  return {
    header,
    transactions,
    leiosCertificate: isNil(leiosCertificate) ? null : parseLeiosCertificate(leiosCertificate),
    perasCertificate: isNil(perasCertificate) ? null : hex(perasCertificate),
    witnesses,
    auxiliaryDataMap,
    invalidTransactions,
  };
};

export default parseBlock;
