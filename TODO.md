## P0 - zk-SNARK Core

**P0.1 Toolchain spike**

- [x] `circom2` mengompilasi circuit kecil yang memakai circomlib
- [x] `snarkjs` dan `circomlibjs` bisa diimpor dari TS ESM (Node 22, TS 7); buat shim `.d.ts` bila perlu
- [x] Hardhat 3 jalan berdampingan dengan tsconfig repo (atau tsconfig terpisah di `contracts/`)
- [x] Pin semua versi dan update "Requirements" di README

**P0.2 Spesifikasi protokol dan encoding** (`docs/protocol/`)

- [x] Statement: "pemegang kredensial otentik dengan IPK ≥ threshold", beserta daftar input publik dan privat
- [x] Encoding atribut kredensial (string) ke field element BN254; GPA tetap integer ×100
- [x] Credential commitment = Poseidon(atribut, holderPublicKey), yang ditandatangani issuer
- [x] Encoding `issuerPublicKey` (BabyJubJub = 2 elemen), `verifierId`, dan `challenge` ke field element
- [x] Temuan: `Randomness.hex(32)` (256 bit) bisa melebihi ukuran field BN254 (~254 bit); challenge menggunakan 31 byte.

**P0.3 Circuit inti threshold IPK**

- [x] Template `GpaThreshold` di `circuits/src/`: range check 0..400 dan `GreaterEqThan(gpa, threshold)`
- [x] Circuit test: valid, di bawah threshold, dan di luar range
- [x] Catat jumlah constraint sebagai baseline ablation

**P0.4 Setup dan artifacts**

- [x] Script di `scripts/`: compile, powers of tau lokal, Groth16 setup, export verification key dan `Verifier.sol` ke `circuits/artifacts/` (gitignored)
- [x] Satu perintah idempoten, `pnpm setup:zk`
- [x] Dokumentasikan bahwa ptau lokal hanya untuk riset

**P0.5 ProofEngine adapter (snarkjs)**

- [x] Implementasi port `ProofEngine.generate/verify` di `infrastructure/proof-system/`
- [x] Domain tetap bebas package, sehingga `boundaries.test.ts` harus tetap hijau
- [x] Script `test:zk` terpisah agar `pnpm check` tetap cepat

## P1 - Issuer Authenticity

**P1.1 Key management dan signer**

- [x] Generate keypair EdDSA-Poseidon dan implementasi `CredentialSigner`; private key diprovisioning di luar git
- [x] Implementasi port `CredentialSigner` yang menandatangani commitment

**P1.2 Verifikasi tanda tangan di circuit**

- [x] Pakai `EdDSAPoseidonVerifier` circomlib; issuer key hash dan threshold menjadi input publik
- [x] Test: tanda tangan valid diterima. Atribut dimanipulasi, tanda tangan issuer lain, dan signature malformed ditolak.
- [x] Catat dampak constraint dan waktu (langkah ablation 1)

**P1.3 Integrasi domain**

- [x] Selaraskan `evaluateIssuerBinding` dan `PublicSignals` dengan encoding baru
- [x] Perbarui fakes dan test yang terdampak

**P1.4 Registry issuer on-chain**

- [x] Kontrak `IssuerRegistry.sol`: tambah issuer owner-only, `isTrusted`, dan event; tanpa revocation
- [x] Adapter `OnChainIssuerRegistry` untuk port dan jalur verifikasi melalui kontrak
- [x] Library chain viem hanya di `infrastructure/`

## P2 - Holder-Key Binding

**P2.1 Desain**

- [x] Konfirmasi derivasi `holderPublicKey` dan tulis alasannya di `docs/protocol/`
- [x] `holderPublicKey` masuk ke credential commitment

**P2.2 Circuit**

- [x] Constraint: prover mengetahui `holderPrivateKey` dengan `Poseidon(holderPrivateKey) == holderPublicKey`
- [x] Test: secret salah atau kredensial milik holder lain → witness gagal

**P2.3 Adapter dan security test**

- [x] Generate kunci holder; `HolderPrivateKey` tidak boleh ikut log atau output
- [x] Test: pemegang salinan kredensial tanpa private key tidak bisa membuat proof valid
- [x] Catat overhead (langkah ablation 2)

