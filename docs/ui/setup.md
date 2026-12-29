# Setup UI

Panduan setup dan penggunaan antarmuka web (UI), sebagai alternatif dari CLI.

> **Peringatan:** Setup ini hanya untuk penelitian lokal. Hardhat dev key dan trusted setup yang digunakan di sini tidak untuk penggunaan produksi.

Dokumen ini memisahkan instruksi berdasarkan cara menjalankan CLI:
- **Static CLI** — setiap perintah dijalankan langsung dari terminal.
- **Interactive Shell** — masuk ke shell CLI melalui `pnpm cli`, lalu jalankan perintah di dalam shell tersebut.

Pilih salah satu metode dan ikuti bagian tersebut secara konsisten. Bagian UI dan alur pengujian setelah setup berlaku untuk kedua metode.

---

## 1. Persiapan Awal

### 1.1 Install dependencies

Jalankan dari root repository:

```bash
pnpm install
```

### 1.2 Pilih metode CLI

Gunakan salah satu jalur berikut untuk menjalankan seluruh perintah setup dan administrasi CLI.

- [Metode A — Static CLI](#2-metode-a--static-cli)
- [Metode B — Interactive Shell](#3-metode-b--interactive-shell)

---

## 2. Metode A — Static CLI

Pada metode ini, setiap perintah dijalankan langsung dari terminal. Tidak perlu membuka shell interaktif `pnpm cli`.

### 2.1 Setup ZK dan blockchain

```bash
pnpm setup:zk full
pnpm chain:sync
pnpm chain:build
```

### 2.2 (Opsional) Reset state

Jika ingin memulai dari state bersih, jalankan:

```powershell
pnpm reset-state
```

Lihat [state management](../architecture/state-management.md) untuk detail state yang dihapus dan dikelola.

### 2.3 Terminal 1 — Jalankan local chain

```bash
pnpm chain:node
```

Alternatif untuk menjalankan chain node di background:

```bash
pnpm chain:node:bg
```

### 2.4 Terminal 2 — Generate issuer key dan deploy contract

Generate issuer key dan tampilkan `ISSUER_PRIVATE_KEY`:

```bash
pnpm generate:issuer-key
```

Deploy `IssuerRegistry`, `Groth16Verifier`, dan `CredentialVerifier` ke Hardhat node. Jalankan deployment satu kali saja:

```bash
pnpm chain:deploy
```

Salin alamat kontrak yang dicetak ke file `.env`. Gunakan `.env.example` sebagai referensi.

### 2.5 Terminal 3 — Generate holder key pair

```bash
pnpm cli keygen
```

> **Catatan:** Regenerasi holder key akan membatalkan kredensial yang sudah ada. Lihat [state management](../architecture/state-management.md).

### 2.6 Terminal 4 — Register issuer

Register issuer yang sudah di-deploy ke contract `IssuerRegistry`:

```bash
pnpm cli register-issuer
```

Perintah ini membutuhkan `REGISTRY_OWNER_PRIVATE_KEY` untuk menandatangani transaksi. Perintah dapat dijalankan berulang kali untuk issuer yang berbeda. Setiap issuer memiliki `ISSUER_ID`, `ISSUER_NAME`, dan `ISSUER_PRIVATE_KEY` sendiri. Ubah nilai environment jika ingin mendaftarkan issuer baru.

### 2.7 Terminal 5 — Setup database dan authentication (opsional)

Bagian ini hanya diperlukan jika feature flag authentication diaktifkan.

Generate JWT secret (32 bytes):

```bash
pnpm cli auth-secret
```

Atur environment variable menggunakan secret yang dihasilkan:

```bash
pnpm env:set ZK_JWT_SECRET=<generated_secret> ZK_FEATURES=auth=on
```

Jalankan migration database. Perintah ini membuat `.zk-state/identity.sqlite`:

```bash
pnpm cli auth-migrate
```

Buat user dengan role yang berbeda:

```bash
pnpm cli user-create --username admin --role admin --password "admin_password_123"
pnpm cli user-create --username issuer --role issuer --password "issuer_password_123"
pnpm cli user-create --username holder --role holder --password "holder_password_123"
pnpm cli user-create --username verifier --role verifier --password "verifier_password_123"
```

Lihat daftar user:

```bash
pnpm cli user-list
```

Untuk autentikasi HTTP server, jalankan server lalu login melalui endpoint `/api/auth/login`.

### 2.8 Terminal 6 — Jalankan HTTP server

HTTP server wajib berjalan untuk menggunakan UI dalam mode `http`:

```bash
pnpm serve
```

Server berjalan di `http://127.0.0.1:8787`. Dokumentasi API interaktif tersedia di `http://127.0.0.1:8787/api/docs`.

---

## 3. Metode B — Interactive Shell

Pada metode ini, buka shell interaktif satu kali. Seluruh perintah CLI berikutnya dijalankan di dalam shell tersebut, bukan dari terminal biasa.

### 3.1 Buka interactive shell

Dari root repository:

```bash
pnpm cli
```

Prompt CLI akan menerima perintah-perintah pada subbagian berikut.

### 3.2 Setup ZK dan blockchain

```text
setup-zk
```

### 3.3 (Opsional) Reset state

Untuk memulai dari state bersih:

```text
reset-state
```

Lihat [state management](../architecture/state-management.md) untuk detail state yang dihapus dan dikelola.

### 3.4 Terminal 1 — Jalankan local chain

Di interactive shell:

```text
start chain
```

### 3.5 Terminal 2 — Generate issuer key dan deploy contract

Generate issuer key:

```text
issuer-key
```

Deploy `IssuerRegistry`, `Groth16Verifier`, dan `CredentialVerifier`:

```text
deploy
```

Jalankan deployment satu kali saja. Salin alamat kontrak yang dicetak ke file `.env`. Gunakan `.env.example` sebagai referensi.

### 3.6 Terminal 3 — Generate holder key pair

```text
keygen
```

> **Catatan:** Regenerasi holder key akan membatalkan kredensial yang sudah ada. Lihat [state management](../architecture/state-management.md).

### 3.7 Terminal 4 — Register issuer

```text
register-issuer
```

Perintah ini membutuhkan `REGISTRY_OWNER_PRIVATE_KEY` untuk menandatangani transaksi. Perintah dapat dijalankan berulang kali untuk issuer yang berbeda. Setiap issuer memiliki `ISSUER_ID`, `ISSUER_NAME`, dan `ISSUER_PRIVATE_KEY` sendiri. Ubah nilai environment jika ingin mendaftarkan issuer baru.

### 3.8 Terminal 5 — Setup database dan authentication (opsional)

Bagian ini hanya diperlukan jika feature flag authentication diaktifkan.

Generate JWT secret:

```text
auth-secret
```

Atur environment variable secara manual di `.env`:

```dotenv
ZK_JWT_SECRET=<generated_secret>
ZK_FEATURES=auth=on
```

Jalankan migration database:

```text
auth-migrate
```

Buat user. Shell akan meminta username, role, dan password melalui prompt:

```text
user-create
user-create
user-create
user-create
```

Jalankan `user-create` empat kali untuk membuat user dengan role `admin`, `issuer`, `holder`, dan `verifier`.

Lihat daftar user:

```text
user-list
```

Untuk autentikasi HTTP server, jalankan server lalu login melalui endpoint `/api/auth/login`.

### 3.9 Terminal 6 — Jalankan HTTP server

HTTP server wajib berjalan untuk menggunakan UI dalam mode `http`:

```text
start server
```

Server berjalan di `http://127.0.0.1:8787`. Dokumentasi API interaktif tersedia di `http://127.0.0.1:8787/api/docs`.

---

## 4. Menjalankan Web UI

Bagian ini sama untuk Static CLI dan Interactive Shell.

### Terminal 7 — Web UI

Buka terminal baru dari root repository:

```bash
cd apps/web
cp .env.example .env
```

Ubah `VITE_API_MODE` di `apps/web/.env` menjadi `http` jika ingin menggunakan simulation server. Nilai bawaan adalah `mock`.

Jalankan development server:

```bash
pnpm dev
```

UI tersedia di `http://localhost:5173`.

### Mode UI

Mode dapat dipilih melalui `VITE_API_MODE` atau query parameter `?mode=` pada URL. Query parameter memiliki prioritas lebih tinggi daripada environment variable.

| Mode     | Perilaku                                                                                                                                                                                                                | Prasyarat                                                                                                                                    |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `mock`   | Seluruh event dan proof dibuat oleh script di browser. Cocok untuk pengembangan tampilan tanpa chain dan tanpa artefak `pnpm setup:zk`. UI menampilkan banner **Mode mock** karena tidak menggunakan Groth16 sungguhan. | Web UI saja.                                                                                                                                 |
| `http`   | UI berkomunikasi dengan simulation server melalui proxy `/api`.                                                                                                                                                         | Artefak `pnpm setup:zk`, local chain, dan alamat kontrak di `.env`.                                                                          |
| `replay` | Memutar ulang rekaman run sungguhan dari `apps/web/public/recordings/`, tanpa server. Berguna sebagai cadangan demonstrasi jika simulasi live bermasalah.                                                                    | Rekaman yang dibuat dengan `pnpm record:simulation` ketika server berjalan. Hanya halaman Simulator dan skenario yang direkam yang tersedia. |

Proxy API menggunakan `VITE_API_PROXY`, dengan nilai bawaan `http://127.0.0.1:8787`.

---

## 5. Skenario Lengkap — Credential Flow

Setelah setup selesai, jalankan alur berikut melalui UI. Langkah CLI pada bagian ini ditulis untuk kedua metode agar dapat diikuti tanpa kembali ke bagian setup.

### 5.1 Generate holder key pair

**Static CLI:**

```bash
pnpm cli keygen
```

**Interactive Shell:**

```text
keygen
```

### 5.2 Register issuer on-chain

**Static CLI:**

```bash
pnpm cli register-issuer
```

**Interactive Shell:**

```text
register-issuer
```

### 5.3 Issue a credential (UI)

1. Buka halaman Issuer: `http://localhost:5173/#/issuer`.
2. Periksa profil di sisi kanan. Lencana harus menunjukkan status **Terdaftar**.
3. Isi form:
   - Student Number: `2210001`
   - Name: `John Doe`
   - Degree: `S1 Teknik Komputer`
   - Graduation Date: `2026-08-01`
   - GPA: `3.75`
4. Klik **Terbitkan kredensial**.
5. Kredensial akan muncul di daftar **Kredensial yang diterbitkan** dan masuk ke wallet holder.

### 5.4 List credentials (UI)

1. Buka halaman Holder: `http://localhost:5173/#/holder`.
2. Periksa wallet. Kredensial yang diterbitkan seharusnya muncul di sana.

### 5.5 Issue a challenge (UI)

1. Buka halaman Verifier: `http://localhost:5173/#/verifier`.
2. Klik **Buat challenge**.
3. Challenge muncul dengan status _Dibuat_ dan hitung mundur lima menit.
4. Atur kebijakan **IPK minimum**. Nilai bawaan adalah `3.50`.
5. ID verifier tetap `verifier-a`.

### 5.6 Generate a proof (UI)

1. Kembali ke halaman Holder: `http://localhost:5173/#/holder`.
2. Di Wallet, pilih kredensial yang akan digunakan.
3. Pilih **Challenge dari verifier**. Hanya challenge dengan status _Dibuat_ yang ditampilkan.
4. Pilih **Threshold IPK**. Nilai bawaan adalah `3.50`.
5. Klik **Buat proof** dan tunggu proses selesai.
6. Periksa durasi, ukuran, payload, serta panel **Yang dilihat verifier**.
7. Seluruh atribut dihitamkan. Hanya klaim bahwa **IPK pemegang kredensial ≥ X** yang dibuka.
8. Klik **Kirim ke verifier**. Jika menggunakan tab berbeda, klik **Salin presentasi**.

### 5.7 Verify the proof (UI)

1. Buka kembali halaman Verifier: `http://localhost:5173/#/verifier`.
2. Jika Holder dan Verifier berada di tab yang sama, presentasi akan masuk secara otomatis.
3. Jika menggunakan tab berbeda, tempel JSON presentasi ke kotak presentasi.
4. Klik **Periksa presentasi**.
5. Hasil yang diharapkan adalah _Diterima_, atau pesan `Ditolak: KODE` beserta penjelasan singkat dan waktu pemeriksaan.

### 5.8 Test replay protection (UI)

1. Kotak presentasi akan dikosongkan setelah pemeriksaan.
2. Untuk mengirim ulang, kembali ke Holder dan klik **Kirim ke verifier** lagi, atau tempel JSON dari **Salin presentasi**.
3. Kembali ke Verifier dan klik **Periksa presentasi**.
4. Hasil yang diharapkan adalah `CHALLENGE_ALREADY_USED`.
5. Jika pemeriksaan dilakukan ketika kotak kosong, UI hanya menampilkan **Belum ada presentasi**.

### 5.9 Test threshold validation (UI)

1. Di halaman Issuer, terbitkan credential baru dengan GPA `3.75`.
2. Di halaman Verifier, buat challenge baru dengan IPK minimum `3.90`.
3. Di halaman Holder, coba buat proof dengan threshold `3.90`.
4. Sistem seharusnya menolak proses dengan pesan **IPK pada kredensial ini di bawah threshold**.

---

## 6. Pengelolaan Database

Perintah berikut dapat dijalankan kapan saja setelah database tersedia.

### Static CLI

Jalankan setiap perintah dari terminal:

```bash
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

### Interactive Shell

Jalankan `pnpm cli` terlebih dahulu, kemudian masukkan perintah berikut satu per satu:

```text
db-users
db-refresh-tokens
db-login-attempts
db-tables
db-schema --table users
db-delete-user --id <user_id>
db-delete-refresh-token --id <token_id>
db-delete-login-attempt --key <attempt_key>
```

---

## 7. Pengelolaan User

### Static CLI

```bash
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

### Interactive Shell

Jalankan `pnpm cli` terlebih dahulu, kemudian masukkan perintah berikut satu per satu:

```text
user-set-role --username holder --role issuer
user-disable --username holder
user-enable --username holder
user-reset-password --username holder --password "new_password_123"
session-revoke --username holder
```

---

## 8. Quick Full Flow Test

Untuk menjalankan pengujian otomatis alur lengkap melalui CLI:

```bash
# Manual: local chain harus sudah berjalan
pnpm test:cli-full-flow

# Otomatis: menangani setup dan cleanup
pnpm test:cli-full-flow:auto
```

---

## 9. Cleanup

### Static CLI

Jalankan dari terminal:

```bash
# Stop background chain node
pnpm chain:node:stop

# Opsional: hapus seluruh state (credentials, challenges, proofs, database)
pnpm reset-state
```

### Interactive Shell

Jalankan `pnpm cli` terlebih dahulu:

```text
stop chain
reset-state
```

---

## 10. Simulator

UI menyediakan halaman Simulator (`http://localhost:5173/#/simulator`) untuk menjalankan skenario secara otomatis.

1. Pilih **Konfigurasi**: `A`, `SD`, atau `B1` sampai `B4`.
2. Pilih **Skenario** dari daftar yang dikelompokkan berdasarkan kategori.
3. Aktifkan **Langkah per langkah** jika ingin penjelasan ditampilkan selama skenario berjalan.
4. Klik **Jalankan**.
5. Periksa hasil pada panel kanan: **Langkah**, **Yang diketahui verifier**, dan **Bandingkan**.

Untuk detail lebih lanjut, lihat [walkthrough.md](walkthrough.md).
