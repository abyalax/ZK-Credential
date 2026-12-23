import { X509Certificate } from 'node:crypto';
import forge from 'node-forge';

const ISSUER_KEY_URI = 'urn:zk-credential:issuer-key:';
const VALIDITY_YEARS = 10;

export interface UniversityCertificate {
  /** PKCS#12 bundle holding the private key; keep it secret. */
  readonly p12: Buffer;
  /** Public certificate, to be published to verifiers. */
  readonly certificatePem: string;
}

/**
 * Creates a self-signed university certificate that declares the issuer's EdDSA public key,
 * binding the PDF signing identity to the key the circuit trusts.
 */
export const createUniversityCertificate = (name: string, issuerPublicKey: string): UniversityCertificate => {
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const certificate = forge.pki.createCertificate();
  certificate.publicKey = keys.publicKey;
  certificate.serialNumber = `01${forge.util.bytesToHex(forge.random.getBytesSync(15))}`;
  certificate.validity.notBefore = new Date();
  certificate.validity.notAfter = new Date();
  certificate.validity.notAfter.setFullYear(certificate.validity.notBefore.getFullYear() + VALIDITY_YEARS);
  const subject = [
    { name: 'commonName', value: name, valueTagClass: forge.asn1.Type.UTF8 as number },
    { name: 'organizationName', value: name, valueTagClass: forge.asn1.Type.UTF8 as number },
  ] as forge.pki.CertificateField[];
  certificate.setSubject(subject);
  certificate.setIssuer(subject);
  certificate.setExtensions([
    { name: 'basicConstraints', cA: false },
    { name: 'keyUsage', digitalSignature: true, nonRepudiation: true },
    { name: 'subjectAltName', altNames: [{ type: 6, value: `${ISSUER_KEY_URI}${issuerPublicKey}` }] },
  ]);
  certificate.sign(keys.privateKey, forge.md.sha256.create());
  const p12 = forge.pkcs12.toPkcs12Asn1(keys.privateKey, [certificate], '', { algorithm: '3des' });
  return {
    p12: Buffer.from(forge.asn1.toDer(p12).getBytes(), 'binary'),
    certificatePem: forge.pki.certificateToPem(certificate),
  };
};

export const readCertificateIssuerKey = (certificatePem: string): string | undefined =>
  new X509Certificate(certificatePem).subjectAltName
    ?.split(', ')
    .find((name) => name.startsWith(`URI:${ISSUER_KEY_URI}`))
    ?.slice(`URI:${ISSUER_KEY_URI}`.length);
