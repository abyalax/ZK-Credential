# Setup UI

Setup untuk penggunaan antarmuka web (UI) - alternatif dari CLI.

**Peringatan**: Setup ini hanya untuk penelitian lokal. Hardhat dev key dan trusted setup di bawah ini tidak untuk penggunaan produksi.

## Persiapan Awal

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Setup ZK dan Blockchain

**Static CLI:**
```bash
pnpm setup:zk full && pnpm chain:sync && pnpm chain:build
```

**Interactive Shell:**
```bash
pnpm cli
setup-zk
```

### 3. (Opsional) Clean State untuk Setup Bersih

Jika ingin setup bersih dari awal, hapus state lama terlebih dahulu (lihat [docs/architecture/state-management](../architecture/state-management) untuk detail):

**Static CLI:**
```powershell
pnpm reset-state
```

**Interactive Shell:**
```bash
pnpm cli
reset-state
```

## Menjalankan Server

### Terminal 1: Local Chain

**Static CLI:**
```bash
pnpm chain:node
```

Atau untuk background (log akan muncul di terminal tempat command dijalankan):

```bash
pnpm chain:node:bg
```

**Interactive Shell:**
```bash
pnpm cli
start chain
```

### Terminal 2: Generate Issuer Key dan Deploy Contract

**Static CLI:**
```bash
# Generate issuer key dan print ISSUER_PRIVATE_KEY
pnpm generate:issuer-key

# Deploy IssuerRegistry, Groth16Verifier, dan CredentialVerifier ke chain hardhat node
# (seperti membuat space di blockchain)
# Jalankan sekali saja
pnpm chain:deploy
```

**Interactive Shell:**
```bash
pnpm cli
issuer-key
deploy
```

**Penting**: Salin alamat kontrak yang dicetak ke file `.env` (lihat `.env.example` untuk referensi).

### Terminal 3: Generate Holder Key Pair

**Static CLI:**
```bash
pnpm cli keygen
```

**Interactive Shell:**
```bash
pnpm cli
keygen
```

**Catatan**: Regenerasi holder key akan membatalkan kredensial yang sudah ada. Lihat [docs/architecture/state-management](../architecture/state-management).

### Terminal 4: Register Issuer

**Static CLI:**
```bash
# Register issuer yang sudah di-deploy di contract IssuerRegistry
# Butuh REGISTRY_OWNER_PRIVATE_KEY untuk sign transaction
# Bisa dijalankan berkali-kali untuk issuer berbeda
# Setiap issuer punya ISSUER_ID, ISSUER_NAME, ISSUER_PRIVATE_KEY sendiri
# Ubah credential di env jika ingin register issuer baru
pnpm cli register-issuer
```

**Interactive Shell:**
```bash
pnpm cli
register-issuer
```

### Terminal 5: Setup Database & Authentication (Opsional - memerlukan feature flag auth)

**Static CLI:**
```bash
# Generate JWT secret (32 bytes)
pnpm cli auth-secret

# Set environment variables
pnpm env:set ZK_JWT_SECRET=<generated_secret> ZK_FEATURES=auth=on

# Run database migrations (membuat .zk-state/identity.sqlite)
pnpm cli auth-migrate

# Create users dengan role berbeda
pnpm cli user-create --username admin --role admin --password "admin_password_123"
pnpm cli user-create --username issuer --role issuer --password "issuer_password_123"
pnpm cli user-create --username holder --role holder --password "holder_password_123"
pnpm cli user-create --username verifier --role verifier --password "verifier_password_123"

# List semua users
pnpm cli user-list
```

**Interactive Shell:**
```bash
pnpm cli
auth-secret
# (Set environment variables manually di .env)
auth-migrate
user-create
# (prompts akan muncul untuk username, role, password)
user-create
user-create
user-create
user-list
```

**Catatan**: Untuk autentikasi HTTP server, start server dan login lewat endpoint `/api/auth/login`.

### Terminal 6: HTTP Server (wajib untuk UI)

**Static CLI:**
```bash
pnpm serve
```

**Interactive Shell:**
```bash
pnpm cli
start server
```

Server akan berjalan di `http://127.0.0.1:8787`. Dokumentasi API interaktif tersedia di `http://127.0.0.1:8787/api/docs`.

## Menjalankan UI

### Terminal 7: Web UI

```bash
cd web
cp .env.example .env     # Ubah VITE_API_MODE=http (bawaan mock)
pnpm dev                 # http://localhost:5173
```

### Mode UI

UI memiliki tiga mode yang bisa dipilih lewat `VITE_API_MODE` atau query parameter `?mode=` di URL (query menang atas env):