## P3 - Replay Protection

**P3.1 Binding challenge ke proof**

- [x] `challenge` dan `verifierId` menjadi input publik yang benar-benar terikat di circuit
- [x] Sesuaikan `makeIssueChallenge` dengan encoding dari P0.2

**P3.2 Alur hybrid**

- [x] Challenge tetap off-chain: pertahankan `ChallengeStore` dan aturan "konsumsi setelah proof valid"
- [x] Test: challenge pada public signals diubah → verifikasi kripto gagal, bukan hanya precondition domain

**P3.3 Security test dengan proof nyata**

- [x] Ulangi test replay yang ada (reuse, wrong verifier, expired, unknown, proof invalid tidak membakar challenge) dengan `ProofEngine` snarkjs
- [x] Tambah test race: dua verifikasi paralel atas proof yang sama, hanya satu berhasil
- [x] Catat overhead (langkah ablation 3)

## P4 - On-Chain Verifier dan Issuer Registry (Hardhat, local)

**P4.1 Setup Hardhat**

- [x] `contracts/` dengan Hardhat 3, jaringan lokal, semua jalan offline
- [x] Script `chain:node` dan `chain:deploy` (plus `chain:sync`, `chain:build`, `test:chain`)

**P4.2 Kontrak**

- [x] `Groth16Verifier.sol` hasil generate snarkjs (tidak diedit manual); disalin oleh `pnpm chain:sync` ke `contracts/src/generated/` (gitignored)
- [x] `IssuerRegistry.sol`: tambah issuer (owner-only), `isTrusted`, event; tanpa revocation. Kunci trust kini `issuerKeyHash = Poseidon(Ax, Ay)` agar cocok dengan public signal circuit
- [x] `CredentialVerifier.sol`: cek issuer terdaftar lalu verifikasi proof; urutan public signals harus cocok dengan circuit

**P4.3 Test kontrak**

- [x] Valid diterima; issuer tak terdaftar, proof atau signals dimanipulasi, dan non-owner yang mendaftarkan issuer ditolak. Test ada di `tests/chain/` (`pnpm test:chain`)

**P4.4 Adapter TypeScript**

- [x] `OnChainIssuerRegistry` (port `IssuerRegistry`) dan jalur verifikasi lewat kontrak (`createOnChainProofEngine`)
- [x] Library chain (viem/ethers) hanya di `infrastructure/` (dan `interfaces/composition/` sebagai composition root)

**P4.5 Composition root**

- [x] Wiring adapter nyata sesuai catatan di `overview.md`, konfigurasi lewat env lokal (`.env.example`, `interfaces/composition/`)

## P5 - Attack-Scenario Testing

**P5.1 Skenario** (`tests/security/` dan `experiments/scenarios/`)

- [x] Valid diterima; IPK di bawah threshold ditolak
- [x] Kredensial dimanipulasi, tanda tangan tidak valid, dan issuer tak terdaftar ditolak
- [x] Holder tanpa kunci gagal; replay, wrong-verifier, dan expired ditolak
- [x] Tambahan: public signals malformed dan input di luar field

**P5.2 Pengukuran**

- [x] Verification success rate dan attack rejection rate per konfigurasi, disimpan terstruktur (JSON/CSV) di `experiments/results/`

## P6 - Performance Evaluation dan Ablation

**P6.1 Konfigurasi** (`experiments/configurations/`)

- [x] A: verifikasi tanda tangan digital tanpa ZKP (baseline, full disclosure)
- [x] B: ZKP hanya threshold, lalu +issuer, +holder, +replay (= model usulan)
- [x] Satu varian circuit per konfigurasi di `circuits/src/variants/` (A tidak punya circuit; B1-B4 = `threshold`, `issuer`, `holder`, `full`)

**P6.2 Benchmark harness** (`experiments/benchmarks/`)

