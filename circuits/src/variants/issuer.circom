pragma circom 2.1.6;

include "../templates/issuer.circom";

// Public signals: [issuerKeyHash, gpaThreshold] (circom orders outputs before public inputs).
component main {public [gpaThreshold]} = IssuerCredential(9, 400);
