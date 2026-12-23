import { pdflibAddPlaceholder } from '@signpdf/placeholder-pdf-lib';
import { P12Signer } from '@signpdf/signer-p12';
import { SignPdf } from '@signpdf/signpdf';
import type { DiplomaDocument, DiplomaPublisher } from '@zk-credential/core/src/application/index.js';
import type { Issuer, SignedCredential } from '@zk-credential/core/src/domain/index.js';
import { err, ok } from '@zk-credential/shared/src/index.js';
import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, type PDFRawStream, rgb, StandardFonts } from 'pdf-lib';
import { readCertificateIssuerKey } from './certificate.js';
import { checkPdfSignature } from './pdf-signature.js';

const ATTACHMENT_NAME = 'credential.json';
const PAGE: [number, number] = [842, 595]; // A4 landscape

const formatDate = (isoDate: string): string =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${isoDate}T00:00:00Z`));

const draw = async (document: PDFDocument, { credential }: SignedCredential, issuer: Issuer): Promise<void> => {
  const page = document.addPage(PAGE);
  const regular = await document.embedFont(StandardFonts.TimesRoman);
  const bold = await document.embedFont(StandardFonts.TimesRomanBold);
  const ink = rgb(0.08, 0.13, 0.25);
  const center = (text: string, y: number, size: number, font = regular) => {
    // Shrink long names so they stay inside the frame.
    const fitted = Math.min(size, (size * 720) / font.widthOfTextAtSize(text, size));
    page.drawText(text, { x: (PAGE[0] - font.widthOfTextAtSize(text, fitted)) / 2, y, size: fitted, font, color: ink });
  };
  page.drawRectangle({ x: 24, y: 24, width: 794, height: 547, borderColor: ink, borderWidth: 3 });
  page.drawRectangle({ x: 32, y: 32, width: 778, height: 531, borderColor: ink, borderWidth: 0.8 });
  center(issuer.name.toUpperCase(), 500, 24, bold);
  center('IJAZAH', 450, 36, bold);
  center('Diberikan kepada', 405, 14);
  center(credential.fullName, 365, 30, bold);
  center(`Nomor Induk Mahasiswa: ${credential.studentNumber}`, 335, 13);
  center('telah menyelesaikan pendidikan dan berhak menyandang gelar', 295, 14);
  center(credential.degree, 265, 22, bold);
  center(`Tanggal kelulusan: ${formatDate(credential.graduationDate)}`, 225, 13);
  center(`Indeks Prestasi Kumulatif (IPK): ${(credential.gpa / 100).toFixed(2)}`, 205, 13);
  center(`Ditandatangani secara digital oleh ${issuer.name}`, 110, 12, bold);
  center(`ID Kredensial: ${credential.id}`, 60, 9);
};

/** Verification only needs the public certificate. */
export const createDiplomaReader = (certificatePem: string): DiplomaDocument => ({
  certificateIssuerKey: readCertificateIssuerKey(certificatePem),
  async inspect(pdf) {
    const failure = checkPdfSignature(Buffer.from(pdf), certificatePem);
    if (failure) return err(failure);
    try {
      const document = await PDFDocument.load(pdf, { updateMetadata: false });
      const files = document.catalog
        .lookup(PDFName.of('Names'), PDFDict)
        .lookup(PDFName.of('EmbeddedFiles'), PDFDict)
        .lookup(PDFName.of('Names'), PDFArray);
      const stream = files.lookup(1, PDFDict).lookup(PDFName.of('EF'), PDFDict).lookup(PDFName.of('F')) as PDFRawStream;
      const signed = JSON.parse(Buffer.from(decodePDFRawStream(stream).decode()).toString('utf8')) as SignedCredential;
      if (!(signed?.credential && signed.signature)) return err('CREDENTIAL_ATTACHMENT_INVALID');
      return ok({ signed, certificateIssuerKey: readCertificateIssuerKey(certificatePem) });
    } catch {
      return err('CREDENTIAL_ATTACHMENT_INVALID');
    }
  },
});

export const createDiplomaPublisher = (p12: Buffer, certificatePem: string): DiplomaPublisher => ({
  ...createDiplomaReader(certificatePem),
  async render(signed, issuer) {
    const document = await PDFDocument.create();
    await draw(document, signed, issuer);
    document.setTitle(`Ijazah ${signed.credential.fullName}`);
    document.setAuthor(issuer.name);
    await document.attach(Buffer.from(JSON.stringify(signed)), ATTACHMENT_NAME, { mimeType: 'application/json' });
    const signingTime = new Date();
    pdflibAddPlaceholder({
      pdfDoc: document,
      reason: 'Penerbitan ijazah digital',
      contactInfo: issuer.id,
      name: issuer.name,
      location: 'Indonesia',
      signingTime,
      signatureLength: 8192,
    });
    const unsigned = Buffer.from(await document.save({ useObjectStreams: false }));
    return new SignPdf().sign(unsigned, new P12Signer(p12, { passphrase: '' }), signingTime);
  },
});