- [x] Metrik: waktu generate proof, waktu verifikasi, ukuran proof, memori, jumlah constraint, gas
- [x] Gas diukur lewat `estimateGas` pada kontrak; verifikasi challenge off-chain tidak punya biaya gas. Hanya B4 yang punya kontrak verifier, jadi gas hanya dilaporkan untuk B4. Perlu `pnpm chain:sync && pnpm chain:build` (butuh `solc`), jalankan di mesin biasa
- [x] Warm-up dan N pengulangan, laporan mean, median, std; catat spesifikasi hardware dan versi tool

**P6.3 Analisis**

- [x] Script olah hasil menjadi tabel dan grafik untuk RQ4 dan RQ5
- [x] Catat threats to validity: ptau lokal, challenge store in-memory, data sintetis

## P7 - CLI, Reproducibility, CI

- [x] Perintah CLI: `issue`, `challenge`, `prove`, `verify`, `bench` (plus `keygen` dan `register-issuer`); state di `.zk-state/` lewat file store
- [x] README: quickstart end-to-end satu skenario simulation
- [x] e2e test di `tests/e2e/` (`pnpm test:e2e`): CLI → chain lokal in-process → hasil. Belum dijalankan di sandbox karena `setup:zk` melewati batas waktu; jalankan di mesin biasa
- [x] GitHub Actions (`.github/workflows/ci.yml`): `pnpm check` dan job terpisah untuk test ZK
- [ ] Tag rilis untuk membekukan hasil eksperimen (manual: `git tag -a v0.1.0-results -m "P5/P6 results" && git push origin v0.1.0-results`)

## P8 - Dokumentasi dan Skripsi

- [x] Finalisasi `docs/protocol/`; update `overview.md` (catatan composition root sudah diganti, baris infrastructure dan interfaces diperbarui)
- [x] Petakan setiap RQ ke bukti (test atau eksperimen) di `docs/research/rq-evidence.md`. Nomor RQ1-RQ3 perlu diselaraskan dengan proposal
- [x] Draf Bab Implementasi dan Pengujian dari hasil P5 dan P6: `docs/research/bab-implementasi-pengujian.md`. Tabel P5 terukur sudah diisi dari `experiments/results/2026-11-22-212627/`

## P9 - Finalisasi Skripsi

Infrastruktur (API, database, frontend) tidak dibutuhkan untuk klaim riset. Cakupan tetap CLI + test suite (D4); hanya item bertanda "kondisional" yang dikerjakan bila diminta.

Prioritas tinggi:

- [x] Selaraskan RQ1-RQ5 dengan Bagian 4 rencana v1.5, lalu isi nomor RQ di kolom pertama `docs/research/rq-evidence.md` (plus pemetaan label konfigurasi rencana vs repositori)
- [x] Baseline SD-JWT (D8, D9): modul `src/infrastructure/sd-jwt/`, konfigurasi `SD` di `experiments/configurations/`, P5 di `experiments/scenarios/sd-jwt.ts` (16 serangan, 7 tidak berlaku) dan P6 (waktu issue, prove/present, verify; ukuran payload). Waktu SD pada mesin penulis perlu run `pnpm experiment:p6:nogas`
- [x] Tulis batasan antarmuka di Bab 1 (`docs/research/bab-1-5-kontribusi-batasan.md`): sistem berupa CLI dan test suite, tanpa API, database, atau frontend; sebut bahwa React/Next.js di proposal awal tidak dikerjakan (D4)
- [x] Tulis Bab 4 pembahasan (`docs/research/bab-4-pembahasan.md`; perbandingan dengan DIAR, ZKBAR-V, Cross-border, VeriZKP masih kerangka karena PDF belum dibaca): interpretasi ablation B1 -> B4, trade-off privasi vs biaya (A vs B4), dan perbandingan dengan DIAR, ZKBAR-V, Cross-border Candidate Credential Verification, VeriZKP
- [x] Tulis klaim kontribusi dan batasan di Bab 1 dan Bab 5 (`docs/research/bab-1-5-kontribusi-batasan.md`) sesuai rencana v1.5 (integrasi tiga mekanisme dalam satu circuit, evaluasi ablation dan serangan sistematis; revocation di luar cakupan, D7)

Prioritas sedang:

