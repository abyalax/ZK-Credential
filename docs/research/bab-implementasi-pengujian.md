# Draf Bab Implementasi dan Pengujian

Draf dari hasil P5 (skenario serangan) dan P6 (kinerja dan ablation). Angka P6 diambil dari
`experiments/results/2026-12-28-222815/gas/p6-table.md`. Angka P5 dari
`experiments/results/2026-12-28-212520/scenarios/p5-summary.csv`.

## 4.1 Implementasi

Sistem dibangun dengan TypeScript, circuit Circom 2, Groth16 pada BN254 (snarkjs), dan kontrak Solidity
yang dijalankan di Hardhat lokal. Arsitektur memakai Modular Architecture dengan Functional Core dan
Imperative Shell (`docs/architecture/overview.md`). Spesifikasi statement, encoding, dan varian
circuit ada di `docs/protocol/protocol.md`.

Empat varian circuit membentuk tangga ablation: `threshold` (B1), `issuer` (B2), `holder` (B3), dan
`full` (B4, model usulan). Konfigurasi A adalah baseline tanda tangan digital tanpa ZKP dengan
pengungkapan penuh. Kredensial adalah komitmen Poseidon atas sembilan atribut, ditandatangani issuer
dengan EdDSA-Poseidon. Kunci holder diturunkan sebagai `Poseidon(holderPrivateKey)`. Challenge
berukuran 31 byte, terikat verifier, sekali pakai, dan disimpan off-chain (alur hybrid). Registry issuer
dan verifikasi Groth16 berjalan di kontrak `IssuerRegistry` dan `CredentialVerifier`. Kontrak tidak menyimpan status challenge.

Antarmuka berupa CLI (`keygen`, `register-issuer`, `issue`, `challenge`, `prove`, `verify`, `bench`)
dengan state di `.zk-state/` (`docs/cli/command.md`). Server HTTP (Express), UI web (React), dan penyimpanan identitas SQLite juga
ada sebagai demo, tetapi tidak termasuk objek evaluasi.

## 4.2 Pengujian keamanan (P5)

Katalog berisi 26 skenario: 4 honest dan 22 serangan, dalam kategori threshold, issuer, holder, replay,
dan malformed (`experiments/scenarios/catalog.ts`). Tiap skenario dijalankan pada B1-B4 dengan proof
Groth16 nyata. Setiap celah yang terbuka pada varian tertentu dicatat di katalog (`openIn`), dan
`tests/security/attack-scenarios.test.ts` gagal bila hasil menyimpang dari katalog.

Hasil terukur (`pnpm experiment:p5`, 2026-12-28):

| Konfigurasi | Verification success rate | Serangan terbuka | Serangan ditolak | Attack rejection rate |
| ----------- | ------------------------- | ---------------- | ---------------- | --------------------- |
| B1          | 4/4 = 100%                | 9 dari 22        | 13               | 13/22 = 59,1%         |
| B2          | 4/4 = 100%                | 6 dari 22        | 16               | 16/22 = 72,7%         |
| B3          | 4/4 = 100%                | 3 dari 22        | 19               | 19/22 = 86,4%         |
| B4          | 4/4 = 100%                | 0 dari 22        | 22               | 22/22 = 100%          |

Tidak ada skenario yang menyimpang dari katalog (kolom `unexpected` kosong pada semua konfigurasi).

Celah B1 adalah `credential-tampered`, `signature-other-issuer`, `signature-malformed`, tiga skenario
holder, dan tiga skenario replay yang berbasis relabel (`replay-relabelled-challenge`,
`relay-to-other-verifier`, `claims-challenge-out-of-field`). B2 menutup tiga yang pertama, B3 menutup
tiga skenario holder, dan B4 menutup tiga skenario replay.

Hanya B4 yang menolak semua serangan, sedangkan semua konfigurasi menerima seluruh skenario honest.
Data per skenario ada di `p5-attack-scenarios.csv` dan `.json` pada folder hasil yang sama.

## 4.3 Evaluasi kinerja (P6)

Protokol: 5 warm-up dan 30 pengukuran per konfigurasi, hanya di Node 22.23.5 pada Windows
(win32 10.0.26300, Intel Core i5-13420H, 23,7 GB RAM), circom 2.2.3, snarkjs 0.7.6.

| Config | Constraint | Prove ms (rerata ± std) | Verify ms (rerata ± std) | Proof B | Payload B | Peak RSS MB | Gas     |
| ------ | ---------- | ----------------------- | ------------------------ | ------- | --------- | ----------- | ------- |
| A      | -          | -                       | 18,05 ± 0,58             | 255     | 580       | 364,7       | -       |
| SD     | -          | 0,1 ± 0,0               | 0,21 ± 0,03              | 436     | 1.204     | 151,2       | -       |
| B1     | 62         | 42,6 ± 3,3              | 10,08 ± 1,97             | 721     | 755       | 490,3       | -       |
| B2     | 9.896      | 436,3 ± 18,4            | 8,46 ± 1,19              | 721     | 834       | 762,2       | -       |
| B3     | 10.311     | 453,7 ± 21,0            | 8,54 ± 1,20              | 721     | 834       | 769,0       | -       |
| B4     | 10.313     | 446,9 ± 15,3            | 8,58 ± 1,46              | 724     | 919       | 753,5       | 251.386 |

Overhead per langkah (rerata):

| Langkah | Δ constraint | Δ prove (ms) | Δ verify (ms) | Δ payload (B) |
| ------- | ------------ | ------------ | ------------- | ------------- |
| B1 → B2 | 9.834        | +393,6       | −1,61         | +79           |
| B2 → B3 | 415          | +17,5        | +0,07         | 0             |
| B3 → B4 | 2            | −6,8         | +0,05         | +85           |
| A → B4  | -            | +446,9       | −9,47         | +339          |

Pembahasan:

- Biaya terbesar datang dari verifikasi tanda tangan issuer di dalam circuit: 9.834 constraint, dan
  median waktu prove naik sekitar 390 ms dari B1 ke B2. Waktu verifikasi tidak naik (B2 sekitar 2 ms
  lebih cepat daripada B1).
- Holder binding menambah 415 constraint (+4,2%) dan replay binding hanya 2 constraint. Selisih waktu
  prove B2 → B3 kecil (3 sampai 19 ms) dan hanya terbedakan pada dua dari empat run; B3 → B4 tidak
  pernah terbedakan.
- Ukuran proof hampir sama di semua konfigurasi Groth16 (sekitar 720 byte). Payload tumbuh karena
  public signals bertambah.
- B4 membuktikan dalam sekitar 447 ms dan memverifikasi dalam sekitar 8,6 ms. Konfigurasi A tidak
  butuh pembuktian, tetapi verifikasinya lebih lambat (sekitar 18 ms) dan membuka seluruh atribut.
- Gas B4 sebesar 251.386 adalah `estimateGas` di Hardhat in-process, bukan transaksi yang di-mine di
  jaringan publik. Challenge dicek dan dikonsumsi off-chain sehingga tidak memakai gas.
- Biaya sekali bayar (`experiments/results/2026-12-28-220033/`): deploy `IssuerRegistry` 154.329 gas,
  `Groth16Verifier` 406.940, `CredentialVerifier` 257.588 (total 818.857); `addIssuer` 45.388 gas.

## 4.4 Ancaman terhadap validitas

Ringkasan di `docs/research/threats-to-validity.md`: ceremony ptau lokal satu kontributor, challenge
store in-memory pada benchmark, data sintetis dengan satu atribut numerik, memori berupa peak RSS
seluruh proses, dan hasil terikat pada perangkat keras yang dicatat.
