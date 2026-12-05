# Authentication & Authorization Architecture

> **Feature:** HTTP Authentication and Role-Based Access Control (RBAC)  
> **Project:** ZK-Credential  
> **Status:** Proposed architecture  
> **Last updated:** 5 December 2026  
> **Scope:** HTTP interface, identity management, and web application session handling

## Overview

This document describes the authentication and authorization architecture for ZK-Credential. It defines the identity bounded context, session lifecycle, access-control model, persistence design, HTTP integration, frontend behavior, security controls, testing strategy, and implementation sequence.

The design introduces authenticated HTTP access without changing the cryptographic protocol flows. It follows the repository's existing layered architecture and local-first operating model.

### Goals

- Protect HTTP API endpoints with authenticated sessions.
- Enforce role-based permissions at the HTTP boundary.
- Support multiple users with isolated holder-owned credentials.
- Provide explicit session revocation and refresh-token rotation.
- Keep access and refresh tokens inaccessible to browser JavaScript.
- Preserve the existing protocol response contract.
- Keep identity infrastructure replaceable through application ports.

### Non-goals

- Changing the underlying zero-knowledge credential protocol.
- Moving existing credential and challenge state files into SQLite.
- Implementing multi-issuer identity management.
- Changing the holder key-custody model to a wallet-based model.
- Adding public self-registration.
- Requiring authentication for local CLI commands.

## Architecture Decisions

| Area                 | Decision                                                                          | Rationale                                                      |
| -------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Access token         | JWT using HS256; 15-minute lifetime                                               | Short-lived, stateless API authentication                      |
| Refresh token        | Opaque token; 7-day lifetime; single-use rotation                                 | Supports logout, revocation, and reuse detection               |
| Token transport      | `HttpOnly`, `SameSite=Strict` cookies with restricted paths                       | Prevents JavaScript access to token values                     |
| Authorization        | Single-role RBAC with `admin`, `issuer`, `holder`, and `verifier`                 | Maps directly to the system's actors and operator role         |
| Route guards         | Permission-based guards                                                           | Keeps role-to-permission policy centralized                    |
| CSRF protection      | SameSite cookies, Origin and Fetch Metadata validation, JSON-only unsafe requests | Fits the same-origin Vite proxy deployment                     |
| Password hashing     | Node.js `scrypt` (`N=2^17`, `r=8`, `p=1`)                                         | Avoids native dependencies and works on Windows                |
| Persistence          | SQLite through `node:sqlite` and repository adapters                              | Fits the local-first deployment model                          |
| Account provisioning | CLI only                                                                          | Avoids a public registration surface                           |
| CLI authentication   | Not required                                                                      | Local operator access is treated as the machine trust boundary |
| Module boundary      | `identity` bounded context following repository layering                          | Preserves architecture boundary tests                          |
| Activation           | Feature flag `auth` (see `feature-flag.md`); off means middleware and identity container are absent | No auth overhead in tests that must measure computation only   |

## Repository Constraints and Integration Context

The implementation must preserve the following existing repository characteristics:

1. **Layering is enforced.** The dependency direction is `interfaces → infrastructure → application → domain → shared`. `tests/unit/architecture/boundaries.test.ts` also prevents `domain/` from importing packages or Node.js built-ins. Password hashing, JWT operations, and SQLite access must therefore be implemented behind ports. The domain layer contains only pure rules.
2. **Code conventions.** Use `Result<T, E>`, use cases shaped as `make*(deps)(input)`, and inject time and randomness through `Clock` and `Randomness` ports. More than four parameters should be grouped into an object. Functions should remain at or below 50 lines and files at or below 300 lines.
3. **HTTP currently has no authentication.** The existing protections are loopback binding (`127.0.0.1`) and `localhostOnly` middleware for DNS-rebinding mitigation. Authentication supplements these controls; it does not replace them. Update the "No authentication" statement in `docs/ui/contract.md`, along with outdated comments in `http/config.ts` and `http/local-only.ts`.
4. **Protocol error contract.** Protocol operations return HTTP 200 with `{ ok, value | error }`; 4xx responses are reserved for malformed requests. Authentication and authorization failures are HTTP-layer failures and use 401, 403, or 429 with `{ "error": "<CODE>" }` through the existing `HttpError` mechanism. Document this as an amendment to contract principle 1.
5. **Holder key storage is currently server-side.** `holderRoutes` calls `services.holderKeyring.current()`, which assumes one holder. Multi-user support requires a per-user keyring; see [Known Limitations and Follow-up Decisions](#known-limitations-and-follow-up-decisions).
6. **The existing `createContainer` is too heavyweight for identity CLI commands.** It initializes the chain client and the `snarkjs` worker. Add a lightweight `createIdentityContainer`, then compose it into `createContainer`.
7. **Frontend behavior.** The web application uses hash-based routing, a Jotai `containerAtom`, and a `requestJson` helper that throws `HttpError` when `response.ok` is false. Vite proxies `/api`, so the browser sees a single origin. `mock` and `replay` modes do not use the HTTP server and must bypass authentication. Authentication is enabled only in `http` mode.

## Identity and Authorization Model

### Roles

The system uses single-role assignment. Each user has exactly one role:

- `admin` — operates the simulator and manages accounts through the CLI.
- `issuer` — performs issuer protocol operations.
- `holder` — accesses holder credentials and creates proofs.
- `verifier` — issues challenges and verifies presentations.

A person who needs to act in multiple roles must use separate accounts. This matches the protocol model, where issuer, holder, and verifier represent distinct actors.

### Permissions

Routes are guarded by permissions rather than role names. The role-to-permission mapping is a static domain policy.

| Permission               | Endpoint                                                           | Admin | Issuer | Holder | Verifier |
| ------------------------ | ------------------------------------------------------------------ | :---: | :----: | :----: | :------: |
| `issuer:read`            | `GET /api/issuer`                                                  |   ✓   |   ✓   |   ✓    |    ✓     |
| `credential:issue`       | `POST /api/issuer/credentials`                                     |       |   ✓    |        |          |
| `credential:list-issued` | `GET /api/issuer/credentials`                                      |       |   ✓    |        |          |
| `holder:credential:read` | `GET /api/holder/credentials`                                      |       |        |   ✓    |          |
| `proof:create`           | `POST /api/holder/proofs`                                          |       |        |   ✓    |          |
| `challenge:issue`        | `POST /api/verifier/challenges`                                    |       |        |        |    ✓     |
| `challenge:list`         | `GET /api/verifier/challenges`                                     |       |        |        |    ✓     |
| `verification:run`       | `POST /api/verifier/verifications`                                 |       |        |        |    ✓     |
| `simulation:run`         | `GET /api/scenarios`, `POST /api/runs`, `GET /api/runs/:id/events` |   ✓   |        |        |          |

The `admin` role intentionally cannot issue or read credentials, which may contain names and student identifiers. `GET /api/docs` remains public within the localhost-only boundary.

```ts
// domain/identity/permission.ts
import type { Role } from './role.js';

export const PERMISSIONS = [
  'issuer:read',
  'credential:issue',
  'credential:list-issued',
  'holder:credential:read',
  'proof:create',
  'challenge:issue',
  'challenge:list',
  'verification:run',
  'simulation:run',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const grants: Readonly<Record<Role, ReadonlySet<Permission>>> = {
  admin: new Set(['issuer:read', 'simulation:run']),
  issuer: new Set(['issuer:read', 'credential:issue', 'credential:list-issued']),
  holder: new Set(['issuer:read', 'holder:credential:read', 'proof:create']),
  verifier: new Set(['issuer:read', 'challenge:issue', 'challenge:list', 'verification:run']),
};

export const can = (role: Role, permission: Permission): boolean =>
  grants[role].has(permission);
```

### Resource Ownership

RBAC does not provide horizontal isolation by itself. Two users with the `holder` role must not be able to access each other's credentials.

- `GET /api/holder/credentials` already filters by `holderPublicKey`.
- `POST /api/holder/proofs` must add an explicit ownership check. This was not required when the application had only one holder.
- If a credential does not belong to the authenticated holder, return `CREDENTIAL_NOT_FOUND`, not `FORBIDDEN`. This avoids disclosing whether another user's credential exists.

## Session and Token Architecture

### Access JWT

The access token is a signed JWT with the following claims:

| Claim  | Value                   |
| ------ | ----------------------- |
| `iss`  | `zk-credential`         |
| `aud`  | `zk-credential-api`     |
| `sub`  | User ID                 |
| `role` | User role               |
| `sid`  | Refresh-token family ID |
| `iat`  | Issued-at timestamp     |
| `exp`  | Expiration timestamp    |
| `jti`  | Unique token ID         |

Use HS256. Verification must explicitly pin `algorithms: ['HS256']`, `issuer`, and `audience`. The `ZK_JWT_SECRET` must contain at least 32 bytes and must not be committed to version control.

The `jose` library is the only new runtime dependency proposed for JWT handling. Pin its exact version according to repository conventions.

API authentication does not query the database for every request. This keeps access-token verification stateless. Consequently, a role change or account disablement may take up to the access-token lifetime (15 minutes) to take effect for an already-issued access token.

### Refresh Token

Refresh tokens are opaque values in the format:

```text
<tokenId>.<secret>
```

The secret is 32 random bytes generated through the `Randomness` port. Only the SHA-256 hash of the secret is stored in the database.

Every successful refresh rotates the token:

1. Mark the presented refresh token as used (`used_at`).
2. Create a new refresh token in the same token family.
3. Read the user's current role from the database.
4. Issue a new access JWT and refresh token.

If a token that has already been marked as used is presented again, revoke the entire token family. This is treated as a possible token-reuse or theft signal.

All refresh rejection cases—expired, revoked, reused, or unknown—return the same `REFRESH_INVALID` response. The specific reason is retained only in server logs.

### Cookie Configuration

| Cookie  | Value         | Path        | Max-Age     | Attributes                           |
| ------- | ------------- | ----------- | ----------- | ------------------------------------ |
| `zk_at` | Access JWT    | `/api`      | 900 seconds | `HttpOnly; SameSite=Strict; Secure`* |
| `zk_rt` | Refresh token | `/api/auth` | 7 days      | `HttpOnly; SameSite=Strict; Secure`* |

`Secure` is controlled by `ZK_COOKIE_SECURE` and defaults to `true`. Disable it only if the browser does not accept Secure cookies on `http://localhost`.

The refresh cookie has a narrower path so it is sent only to authentication endpoints.

```ts
const base = (cfg: CookieConfig) =>
  ({ httpOnly: true, sameSite: 'strict', secure: cfg.secure }) as const;

res.cookie('zk_at', accessToken, {
  ...base(cfg),
  path: '/api',
  maxAge: cfg.accessTtlSeconds * 1000,
});

res.cookie('zk_rt', refreshToken, {
  ...base(cfg),
  path: '/api/auth',
  maxAge: cfg.refreshTtlDays * 86_400_000,
});

// Logout must clear each cookie using the exact same Path and attributes.
```

Cookie parsing is handled by a small pure `readCookie(header, name)` helper supporting only the two known cookie names. No `cookie-parser` dependency is required.

### CSRF Protection

Because browsers attach cookies automatically, unsafe HTTP methods (`POST`, `PUT`, `PATCH`, and `DELETE`) require layered CSRF protection:

1. Both cookies use `SameSite=Strict`.
2. `csrfGuard` validates `Origin` when present. It must match an origin in `ZK_ALLOWED_ORIGINS`. The default values are `http://localhost:5173` and `http://127.0.0.1:5173`.
3. When `Sec-Fetch-Site` is present, allow only `same-origin`, `same-site`, or `none`. Otherwise return HTTP 403 with `CSRF_REJECTED`.
4. Require `Content-Type: application/json` for unsafe methods. The existing web `requestJson` helper already sends this header. Cross-site HTML forms cannot submit this content type without a preflight.
5. Do not add `cors()`. The UI and API are same-origin through the Vite proxy, so CORS headers are unnecessary.

If the UI and API are deployed on different sites in the future, add a double-submit CSRF token.

### Password Hashing and Policy

Use Node.js `scrypt` with the following parameters:

| Parameter | Value            |
| --------- | ---------------- |
| `N`       | `2^17`           |
| `r`       | `8`              |
| `p`       | `1`              |
| `maxmem`  | At least 256 MiB |

The `maxmem` setting must be increased because Node's default rejects `N=2^17` with `ERR_CRYPTO_INVALID_SCRYPT_PARAMS`. The observed hash time in the Node 22.23 sandbox was approximately 320 ms.

Store hashes in a versioned format:

```text
scrypt$N$r$p$salt$hash
```

This allows parameters to be upgraded and older hashes to be rehashed after a successful login. Compare derived hashes using `timingSafeEqual`.

For unknown usernames, `PasswordHasher.verify(plain, undefined)` must still perform a dummy-hash verification to reduce username-enumeration timing differences.

Password policy is implemented as a pure domain rule:

- Minimum length: 12 characters.
- Maximum length: 128 characters.
- No mandatory character-class composition rules.
- Password must not equal the username.

This follows the password-policy direction in NIST SP 800-63B.

### Login Throttling

`evaluateLoginAttempt(state, now)` is a pure domain function.

- Five failed attempts within 15 minutes lock the relevant key for 15 minutes.
- The key is the normalized, lowercase username rather than the IP address because requests are expected to originate from loopback.
- Unknown usernames are also tracked to prevent account discovery through repeated attempts.
- Return HTTP 429 with `TOO_MANY_ATTEMPTS` and a `Retry-After` header while locked.

## Module Architecture

The feature is implemented as an `identity` bounded context following the existing layered architecture.

```text
src/
├── domain/
│   └── identity/
│       ├── role.ts
│       ├── permission.ts
│       ├── user.ts
│       ├── password-policy.ts
│       ├── access-claims.ts
│       ├── refresh-session.ts
│       ├── login-throttle.ts
│       └── index.ts
├── application/
│   └── identity/
│       ├── ports.ts
│       ├── login.ts
│       ├── refresh-session.ts
│       ├── logout.ts
│       ├── authenticate.ts
│       ├── change-password.ts
│       ├── create-user.ts
│       ├── set-user-role.ts
│       ├── set-user-status.ts
│       ├── reset-password.ts
│       ├── revoke-sessions.ts
│       ├── list-users.ts
│       └── index.ts
├── infrastructure/
│   └── identity/
│       ├── sqlite-database.ts
│       ├── migrations/
│       │   └── 0001_identity.sql
│       ├── sqlite-user-repository.ts
│       ├── sqlite-refresh-token-store.ts
│       ├── sqlite-login-attempt-store.ts
│       ├── scrypt-password-hasher.ts
│       ├── jose-access-token-codec.ts
│       └── in-memory-*.ts
└── interfaces/
    ├── composition/
    │   └── create-identity-container.ts
    ├── http/
    │   └── identity/
    │       ├── auth-routes.ts
    │       ├── authenticate.ts
    │       ├── require-permission.ts
    │       ├── csrf-guard.ts
    │       └── cookies.ts
    └── cli/
        └── commands/
            └── identity.ts
```

### Domain Layer

The domain layer contains pure, deterministic rules:

- `can()` evaluates role-to-permission grants.
- User and password validation enforce identity invariants.
- `buildAccessClaims` constructs the expected access-token claims.
- `evaluateAccessClaims` validates claim semantics, including expiration against an injected `now`.
- `evaluateRefresh` evaluates refresh-session transitions: rotate, reject, or revoke a token family.
- `evaluateLoginAttempt` evaluates the login-throttling window.

The domain layer must not perform hashing, JWT signing, database access, or HTTP operations.

### Application Layer

The application layer contains use cases and ports. Proposed ports include:

- `UserRepository`
- `PasswordHasher`
- `AccessTokenCodec`
- `RefreshTokenStore`
- `LoginAttemptStore`
- `Clock`
- `Randomness`

Use cases depend on these abstractions and return `Result<T, E>` values.

### Infrastructure Layer

The infrastructure layer implements side effects:

- SQLite database initialization and repositories.
- Password hashing through Node.js `scrypt`.
- JWT signing and verification through `jose`.
- In-memory adapters for tests.

### Interface Layer

The interface layer connects HTTP requests and CLI commands to application use cases. HTTP middleware resolves the authenticated `Principal` and applies permission checks. Other bounded contexts must not import `identity` directly; only `interfaces/http` joins the principal with feature routes.

Add a boundary assertion to `boundaries.test.ts` that prevents imports into `*/identity` from other contexts.

### Login Use Case

The login flow is implemented as an application use case with injected dependencies:

```ts
export type LoginError =
  | 'INVALID_CREDENTIALS'
  | 'TOO_MANY_ATTEMPTS'
  | 'ACCOUNT_DISABLED';

export const makeLogin = (deps: LoginDeps) =>
  async (input: {
    username: string;
    password: string;
  }): Promise<Result<SessionTokens, LoginError>> => {
    const now = deps.clock.now();
    const key = normalizeUsername(input.username);
    const state = await deps.attempts.get(key);

    if (!evaluateLoginAttempt(state, now).ok) {
      return err('TOO_MANY_ATTEMPTS');
    }

    const user = await deps.users.findCredentialsByUsername(key);
    const verified = await deps.hasher.verify(input.password, user?.passwordHash);

    if (!(user && verified)) {
      await deps.attempts.save(key, recordFailure(state, now));
      return err('INVALID_CREDENTIALS');
    }

    if (user.status === 'disabled') {
      return err('ACCOUNT_DISABLED');
    }

    await deps.attempts.clear(key);
    return ok(await startSession({ deps, user, now }));
  };
```

The dummy-hash behavior in the password adapter ensures that an unknown username follows a comparable verification path.

## Persistence Architecture

Identity data is stored in `.zk-state/identity.sqlite`, separate from the existing credential and challenge JSON state files.

### SQLite Schema

```sql
CREATE TABLE users (
  id            TEXT PRIMARY KEY, -- Randomness.hex(16)
  username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (
    role IN ('admin', 'issuer', 'holder', 'verifier')
  ),
  status        TEXT NOT NULL DEFAULT 'active' CHECK (
    status IN ('active', 'disabled')
  ),
  created_at    INTEGER NOT NULL, -- Epoch milliseconds from Clock
  updated_at    INTEGER NOT NULL
) STRICT;

CREATE TABLE refresh_tokens (
  id          TEXT PRIMARY KEY,
  family_id   TEXT NOT NULL,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL, -- SHA-256 hash of the secret
  issued_at   INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL,
  used_at     INTEGER,
  revoked_at  INTEGER
) STRICT;

CREATE INDEX idx_refresh_family ON refresh_tokens(family_id);
CREATE INDEX idx_refresh_user ON refresh_tokens(user_id);

CREATE TABLE login_attempts (
  key              TEXT PRIMARY KEY, -- Normalized lowercase username
  failures         INTEGER NOT NULL,
  first_failure_at INTEGER NOT NULL,
  locked_until     INTEGER
) STRICT;
```

### Database Initialization and Migrations

On database initialization:

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
```

Migrations are numbered SQL files tracked through `PRAGMA user_version`.

- Apply migrations explicitly through `pnpm cli auth-migrate`.
- Server startup also performs an idempotent migration check.
- Fail fast if the database schema version is newer than the running application.
- Expired refresh-token rows may be cleaned opportunistically during login or token rotation.

The existing `credentials.json` and `challenges.json` files remain in `.zk-state/`. Moving them to SQLite is outside this feature's scope.

`node:sqlite` was verified in Node 22.23 with `STRICT`, `COLLATE NOCASE`, `CHECK`, and `PRAGMA user_version`. It still emits an experimental warning. Keeping it behind `sqlite-database.ts` allows a future migration to `better-sqlite3` without changing application use cases.

## HTTP API Architecture

### Authentication Endpoints

| Method and endpoint                                          | Access                          | Success                                      | Errors                                                                     |
| ------------------------------------------------------------ | ------------------------------- | -------------------------------------------- | -------------------------------------------------------------------------- |
| `POST /api/auth/login` `{ username, password }`              | Public                          | `200 { user }` and two `Set-Cookie` headers  | `401 INVALID_CREDENTIALS`, `403 ACCOUNT_DISABLED`, `429 TOO_MANY_ATTEMPTS` |
| `POST /api/auth/refresh`                                     | Public; requires `zk_rt` cookie | `200 { user }` and rotated cookies           | `401 REFRESH_INVALID`                                                      |
| `POST /api/auth/logout`                                      | Public; idempotent              | `204`, cookies cleared, token family revoked | —                                                                          |
| `GET /api/auth/me`                                           | Authenticated                   | `200 { user }`                               | `401 UNAUTHENTICATED`                                                      |
| `POST /api/auth/password` `{ currentPassword, newPassword }` | Authenticated                   | `204`; other sessions revoked                | `401 INVALID_CREDENTIALS`, `400 PASSWORD_REJECTED`                         |

The public user representation is:

```ts
type SessionUser = {
  id: string;
  username: string;
  role: Role;
};
```

Logout remains public so the browser can clear cookies even after the access token expires.

Other HTTP-layer errors:

| Status | Error code          | Meaning                                               |
| ------ | ------------------- | ----------------------------------------------------- |
| 401    | `UNAUTHENTICATED`   | No valid authenticated principal                      |
| 403    | `FORBIDDEN`         | Authenticated principal lacks the required permission |
| 403    | `CSRF_REJECTED`     | CSRF validation failed                                |
| 429    | `TOO_MANY_ATTEMPTS` | Login throttling is active                            |

Add corresponding localization keys to `src/i18n/locales/{en,id}/common.json`. Add a `cookieAuth` security scheme (`type: apiKey`, `in: cookie`, `name: zk_at`) to the HTTP OpenAPI definitions.

### Middleware Composition

The middleware order in `create-app.ts` is:

```ts
app.use(localhostOnly);
app.use(i18nMiddleware);
app.use(express.json({ limit: '1mb' }));
app.use(csrfGuard(services.identityConfig)); // Before API routers

const api = Router();

api.use(docsRoutes(), authPublicRoutes(services));
// Public: /docs and /auth/login, /auth/refresh, /auth/logout

api.use(authenticate(services));
// All routes registered below this point require authentication.

api.use(authSessionRoutes(services));
// Authenticated: /auth/me and /auth/password

api.use(
  issuerRoutes(services),
  holderRoutes(services),
  verifierRoutes(services),
  runRoutes(services, runs),
);
```

The authentication middleware reads the access cookie, invokes the application authentication use case, and stores the resulting principal in `res.locals`.

```ts
export const authenticate = (
  services: Pick<HttpServices, 'authenticate'>,
): RequestHandler =>
  async (req, res, next) => {
    const token = readCookie(req.headers.cookie, ACCESS_COOKIE);
    const result = token
      ? await services.authenticate(token)
      : err('UNAUTHENTICATED' as const);

    if (!result.ok) {
      throw new HttpError(401, 'UNAUTHENTICATED');
    }

    res.locals.principal = result.value;
    next();
  };

export const requirePermission = (
  permission: Permission,
): RequestHandler => (_req, res, next) => {
  if (!can(principalOf(res).role, permission)) {
    throw new HttpError(403, 'FORBIDDEN');
  }

  next();
};

// Example:
// router.post(
//   '/issuer/credentials',
//   requirePermission('credential:issue'),
//   handler,
// );
```

`HttpServices` is extended with identity use cases. `ContainerOverrides` is extended with `users`, `refreshTokens`, and `loginAttempts` so tests can inject fakes, following the existing `credentials` and `challenges` patterns.

### Server-Sent Events

`/api/runs/:id/events` uses the same access cookie. Same-origin `EventSource` requests include cookies by default. Authentication is checked when the connection is opened; this is sufficient for short-lived simulation runs.

## CLI and Account Provisioning

All identity CLI commands use `withIdentity(context, task)`, backed by the lightweight identity container rather than the full application container.

Passwords must not be passed as command-line flags because they may be retained in shell history. Use a hidden prompt by default or `--password-stdin`.

| Command                                   | Responsibility                                                                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `auth-secret`                             | Generate and print 32 random bytes for `ZK_JWT_SECRET`; equivalent in purpose to `generate:issuer-key` |
| `auth-migrate`                            | Apply identity database migrations                                                                     |
| `user-create --username <u> --role <r>`   | Create an account                                                                                      |
| `user-list`                               | List accounts without password hashes                                                                  |
| `user-set-role --username <u> --role <r>` | Change a user's role and revoke all their refresh sessions                                             |
| `user-disable --username <u>`             | Disable an account and revoke its sessions                                                             |
| `user-enable --username <u>`              | Enable an account                                                                                      |
| `user-reset-password --username <u>`      | Reset a password and revoke sessions                                                                   |
| `session-revoke --username <u>`           | Revoke all sessions for a user                                                                         |

Bootstrap the first administrator with:

```bash
pnpm cli user-create --username admin --role admin
```

CLI exit codes remain `0` for success and `1` for failure.

CLI commands do not require login because the local operator is the machine trust boundary: anyone able to execute the CLI is assumed to have access to `.env` (including `ZK_JWT_SECRET`) and `.zk-state/`.

## Frontend Architecture

The web implementation uses React, TypeScript, and Jotai.

### Authentication Gateway

Define `AuthGateway` in `web/src/application/ports/`:

```ts
interface AuthGateway {
  me(): Promise<{ user: SessionUser }>;
  login(input: LoginInput): Promise<{ user: SessionUser }>;
  logout(): Promise<void>;
}
```

Implement `createHttpAuth()` in `infrastructure/http/http-gateways.ts`.

Authentication is enabled only in `http` mode. `mock` and `replay` modes bypass the login flow because they do not use the HTTP server.

### Session State

Tokens are never stored in JavaScript state or `localStorage`. Only the public user profile is held in memory.

```ts
// features/auth/state.ts
export type SessionState =
  | { readonly status: 'unknown' }
  | { readonly status: 'anonymous' }
  | { readonly status: 'authenticated'; readonly user: SessionUser };

export const sessionAtom = atom<SessionState>({
  status: 'unknown',
});

export const bootstrapSessionAtom = atom(null, async (get, set) => {
  try {
    const { user } = await containerOf(get).auth.me();
    set(sessionAtom, { status: 'authenticated', user });
  } catch {
    set(sessionAtom, { status: 'anonymous' });
  }
});
```

### Automatic Refresh

When `client.ts` receives `401 UNAUTHENTICATED` outside `/api/auth/*`:

1. Call `POST /api/auth/refresh` once.
2. Share the in-flight refresh operation through a single-flight promise so concurrent requests do not rotate the same refresh token multiple times.
3. Retry the original request after a successful refresh.
4. If refresh fails, invoke `onUnauthorized`.

The single-flight behavior is required because multiple concurrent requests could otherwise trigger refresh-token reuse detection.

Install `onUnauthorized` from the application composition root (`app/`) so `infrastructure/` does not import `features/`.

Set `credentials: 'same-origin'` explicitly on HTTP requests.

### Routing and Role-Based Navigation

Add a login route. `App.tsx` should render:

- A loading splash while session status is `unknown`.
- `LoginPage` while session status is `anonymous`.
- The role-appropriate navigation after authentication.

| Role       | Initial destination |
| ---------- | ------------------- |
| `issuer`   | Issuer              |
| `holder`   | Holder              |
| `verifier` | Verifier            |
| `admin`    | Simulator           |

The frontend role-to-route map is for user experience only. The server remains the authorization authority.

### Single-Role Browser Session Constraint

Cookies are shared across tabs in one browser profile. Logging in as another user replaces the previous session in that profile.

A demo that needs holder and verifier sessions simultaneously—including the `presentationInboxAtom` flow across pages in one tab—cannot use one login session. Use two browser profiles or a private window, or use the Simulator in `replay` mode for a combined view.

## Configuration

Add the following values to `.env.example`:

```dotenv
ZK_JWT_SECRET=                  # At least 32 bytes; generate with `pnpm cli auth-secret`
ZK_ACCESS_TTL_SECONDS=900
ZK_REFRESH_TTL_DAYS=7
ZK_COOKIE_SECURE=true
ZK_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
ZK_IDENTITY_DB=                 # Defaults to <stateDir>/identity.sqlite
```

`loadIdentityConfig(env)` follows the existing `loadConfig` pattern. It must fail fast with a `TypeError` if the JWT secret is missing or shorter than 32 bytes.

## Testing Strategy

### Domain Tests

Test pure domain behavior without infrastructure fakes:

- Table-driven `can()` tests covering every role and permission.
- Password policy validation.
- Access-claim construction and evaluation.
- All refresh-session transitions: rotation, expiration, revocation, and reuse-triggered family revocation.
- Login-throttling windows and lock expiration.

### Application Tests

Use in-memory ports and a fake `Clock`:

- Successful and failed login.
- Unknown username returns the same public error as an incorrect password.
- Login lockout and recovery after the lock expires.
- Refresh rotation and token-reuse detection.
- Role changes and password changes revoke sessions.

### Infrastructure Tests

Run a shared repository contract suite against both in-memory and SQLite adapters.

Also test:

- `scrypt` round trips and rehash detection.
- JWT signature failures.
- Rejection of `alg: none`.
- Rejection of incorrect `aud`.
- Rejection of expired tokens.

### HTTP Tests

- Requests without cookies receive 401 on every protected route.
- Enumerate registered routes to ensure none are accidentally left unguarded.
- Test the role-by-route matrix and verify 403 responses.
- Reject foreign `Origin` values.
- Verify cookie attributes: `HttpOnly`, `SameSite=Strict`, and correct `Path`.
- Verify logout clears cookies.

### Architecture and End-to-End Tests

- Add the identity bounded-context import restriction to `boundaries.test.ts`.
- Place authentication tests in `tests/unit/` and `tests/integration/`, not `tests/security/`. The latter is reserved for evidence about zero-knowledge protocol security, which may be referenced by research questions.
- Update `tests/e2e/http-flow.test.ts` to use a login helper.

## Known Limitations and Follow-up Decisions

| #   | Area                              | Limitation or decision                                                                                                                                                                                                                                                                                                                                                         |
| --- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Holder key custody                | Authentication protects access to server-held keys but does not change the threat model. In a real SSI deployment, holder keys belong in the holder's wallet. Document this in `threats-to-validity.md`; do not claim that HTTP authentication establishes holder-key binding. For multiple holder accounts, introduce `HolderKeyring.forUser(userId)` and per-user key files. |
| 2   | Research scope                    | Authentication hardens the interface layer. It is not part of the thesis contribution and must not be included in research-question evaluation or ablation studies.                                                                                                                                                                                                            |
| 3   | Issuer identity                   | Issuer identity currently comes from environment configuration, so all `issuer` users share one issuer identity. Multi-issuer support would require `users.issuer_id` and is outside v1.                                                                                                                                                                                       |
| 4   | Verifier ownership                | `verifierId` is currently accepted freely in the request body, and all verifiers can see all challenges. Recommended follow-up: set `verifierId` from `principal.userId` in the HTTP adapter and filter challenge lists by owner. This changes the `POST /api/verifier/challenges` contract.                                                                                   |
| 5   | Revocation latency                | An access JWT remains valid for up to 15 minutes after logout or account disablement. If this is unacceptable, reduce the access-token TTL or check session state in SQLite on every request, sacrificing stateless verification.                                                                                                                                              |
| 6   | SQLite maturity                   | `node:sqlite` is experimental in Node 22.23. The database adapter isolates this dependency so it can be replaced with `better-sqlite3` without changing use cases.                                                                                                                                                                                                             |
| 7   | Refresh-session absolute lifetime | A refresh-token family can be extended indefinitely while it remains in use. Consider adding `family_started_at` and an absolute lifetime limit, such as 30 days.                                                                                                                                                                                                              |
| 8   | Process model                     | Login throttling and token rotation are designed for a single server process. Reassess the design before running multiple instances.                                                                                                                                                                                                                                           |
| 9   | Admin role                        | The current assumption is to retain `admin` for simulator access and account operations. If removed, grant `simulation:run` to the three protocol roles and keep account management exclusively in the CLI.                                                                                                                                                                    |

## Implementation Plan

The current `TODO.md` ends at P10. Feature Flag (P11) and CLI First (P12) come first; this feature is **P13 — HTTP Authentication and Authorization**.

Each phase should be implemented incrementally, with tests added before moving to the next phase. `pnpm check` must pass before proceeding.

### P13.1 — Identity Domain

- [ ] Implement `role`, `permission`, the role-to-permission matrix, and `can()`.
- [ ] Implement user model, password policy, access claims, refresh-session rules, and login throttling.
- [ ] Add table-driven unit tests for all domain rules.
- [ ] Keep `boundaries.test.ts` passing.

### P13.2 — Application Layer

- [ ] Add identity ports.
- [ ] Implement login, refresh, logout, authenticate, and change-password use cases.
- [ ] Implement create-user, set-role, set-status, reset-password, revoke-sessions, and list-users use cases.
- [ ] Add in-memory adapters and tests using a fake `Clock`.

### P13.3 — Infrastructure

- [ ] Add `sqlite-database` and migration `0001`.
- [ ] Implement SQLite user, refresh-token, and login-attempt repositories.
- [ ] Implement `scrypt-password-hasher`.
- [ ] Implement `jose-access-token-codec` and add a pinned `jose` dependency.
- [ ] Run the repository contract suite against in-memory and SQLite adapters.

### P13.4 — Composition and CLI

- [ ] Add `loadIdentityConfig` and `createIdentityContainer`.
- [ ] Compose the identity container into `createContainer` only when the `auth` feature flag is enabled (off: no SQLite connection, `ZK_JWT_SECRET` not read).
- [ ] Update `.env.example`.
- [ ] Add `auth-secret`, `auth-migrate`, `user-*`, and `session-revoke` commands.
- [ ] Update `docs/command/cli.md`.

### P13.5 — HTTP Layer

- [ ] Implement cookies, `csrfGuard`, `authenticate`, and `requirePermission`; mount them and `/api/auth/*` only when the `auth` feature flag is enabled (off: absent, not bypassed).
- [ ] Add `/api/auth/*` routes.
- [ ] Protect all existing HTTP routes.
- [ ] Add holder credential ownership checks.
- [ ] Decide and implement verifier ownership behavior (follow-up decision 4).
- [ ] Add error codes and localization keys.
- [ ] Add the OpenAPI `cookieAuth` scheme.
- [ ] Update `docs/ui/contract.md` (principles 1 and 4), `docs/ui/server.md`, and outdated comments in `config.ts` and `local-only.ts`.
- [ ] Add role-by-route, CSRF, and cookie tests.

### P13.6 — Web Application

- [ ] Add `AuthGateway` and `sessionAtom`.
- [ ] Add single-flight refresh handling to `client.ts`.
- [ ] Add `LoginPage` and role-based navigation, shown only when `features.auth` is enabled and the mode is `http`.
- [ ] Preserve authentication bypass for `mock` and `replay` modes.

### P13.7 — Documentation and Finalization

- [ ] Add the concise feature document at `docs/architecture/auth.md`.
- [ ] Document holder key-custody limitations in `threats-to-validity.md`.
- [ ] Add the authentication helper to end-to-end tests.
- [ ] Run `uvx exolot .` on changed files, following `docs/architecture/overview.md`.

## Decisions Required Before P13.1

The following decisions should be resolved before implementation begins:

1. Should the `admin` role be retained?
2. Should `verifierId` be bound to the authenticated verifier account, or remain caller-provided?
3. Are the proposed access-token lifetime of 15 minutes and refresh-token lifetime of 7 days acceptable, or is immediate revocation required?