- [ ] Ulang P6 pada mesin idle (tutup aplikasi lain, daya tersambung) dan laporkan median; std B3 dan B4 besar sehingga selisih B2 -> B3 -> B4 tidak bisa dibaca sebagai biaya per mekanisme
- [x] Tambahkan ke `threats-to-validity.md`: katalog 22 serangan disusun penulis dan tidak menjamin kelengkapan (bukan bukti formal), serta hasil P5 hanya berlaku pada katalog itu
- [x] Tambahkan ke `threats-to-validity.md`: attack rejection rate B1-B3 ditentukan oleh `openIn` di katalog; jelaskan bahwa test `attack-scenarios.test.ts` memastikan hasil nyata sama dengan katalog
- [x] Pertimbangkan ceremony ptau multi-kontributor (dijelaskan sebagai batasan di `threats-to-validity.md`) agar klaim kunci tidak bisa dipertanyakan
- [ ] Tag rilis untuk membekukan hasil eksperimen (lihat item terbuka di P7)

Kondisional (hanya bila dosen atau penguji meminta simulation):

- [x] Adapter Express tipis di atas use case yang ada, store tetap lewat port (U1, lihat `docs/ui/server.md`; B4 saja, `pnpm test:e2e` dengan proof sungguhan belum dijalankan)
- [ ] Store berbasis database sebagai pengganti file store `.zk-state/` (juga menutup celah atomicity `markConsumed` antar-proses di `threats-to-validity.md`)
- [ ] Frontend minimal untuk simulation, hanya bila diminta secara eksplisit

Notes:

- [ ] EdDSA-Poseidon dengan syarat kompatibel dengan stack TypeScript, Hardhat, dan registry on-chain dengan challenge off-chain (hybrid).
- [ ] Hasil cek kompatibilitas: `circomlibjs` 0.1.7 dan `snarkjs` 0.7.6 sudah ESM dan cocok dengan `"type": "module"`. `@types/snarkjs` tersedia, sedangkan `circomlibjs` mungkin perlu shim `.d.ts`. Hardhat 3.22 ESM + TS native. Ini baru cek metadata npm, belum dijalankan, jadi P0.1 berisi spike untuk memastikannya (termasuk TypeScript 7 di repo ini).
- [ ] Compiler circom lewat paket npm `circom2` (WASM) agar tetap pnpm-only, dengan fallback ke binary native.
- [ ] Kunci holder berbentuk `holderPublicKey = Poseidon(holderPrivateKey)`, bukan perkalian BabyJubJub, karena lebih hemat constraint.
- [ ] Revocation tetap out of scope, sesuai `overview.md`.
- [ ] Fakes tetap dipakai untuk unit test cepat, sedangkan test proof nyata dipisah.

## P10 - Celah riset yang ditemukan saat audit (2026-12-02)

- [x] Pulihkan baseline CI: rename `demo` -> `simulation` yang setengah jalan (6 file, `package.json`, `web/`), tipe `Runner`, `web/biome.json` (dua root Biome), `void` di dua handler jotai
- [x] Harness P6: `issue()` konfigurasi A tidak lagi fire-and-forget (waktu issue hanya mengukur penjadwalan)
- [x] Harness P6: hentikan `Promise.all` (semua konfigurasi berjalan bersamaan) dan panggilan in-process; satu child process per konfigurasi per ronde, ronde berselang-seling dengan urutan acak berbenih (`--rounds`, `--seed`)
- [x] Statistik P6: p95, bootstrap CI selisih median, Mann-Whitney + Holm, Cliff's delta, autokorelasi dan pergeseran per run; divalidasi terhadap scipy/numpy
- [x] Kebocoran IPK lewat threshold adaptif (9 query): `domain/credential/disclosure.ts`, `DisclosureLedger`, gate di `generateProof`, `ZK_THRESHOLD_STEP` dan `ZK_MIN_ANONYMITY_SET`, eksperimen `pnpm experiment:privacy`
- [x] Perbaiki komentar urutan public signal `variants/issuer.circom` dan salah ketik `simulationnstrates` di `protocol.md`
- [x] Tulis naskah IMRaD (`docs/research/imrad.md`)
- [ ] Ulang P6 dengan harness baru pada mesin idle: `pnpm experiment:p6 --runs=30 --rounds=3`, lalu `pnpm experiment:p6:analyze`
- [ ] Hardening opsional: cek on-curve untuk `R8` di `EdDSAPoseidonVerifier` (mengubah jumlah constraint dan verifier, sehingga seluruh P5/P6 harus diulang)
- [ ] Putuskan kebijakan default disclosure (saat ini mati) dan tampilkan di UI simulasi
- [ ] Jalankan `pnpm test:security` (termasuk `tests/security/mutation-soundness.test.ts`, belum pernah dieksekusi) dan isi hasilnya di bagian 3.2 `docs/research/imrad.md`