- **mock**: seluruh event dan "proof" dibuat skrip di browser. Cocok untuk mengembangkan tampilan tanpa chain dan tanpa artefak `pnpm setup:zk`. UI menampilkan banner "Mode mock" karena tidak ada Groth16 sungguhan.
- **http**: UI bicara ke simulation server (`pnpm serve`) lewat proxy `/api` (`VITE_API_PROXY`, bawaan `http://127.0.0.1:8787`). Prasyaratnya sama dengan CLI: artefak `pnpm setup:zk`, chain lokal, dan alamat kontrak di `.env`.
- **replay**: memutar ulang rekaman run sungguhan dari `web/public/recordings/`, tanpa server. Cadangan sidang bila simulation live bermasalah. Rekam dulu dengan `pnpm record:simulation` saat server hidup. Hanya Simulator, hanya skenario yang direkam.

## Skenario Lengkap: Flow Kredensial

Setelah menyelesaikan setup di atas, ikuti flow lengkap ini melalui UI:

### 1. Generate Holder Key Pair (via CLI)

**Static CLI:**
```powershell
pnpm cli keygen
```

**Interactive Shell:**
```bash
pnpm cli
keygen
```

### 2. Register Issuer On-Chain (via CLI)

**Static CLI:**
```powershell
pnpm cli register-issuer
```

**Interactive Shell:**
```bash
pnpm cli
register-issuer
```

### 3. Issue a Credential (via UI)

1. Buka halaman Issuer di UI: `http://localhost:5173/#/issuer`
2. Cek profil di sisi kanan - lencana harus **Terdaftar**
3. Isi form:
   - Student Number: `2210001`
   - Name: `John Doe`
   - Degree: `S1 Teknik Komputer`
   - Graduation Date: `2026-08-01`
   - GPA: `3.75`
4. Klik **Terbitkan kredensial**
5. Kredensial muncul di daftar "Kredensial yang diterbitkan" dan masuk wallet holder

### 4. List Credentials (via UI)

1. Buka halaman Holder di UI: `http://localhost:5173/#/holder`
2. Lihat wallet - kredensial yang diterbitkan akan muncul di sini

### 5. Issue a Challenge (via UI)

1. Buka halaman Verifier di UI: `http://localhost:5173/#/verifier`
2. Klik **Buat challenge**
3. Challenge muncul berstatus _Dibuat_ dengan hitung mundur 5 menit
4. Atur **IPK minimum** kebijakan (bawaan 3.50)
5. ID verifier tetap `verifier-a`

### 6. Generate a Proof (via UI)

1. Kembali ke halaman Holder: `http://localhost:5173/#/holder`
2. Di Wallet, pilih kredensial yang ingin dipakai
3. Pilih **Challenge dari verifier** (hanya challenge berstatus _Dibuat_ yang muncul)
4. Pilih **Threshold IPK** (bawaan 3.50)
5. Klik **Buat proof** dan tunggu pewaktu selesai
6. Lihat durasi, ukuran, dan payload, serta panel "Yang dilihat verifier"
7. Seluruh atribut dihitamkan, yang terbuka hanya klaim "IPK pemegang kredensial ≥ X"
8. Klik **Kirim ke verifier** (untuk tab lain, klik **Salin presentasi**)

### 7. Verify the Proof (via UI)

1. Kembali ke halaman Verifier: `http://localhost:5173/#/verifier`
2. Presentasi dari Holder di tab yang sama masuk otomatis
3. Dari tab lain, tempel JSON-nya di kotak presentasi
4. Klik **Periksa presentasi**
5. Hasilnya _Diterima_, atau "Ditolak: KODE" dengan penjelasan satu kalimat dan waktu periksa

### 8. Test Replay Protection (via UI)

1. Kotak presentasi dikosongkan setelah diperiksa
2. Untuk mengulang, kembali ke Holder, klik **Kirim ke verifier** lagi (atau tempel JSON hasil **Salin presentasi**)
3. Kembali ke Verifier, klik **Periksa presentasi**
4. Hasil yang benar adalah `CHALLENGE_ALREADY_USED`
5. Pemeriksaan kedua dengan kotak kosong hanya menampilkan "Belum ada presentasi"

### 9. Test Threshold Validation (via UI)

1. Di halaman Issuer, terbitkan kredensial baru dengan GPA 3.75
2. Di halaman Verifier, buat challenge baru dengan IPK minimum 3.90
3. Di halaman Holder, coba buat proof dengan threshold 3.90
4. Sistem akan menolak dengan pesan "IPK pada kredensial ini di bawah threshold"

## Pengelolaan Database (via CLI)

### Perintah Database

