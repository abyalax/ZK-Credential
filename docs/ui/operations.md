# Operations

Generated from `src/interfaces/operations.ts` by `pnpm docs:operations`. Do not edit by hand:
the test `tests/unit/interfaces/operations.test.ts` fails when this file differs from the manifest.

Rule: every HTTP route has a CLI command (`docs/architecture/cli-first.md`).

| Operation                | Use case           | CLI                           | HTTP                                           |
| ------------------------ | ------------------ | ----------------------------- | ---------------------------------------------- |
| `issuer.profile`         | `getIssuerProfile` | `pnpm cli issuer-info`        | `GET /api/issuer`                              |
| `credential.issue`       | `issueCredential`  | `pnpm cli issue`              | `POST /api/issuer/credentials`                 |
| `credential.list-issued` | `listCredentials`  | `pnpm cli credentials`        | `GET /api/issuer/credentials`                  |
| `credential.list-held`   | `listCredentials`  | `pnpm cli credentials --mine` | `GET /api/holder/credentials`                  |
| `proof.create`           | `generateProof`    | `pnpm cli prove`              | `POST /api/holder/proofs`                      |
| `challenge.issue`        | `issueChallenge`   | `pnpm cli challenge`          | `POST /api/verifier/challenges`                |
| `challenge.list`         | `listChallenges`   | `pnpm cli challenges`         | `GET /api/verifier/challenges`                 |
| `verification.run`       | `verifyCredential` | `pnpm cli verify`             | `POST /api/verifier/verifications`             |
| `scenario.list`          | `listScenarios`    | `pnpm cli scenarios`          | `GET /api/scenarios`                           |
| `scenario.run`           | `runScenario`      | `pnpm cli run`                | `POST /api/runs`<br>`GET /api/runs/:id/events` |