## P11 - Feature Flag (`docs/architecture/feature-flag.md`)

Dikerjakan lebih dulu: P12 memakai `Command.feature` dan P13 digerbang oleh flag `auth`. Flag hanya mengatur wiring adapter; use case dan domain inti tidak pernah membaca flag.

**P11.1 Domain**

- [x] `src/domain/feature/`: `FeatureName`, katalog definisi (default, scope, pemilik), `FeatureSet`, `coreProfile()`, `allOn()`
- [x] `resolveFeatureSet(layers)` murni: default < file < alias env legacy < `ZK_FEATURES`; nama tak dikenal ditolak; sumber tiap flag dicatat
- [x] `parseFeatureOverrides` untuk sintaks `auth=on,simulation=off` dan `profile:core|all`
- [x] Unit test tabel untuk presedensi, sintaks, dan error; `boundaries.test.ts` tetap hijau

**P11.2 Konfigurasi dan composition root**

- [x] `features.config.json` di root (versi 1) dan `readFeatureConfig` di `infrastructure/features/`
- [x] `loadFeatures(env)` di `interfaces/composition/`; fail fast bila file rusak
- [x] `ContainerOverrides.features` (default: default katalog, bukan env), `Container.resolveFeatures`, `makeResolveFeatures` di `application/features/`
- [x] Alias `ZK_THRESHOLD_STEP` dan `ZK_MIN_ANONYMITY_SET` menyalakan `disclosure-control` dengan peringatan deprecation; wiring `disclosure` di container hanya bila flag aktif
- [x] `.env.example`: `ZK_FEATURES` dan `ZK_FEATURES_FILE`

**P11.3 CLI**

- [x] `Command.feature?`; `runCli` membangun tabel perintah dari `context.features`; perintah nonaktif keluar dengan exit 1 dan `FEATURE_DISABLED: <feature>` beserta hint; `help` memisahkan perintah nonaktif
- [x] Perintah `features` dengan `--assert-core` (exit 1 dan `MEASUREMENT_PROFILE_VIOLATION` bila ada fitur opsional aktif)
- [x] Test lewat `runCli`: aktif, nonaktif, hint, dan `--assert-core`

**P11.4 HTTP**

- [x] `createApp({ services, features })` memasang router per flag lewat `gate` (`interfaces/http/feature-gate.ts`); `GET /api/features` publik (hanya `name` dan `enabled`, presenter `publicFeaturesView`) dan berada sebelum slot `authenticate` (`features` wajib di `AppOptions`, tanpa default, supaya entry point selalu eksplisit)
- [x] Prefix milik fitur nonaktif membalas 404 `FEATURE_DISABLED` (`{ error, feature }`) dari tabel `FEATURE_ROUTES` (`manual-flow`, `simulation`, `api-docs`); rute inti tidak tersentuh, path tak dikenal tetap `NOT_FOUND`. Prefix `/auth` ditambahkan di P13; `RunRegistry` tetap dibuat (inert) agar tipe `App.runs` tidak berubah
- [x] `docsRoutes` dimuat lazy (`import()` dinamis) hanya bila `api-docs` aktif; `/api/features` dan 404 `FEATURE_DISABLED` ditambahkan ke OpenAPI; `features.show` kini punya `GET /api/features` di manifest dan `docs/ui/operations.md` digenerate ulang
- [x] Banner satu baris saat server start (`formatFeatureBanner`: fitur aktif dan profil); URL Scalar hanya dicetak bila `api-docs` aktif; `createSimulationServices` mengembalikan `features` dan semua pemanggil `createApp` ikut membawanya
- [x] Test matriks flag x rute (`tests/unit/interfaces/http-features.test.ts`): aktif berperilaku sama seperti sekarang, nonaktif membalas 404 `FEATURE_DISABLED`, `coreProfile()`, `allOn()`, rute tidak terdaftar saat nonaktif, `docs` tidak diimpor saat nonaktif