**Static CLI:**
```powershell
# List semua users
pnpm cli db-users

# List semua refresh tokens
pnpm cli db-refresh-tokens

# List semua login attempts
pnpm cli db-login-attempts

# List semua tables
pnpm cli db-tables

# Show table schema
pnpm cli db-schema --table users

# Delete a user
pnpm cli db-delete-user --id <user_id>

# Delete a refresh token
pnpm cli db-delete-refresh-token --id <token_id>

# Delete a login attempt
pnpm cli db-delete-login-attempt --key <attempt_key>
```

**Interactive Shell:**
```bash
pnpm cli
db-users
db-refresh-tokens
db-login-attempts
db-tables
db-schema --table users
db-delete-user --id <user_id>
db-delete-refresh-token --id <token_id>
db-delete-login-attempt --key <attempt_key>
```

## Pengelolaan User (via CLI)

**Static CLI:**
```powershell
# Change user role
pnpm cli user-set-role --username holder --role issuer

# Disable a user
pnpm cli user-disable --username holder

# Enable a user
pnpm cli user-enable --username holder

# Reset user password
pnpm cli user-reset-password --username holder --password "new_password_123"

# Revoke all sessions for a user
pnpm cli session-revoke --username holder
```

**Interactive Shell:**
```bash
pnpm cli
user-set-role --username holder --role issuer
user-disable --username holder
user-enable --username holder
user-reset-password --username holder --password "new_password_123"
session-revoke --username holder
```

## Quick Full Flow Test

Untuk testing otomatis flow lengkap (via CLI):

```powershell
# Versi manual (memerlukan chain node sudah berjalan)
pnpm test:cli-full-flow

# Versi otomatis (menangani setup dan cleanup)
pnpm test:cli-full-flow:auto
```

## Cleanup

**Static CLI:**
```powershell
# Stop background chain node
pnpm chain:node:stop

# Opsional: Clean semua state (kredensial, challenges, proofs, database)
pnpm reset-state
```

**Interactive Shell:**
```bash
pnpm cli
stop chain
reset-state
```

## Perbedaan CLI vs UI

| Operasi              | Static CLI                                                  | Interactive Shell            | UI                     |
| -------------------- | ----------------------------------------------------------- | ----------------------------- | ---------------------- |
| Install dependencies | `pnpm install`                                              | -                             | `pnpm install`         |
| Setup ZK & chain     | `pnpm setup:zk full && pnpm chain:sync && pnpm chain:build` | `pnpm cli` → `setup-zk`      | Sama                   |
| Start chain          | `pnpm chain:node`                                           | `pnpm cli` → `start chain`   | Sama                   |
| Generate issuer key  | `pnpm generate:issuer-key`                                  | `pnpm cli` → `issuer-key`    | Sama                   |
| Deploy contracts     | `pnpm chain:deploy`                                         | `pnpm cli` → `deploy`        | Sama                   |
| Generate holder key  | `pnpm cli keygen`                                           | `pnpm cli` → `keygen`        | Sama                   |
| Register issuer      | `pnpm cli register-issuer`                                  | `pnpm cli` → `register-issuer` | Sama                   |
| Issue credential     | `pnpm cli issue --flags`                                    | `pnpm cli` → `issue`         | Halaman Issuer di UI   |
| Create challenge     | `pnpm cli challenge --verifier-id`                          | `pnpm cli` → `challenge`     | Halaman Verifier di UI |
| Generate proof       | `pnpm cli prove --flags`                                    | `pnpm cli` → `prove`         | Halaman Holder di UI   |
| Verify proof         | `pnpm cli verify --flags`                                   | `pnpm cli` → `verify`        | Halaman Verifier di UI |
| Database auth        | `pnpm cli auth-*`                                           | `pnpm cli` → `auth-*`        | Sama                   |
| Start server         | `pnpm serve`                                                | `pnpm cli` → `start server`  | Sama (wajib untuk UI)  |
| Reset state          | `pnpm reset-state`                                          | `pnpm cli` → `reset-state`   | -                      |
| Run UI               | -                                                           | -                             | `cd web && pnpm dev`   |

## Mode Tambahan: Simulator

UI menyediakan halaman Simulator (`#/simulator`) untuk menjalankan skenario secara otomatis:

1. Pilih **Konfigurasi**: A, SD, atau B1 sampai B4
2. Pilih **Skenario** dari daftar yang dikelompokkan per kategori
3. Nyalakan **Langkah per langkah** untuk menjelaskan sambil jalan
4. Klik **Jalankan** untuk menjalankan skenario
5. Lihat hasil di panel kanan: Langkah, Yang diketahui verifier, dan Bandingkan

Untuk detail lengkap, lihat [walkthrough.md](walkthrough.md).
