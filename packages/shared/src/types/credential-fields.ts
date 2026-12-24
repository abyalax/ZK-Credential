/** Plain credential fields shared by the domain draft, the HTTP view and the web client. GPA is scaled by 100 (350 = 3.50). */
export interface CredentialFields {
  readonly id: string;
  readonly issuerId: string;
  readonly holderPublicKey: string;
  readonly studentNumber: string;
  readonly fullName: string;
  readonly degree: string;
  readonly graduationDate: string;
  /** Scaled by 100 (350 = 3.50). */
  readonly gpa: number;
  /** Epoch milliseconds. */
  readonly issuedAt: number;
}