**P11.5 Client (web)**

- [x] `FeatureGateway` di `web/src/application/ports/` (`Container.features`); adapter http (`GET /api/features`, `createHttpFeatures`) dan adapter statis untuk `mock`/`replay` (`createStaticFeatures`: default katalog dan `VITE_FEATURES`, sintaks sama dengan `ZK_FEATURES`; nilai rusak gagal cepat)
- [x] `featuresAtom`, `useFeature`, dan `<Feature name>` (`web/src/features/flags/`); `main.tsx` memuat flag sebelum render dan menampilkan `StartupError` bila gagal
- [x] `Nav` dan `routeAtom` hanya menampilkan rute fitur aktif (`visiblePages`: flag dikombinasikan dengan kapabilitas mode, replay tanpa halaman role); hash ke rute nonaktif jatuh ke rute aktif pertama (`resolvePage`); bila tidak ada halaman aktif, tampil pesan `NoPages`
- [x] Salinan katalog di `web/src/domain/features.ts` dan test sinkronisasi dengan katalog server (`tests/unit/web/feature-catalog-sync.test.ts`, pola `simulation-catalog-sync.test.ts`); test perilaku di `web/tests/features.test.ts`

**P11.6 Isolasi pengukuran** (bagian 9 dokumen)

- [x] `tests/unit/architecture/no-flags-in-core.test.ts`: use case, port, `proof-system/`, `cryptography/`, dan `chain/` tidak mengimpor `feature`
- [x] `tests/unit/architecture/measurement-isolation.test.ts`: `experiments/benchmarks/` dan `experiments/configurations/` tidak mengimpor `interfaces/`, identity, express, jose, atau `node:sqlite`
- [x] Harness: `assertCoreProfile` sebelum warm-up (di luar loop terukur); `--allow-features` hanya untuk eksperimen kontrol; `describeEnvironment()` mencatat `features` ke hasil
- [x] `runBench` mengirim `ZK_FEATURES=profile:core` ke proses anak
- [x] `analyze.ts` menolak membandingkan file hasil dengan profil berbeda kecuali `--cross-profile`
- [ ] Opsional: eksperimen kontrol overhead flag (P6 profil core vs all-on), dilaporkan di `threats-to-validity.md`

**P11.7 Dokumentasi dan finalisasi**

- [x] Tulis `docs/architecture/feature-flag.md`; tambah bagian flag di `docs/command/cli.md`
- [x] Amandemen `docs/ui/contract.md`: 404 `FEATURE_DISABLED` dan `GET /api/features`
- [x] Tambah aturan "flag hanya di wiring" ke konvensi `docs/architecture/overview.md`
- [x] `pnpm check` hijau; jalankan `uvx exolot .` pada file yang diubah

## P12 - CLI First (`docs/architecture/cli-first.md`)

Prasyarat: P11.3 selesai (`Command.feature` dan helper `allOn()` untuk test T1/T2). P12.1 boleh mulai paralel dengan P11.4 sampai P11.7.

**P12.1 Presenters dan manifest**

- [x] Pindahkan `http/views.ts` ke `interfaces/presenters/`, dipakai CLI dan HTTP; key keluaran yang ada tidak dihapus (CLI `challenge`, `prove`, `verify`, `issue` kini memakai presenter; key lama tetap, `tests/e2e/cli-flow.test.ts` diubah dari `toEqual` ke `toMatchObject` karena ada key baru)
- [x] `interfaces/operations.ts` dengan operasi yang sudah ada; test T2 dan T3. `features.show` (CLI-only sampai P11.4) dan field `feature` ditambahkan setelah P11.3

**P12.2 Perintah yang belum ada**

