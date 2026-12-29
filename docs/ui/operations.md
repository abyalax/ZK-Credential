# Operations

Generated from `apps/server/src/operations.ts` by `pnpm docs:operations`. Do not edit by hand:
the test `tests/unit/interfaces/operations.test.ts` fails when this file differs from the manifest.

Rule: every HTTP route has a CLI command (`docs/architecture/cli-first.md`).

| Operation                | Use case           | CLI                           | HTTP                                           | Feature      |
| ------------------------ | ------------------ | ----------------------------- | ---------------------------------------------- | ------------ |
| `issuer.profile`         | `getIssuerProfile` | `pnpm cli issuer-info`        | `GET /api/issuer`                              | core         |
| `credential.issue`       | `issueCredential`  | `pnpm cli issue`              | `POST /api/issuer/credentials`                 | core         |
| `credential.list-issued` | `listCredentials`  | `pnpm cli credentials`        | `GET /api/issuer/credentials`                  | core         |
| `credential.list-held`   | `listCredentials`  | `pnpm cli credentials --mine` | `GET /api/holder/credentials`                  | core         |
| `diploma.publish`        | `diplomas`         | `pnpm cli diploma-issue`      | `GET /api/issuer/credentials/:id/diploma`      | core         |
| `diploma.verify`         | `diplomas`         | `pnpm cli diploma-verify`     | `POST /api/verifier/diplomas`                  | core         |
| `proof.create`           | `generateProof`    | `pnpm cli prove`              | `POST /api/holder/proofs`                      | core         |
| `challenge.issue`        | `issueChallenge`   | `pnpm cli challenge`          | `POST /api/verifier/challenges`                | core         |
| `challenge.list`         | `listChallenges`   | `pnpm cli challenges`         | `GET /api/verifier/challenges`                 | core         |
| `verification.run`       | `verifyCredential` | `pnpm cli verify`             | `POST /api/verifier/verifications`             | core         |
| `scenario.list`          | `listScenarios`    | `pnpm cli scenarios`          | `GET /api/scenarios`                           | `simulation` |
| `scenario.run`           | `runScenario`      | `pnpm cli run`                | `POST /api/runs`<br>`GET /api/runs/:id/events` | `simulation` |
| `features.show`          | `resolveFeatures`  | `pnpm cli features`           | `GET /api/features`                            | core         |
