import { createHash, verify, X509Certificate } from 'node:crypto';
import type { DiplomaDocumentError } from '@zk-credential/core/src/application/index.js';
import forge from 'node-forge';

const BYTE_RANGE = /\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g;
const MESSAGE_DIGEST_OID = '1.2.840.113549.1.9.4';

type Asn1 = forge.asn1.Asn1;

const child = (node: Asn1, index: number): Asn1 => {
  const found = (node.value as Asn1[])[index];
  if (!found) throw new TypeError('Malformed PKCS#7 structure');
  return found;
};

/** Verifies the detached PKCS#7 signature against the pinned certificate only. */
const verifyPkcs7 = (der: Buffer, content: Buffer, certificatePem: string): boolean => {
  const contentInfo = forge.asn1.fromDer(der.toString('binary'), { parseAllBytes: false } as never);
  const signedData = child(child(contentInfo, 1), 0);
  const signerInfos = (signedData.value as Asn1[]).at(-1) as Asn1;
  const signerInfo = child(signerInfos, 0);
  const attributes = child(signerInfo, 3);
  const digestAttribute = (attributes.value as Asn1[]).find(
    (attribute) => forge.asn1.derToOid(child(attribute, 0).value as string) === MESSAGE_DIGEST_OID,
  );
  if (!digestAttribute) return false;
  const digest = Buffer.from(child(child(digestAttribute, 1), 0).value as string, 'binary');
  if (!digest.equals(createHash('sha256').update(content).digest())) return false;
  // The signature covers the attributes re-encoded as a universal SET.
  const set = forge.asn1.create(forge.asn1.Class.UNIVERSAL, forge.asn1.Type.SET, true, attributes.value as Asn1[]);
  return verify(
    'sha256',
    Buffer.from(forge.asn1.toDer(set).getBytes(), 'binary'),
    new X509Certificate(certificatePem).publicKey,
    Buffer.from(child(signerInfo, 5).value as string, 'binary'),
  );
};

/** Returns `undefined` when the whole file is signed by the certificate. */
export const checkPdfSignature = (pdf: Buffer, certificatePem: string): DiplomaDocumentError | undefined => {
  const ranges = [...pdf.toString('latin1').matchAll(BYTE_RANGE)];
  const [range] = ranges;
  if (!range) return 'PDF_NOT_SIGNED';
  const [start = -1, firstLength = 0, secondStart = 0, secondLength = 0] = range.slice(1).map(Number);
  const gap = pdf.subarray(firstLength, secondStart).toString('latin1');
  // Anything appended or a second signature means the file changed after the university signed it.
  if (ranges.length !== 1 || start !== 0 || secondStart + secondLength !== pdf.length || !/^<[0-9a-fA-F]+>$/.test(gap)) {
    return 'PDF_MODIFIED';
  }
  const content = Buffer.concat([pdf.subarray(0, firstLength), pdf.subarray(secondStart)]);
  try {
    return verifyPkcs7(Buffer.from(gap.slice(1, -1), 'hex'), content, certificatePem) ? undefined : 'PDF_SIGNATURE_INVALID';
  } catch {
    return 'PDF_SIGNATURE_INVALID';
  }
};
