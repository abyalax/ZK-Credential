/** Plain credential fields shared by the domain draft, the HTTP view and the web client. */
export interface CredentialAttributes {
  readonly studentNumber: string;
  readonly fullName: string;
  readonly degree: string;
  readonly graduationDate: string;
  /** Scaled by 100 (350 = 3.50). */
  readonly gpa: number;
}

export interface CredentialFields extends CredentialAttributes {
  readonly id: string;
  readonly issuerId: string;
  readonly holderPublicKey: string;
  /** Epoch milliseconds. */
  readonly issuedAt: number;
}
