import { CborNode } from "@stricahq/cbors";
import { Header } from "../../types/dijkstraTypes";
import { bytes, encoded, hex, isNil, items, num } from "../../utils/node";
import * as utils from "../../utils/utils";
import { bool } from "./node";

/**
 * A header body has 12 elements, or 10 on a node without Leios, which leaves out the last two.
 * The block hash follows that length: with 12 it covers the header body's bytes and then the KES
 * signature without its CBOR length prefix, with 10 the whole header.
 */
export const parseHeader = (header: CborNode): Header => {
  const [headerBody, kesSignature] = items(header);
  const body = items(headerBody);
  if (body.length !== 10 && body.length !== 12) {
    throw new Error(`Expected a header body of 10 or 12 elements, got ${body.length}`);
  }
  const vrfResult = items(body[5]);
  const operationalCert = items(body[8]);
  const [highestSupportedMajor, softwareTag] = items(body[9]);
  const headerHash = utils.createHash32(
    body.length === 12
      ? utils.concatBytes(encoded(headerBody), bytes(kesSignature))
      : encoded(header)
  );

  const result: Header = {
    kesSignature: hex(kesSignature),
    body: {
      hash: headerHash,
      blockHeight: num(body[0]),
      slot: num(body[1]),
      prevHash: isNil(body[2]) ? null : hex(body[2]),
      issuerVKey: hex(body[3]),
      vrfVKey: hex(body[4]),
      vrfResult: [hex(vrfResult[0]), hex(vrfResult[1])],
      bodySize: num(body[6]),
      blockBodyHash: hex(body[7]),
      operationalCert: {
        hotVKey: hex(operationalCert[0]),
        sequenceNumber: num(operationalCert[1]),
        kesPeriod: num(operationalCert[2]),
        sigma: hex(operationalCert[3]),
      },
      highestSupportedMajor: num(highestSupportedMajor),
      softwareTag: num(softwareTag),
    },
  };
  if (body.length === 12) {
    result.body.containsLeiosCert = bool(body[10]);
    if (isNil(body[11])) {
      result.body.ebAnnouncement = null;
    } else {
      const [ebHash, ebSize] = items(body[11]);
      result.body.ebAnnouncement = { hash: hex(ebHash), size: num(ebSize) };
    }
  }
  return result;
};

export default parseHeader;