- [x] `issuer-info`, `credentials [--mine]`, `challenges [--verifier-id]` (filter menjadi input `makeListChallenges`), `scenarios`, dan `run` (NDJSON)
- [x] `scenarios` dan `run` bertag `simulation` (`Command.feature` dari P11.3)
- [x] Light read slice (file store saja) untuk perintah baca-saja, tanpa `createContainer`

**P12.3 Parity tests**

- [x] T1 cakupan rute dan T4 paritas perilaku CLI vs HTTP; T5 perintah terdokumentasi; perbaiki temuannya (tanpa `allOn()` karena belum ada; `GET /api/openapi.json` ditambahkan ke `EXEMPT_ROUTES`, `listScenarios` masuk container dan `HttpServices`)

**P12.4 Dokumentasi**

- [x] Daftar semua perintah di `docs/command/cli.md`; generate `docs/ui/operations.md` (T6, `pnpm docs:operations`); tambah kolom CLI di tabel `docs/ui/contract.md`
- [x] Tambah aturan CLI-first dan Definition of Done ke konvensi `docs/architecture/overview.md`

## P13 - Authentication and Authorization (`docs/architecture/authentication.md`)

Prasyarat: P11 (flag `auth`) dan Definition of Done P12. Nomor sub-fase mengikuti dokumen auth setelah renumbering (sebelumnya P11.x).

### P13.1 — Identity Domain

- [x] Implement `role`, `permission`, the role-to-permission matrix, and `can()`.
- [x] Implement user model, password policy, access claims, refresh-session rules, and login throttling.
- [x] Add table-driven unit tests for all domain rules.
- [x] Keep `boundaries.test.ts` passing.

### P13.2 — Application Layer

- [x] Add identity ports.
- [x] Implement login, refresh, logout, authenticate, and change-password use cases.
- [x] Implement create-user, set-role, set-status, reset-password, revoke-sessions, and list-users use cases.
- [x] Add in-memory adapters and tests using a fake `Clock`.

### P13.3 — Infrastructure

- [x] Add `sqlite-database` and migration `0001`.
- [x] Implement SQLite user, refresh-token, and login-attempt repositories.
- [x] Implement `scrypt-password-hasher`.
- [x] Implement `jose-access-token-codec` and add a pinned `jose` dependency.
- [x] Run the repository contract suite against in-memory and SQLite adapters.

### P13.4 — Composition and CLI

- [x] Add `loadIdentityConfig` and `createIdentityContainer`.
- [x] Compose the identity container into `createContainer` only when the `auth` feature flag is enabled (off: no SQLite connection, `ZK_JWT_SECRET` not read).
- [x] Update `.env.example`.
- [x] Add `auth-secret`, `auth-migrate`, `user-*`, and `session-revoke` commands.
- [x] Update `docs/command/cli.md`.

### P13.5 — HTTP Layer

- [x] Implement cookies, `csrfGuard`, `authenticate`, and `requirePermission`; mount them and `/api/auth/*` only when the `auth` feature flag is enabled (off: absent, not bypassed).
- [x] Add `/api/auth/*` routes.
- [x] Protect all existing HTTP routes.
- [x] Add holder credential ownership checks.
- [x] Decide and implement verifier ownership behavior (follow-up decision 4).
- [x] Add error codes and localization keys.
- [x] Add the OpenAPI `cookieAuth` scheme.
- [x] Update `docs/ui/contract.md` (principles 1 and 4), `docs/ui/server.md`, and outdated comments in `config.ts` and `local-only.ts`.
- [x] Add role-by-route, CSRF, and cookie tests.

### P13.6 — Web Application

- [x] Add `AuthGateway` and `sessionAtom`.
- [x] Add single-flight refresh handling to `client.ts`.
- [x] Add `LoginPage` and role-based navigation, shown only when `features.auth` is enabled and the mode is `http`.
- [x] Preserve authentication bypass for `mock` and `replay` modes.

### P13.7 — Documentation and Finalization

- [ ] Add the concise feature document at `docs/architecture/auth.md`.
- [ ] Document holder key-custody limitations in `threats-to-validity.md`.
- [ ] Add the authentication helper to end-to-end tests.
- [ ] Run `uvx exolot .` on changed files, following `docs/architecture/overview.md`.
