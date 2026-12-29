# Verifikasi Validitas Ijazah Digital Berbasis zk-SNARK dengan Perlindungan Privasi, Issuer Signature Binding, Holder-Key Binding, dan Replay Protection

Naskah IMRaD. Semua angka berasal dari hasil yang tersimpan di `experiments/results/` dan dapat dihasilkan ulang dengan perintah yang disebut di tiap bagian. Rumus memakai format Obsidian. Bagian yang bergantung pada sumber yang belum diverifikasi diberi tanda **[verifikasi]**.

## Abstrak

Verifikasi ijazah konvensional memaksa pemegang membuka seluruh dokumen, padahal verifier sering hanya perlu tahu satu fakta, misalnya IPK memenuhi ambang tertentu. Zero-knowledge proof (ZKP) dapat membuktikan fakta itu tanpa membuka nilainya, tetapi ZKP saja tidak membuktikan bahwa nilai tersebut berasal dari kredensial yang diterbitkan institusi sah, tidak mencegah salinan kredensial dipakai pihak lain, dan tidak mencegah proof yang sudah diterima diputar ulang. Penelitian ini membangun dan mengevaluasi prototipe berbasis Groth16 (Circom 2, snarkjs) yang menggabungkan tiga mekanisme dalam satu circuit: _issuer signature binding_ (EdDSA-Poseidon di dalam circuit), _holder-key binding_ (pengetahuan preimage Poseidon dari kunci yang tercantum di kredensial), dan _challenge-based replay protection_ (challenge dan identitas verifier sebagai public input yang terikat). Evaluasi memakai empat konfigurasi ablation (B1 sampai B4), dua pembanding non-ZKP (tanda tangan digital terbuka dan SD-JWT), 22 skenario serangan dengan proof Groth16 sungguhan, dan pengukuran performa.

Model usulan (10.313 constraint) menolak 22 dari 22 serangan, sedangkan tiga konfigurasi ablation menolak 13, 16, dan 19 serangan. Biaya terbesar muncul pada langkah issuer binding: membuktikan tanda tangan di dalam circuit menaikkan constraint dari 62 menjadi 9.896 dan waktu pembuktian median sekitar 0,39 detik (interval bootstrap 95%: 382 sampai 398 ms). Holder binding dan replay protection menambah 415 dan 2 constraint. Selisih waktu untuk kedua langkah itu kecil (di bawah 20 ms) dan tidak konsisten: holder binding terbedakan hanya pada dua dari empat run, replay protection tidak pernah. Audit juga menemukan celah privasi yang tidak tertangkap oleh katalog serangan: klaim "verifier hanya tahu ambang $T$" berlaku per proof, tetapi verifier yang memilih $T$ secara adaptif dapat memulihkan IPK persis dalam $\lceil \log_2 401 \rceil = 9$ permintaan. Kontrol pengungkapan kumulatif di sisi holder (grid ambang dan himpunan anonimitas minimum) menjaga himpunan anonimitas di atas 50 nilai terhadap penyerang yang mengetahui IPK, dengan biaya ambang di atas 3,50 tidak dapat dibuktikan. Kami juga menunjukkan dan memperbaiki beberapa cacat pada artefak eksperimen yang memengaruhi validitas pengukuran. Kontribusi dan batasan: prototipe memakai data sintetis, ceremony satu kontributor, dan tidak mencakup revocation.

**Kata kunci:** zk-SNARK, Groth16, kredensial akademik, selective disclosure, holder binding, replay protection, EdDSA-Poseidon, ablation.

## Abstract

Conventional diploma verification forces the holder to reveal the whole document, although a verifier often needs a single fact, such as a GPA above a threshold. Zero-knowledge proofs can show that fact without revealing the value, but a proof alone does not show that the value comes from a credential issued by a legitimate institution, does not stop a copied credential from being used by someone else, and does not stop an accepted proof from being replayed. We build and evaluate a Groth16 prototype (Circom 2, snarkjs) that combines three mechanisms in one circuit: issuer signature binding (EdDSA-Poseidon verified in the circuit), holder-key binding (knowledge of a Poseidon preimage of the key committed in the credential), and challenge-based replay protection (challenge and verifier identity as bound public inputs). The evaluation uses four ablation configurations, two non-ZKP comparators (an open digital signature and SD-JWT), 22 attack scenarios run with real Groth16 proofs, and performance measurements. The proposed model (10,313 constraints) rejects 22 of 22 attacks, against 13, 16 and 19 for the ablation configurations. The issuer step dominates the cost (62 to 9,896 constraints, about 0.39 s more median proving time, 95% bootstrap interval 382 to 398 ms); the holder and replay steps add 415 and 2 constraints, and their time differences are under 20 ms and inconsistent across runs. An audit also found a privacy gap that the attack catalogue does not contain: the claim that the verifier learns only the threshold $T$ holds per proof, but a verifier choosing $T$ adaptively recovers the exact GPA in 9 requests. A holder-side cumulative disclosure control keeps the anonymity set at 50 values or more against an adversary that knows the GPA, at the price of thresholds above 3.50. We also report and fix defects in the experiment harness that affect measurement validity. The prototype uses synthetic data, a single-contributor setup ceremony, and excludes revocation.

**Keywords:** zk-SNARK, Groth16, academic credentials, selective disclosure, holder binding, replay protection, EdDSA-Poseidon, ablation.

---

## 1. Pendahuluan

### 1.1 Latar belakang dan masalah

Ijazah dan transkrip biasanya diverifikasi dengan menyerahkan salinan lengkap, sehingga verifier menerima nama, nomor mahasiswa, seluruh nilai, dan tanggal lulus meski hanya butuh satu keputusan: apakah pemegang lulus dengan IPK minimal tertentu. Prinsip minimisasi data menuntut verifier hanya menerima apa yang diperlukan. Pada ekosistem kredensial terverifikasi, kebutuhan ini dijawab dengan _selective disclosure_. Standar SD-JWT ([RFC 9901](https://www.rfc-editor.org/info/rfc9901/)) membuka sebagian klaim dari JWT yang ditandatangani issuer lewat _salted hash_, tetapi klaim yang dibuka tetap berupa nilai asli: verifier yang meminta bukti IPK menerima IPK-nya.

Zero-knowledge proof menggeser model itu dari membuka nilai ke membuktikan predikat atas nilai. Sebuah zk-SNARK dapat membuktikan $\text{IPK} \ge T$ tanpa membuka IPK. Namun proof atas predikat saja tidak cukup untuk verifikasi ijazah. Tiga celah muncul.

1. **Keaslian.** Proof hanya menyatakan bahwa ada nilai yang memenuhi predikat. Tanpa keterikatan pada tanda tangan issuer, pemegang dapat membuktikan predikat atas nilai yang ia karang.
2. **Kepemilikan.** Kredensial yang dapat disalin dapat dipakai siapa saja yang memegang salinannya.
3. **Replay.** Proof yang valid dan pernah diterima dapat dikirim ulang ke sesi atau verifier lain.

Usulan penelitian ini mengutip temuan iSemantic (2026) bahwa holder-key binding dan replay protection belum ada pada prototipe yang dievaluasi **[verifikasi]**.

### 1.2 Karya terkait

ZKBAR-V ([Berrios Moya, Ayoade, Uddin, Sensors 2025](https://doi.org/10.3390/s25113450)) mengusulkan kerangka verifikasi rekam akademik berbasis ZKP pada smart contract zkEVM, dengan DID, IPFS, dan arsitektur dua blockchain, dan menekankan interoperabilitas serta kepatuhan GDPR. Kerangka itu bersifat sistem dan arsitektur; penelitian ini berfokus pada satu circuit dan pada evaluasi kuantitatif tiap mekanisme keamanan. Karya lain yang dirujuk proposal (DIAR 2024, VeriZKP 2026, verifikasi kredensial lintas negara 2025, IEEE ICICT dan iSemantic 2026) belum dibaca ulang untuk naskah ini, sehingga perbandingan rincinya ditunda **[verifikasi]**. Sebagai pembanding non-ZKP kami memakai SD-JWT dengan key binding dari RFC 9901. Groth16 mengikuti Groth (2016), hash dalam circuit adalah Poseidon (Grassi dkk., USENIX Security 2021), dan tanda tangan issuer adalah EdDSA ([RFC 8032](https://www.rfc-editor.org/info/rfc8032)) varian Poseidon pada kurva BabyJubJub dari circomlib **[verifikasi nomor halaman dan edisi]**.

### 1.3 Celah penelitian dan kontribusi

Celah yang ditutup: (a) belum ada evaluasi yang mengintegrasikan ketiga mekanisme dalam satu circuit untuk kredensial akademik dan mengukur kontribusi tiap mekanisme terhadap keamanan dan biaya; (b) klaim privasi "verifier hanya tahu ambang" belum diuji terhadap permintaan berulang. Kontribusi:

1. Satu circuit Groth16 yang menggabungkan issuer binding, holder binding, dan replay protection, dengan tangga ablation empat tingkat (B1 sampai B4).
2. Evaluasi keamanan sistematis: 22 skenario serangan dengan proof sungguhan pada tiap tingkat, ditambah uji mutasi atas satu proof.
3. Evaluasi performa dengan analisis statistik yang memeriksa apakah selisih antar-konfigurasi dapat dipercaya.
4. Temuan dan kontrol untuk kebocoran IPK kumulatif lewat permintaan ambang adaptif.
5. Audit artefak: cacat yang memengaruhi validitas pengukuran ditemukan dan diperbaiki.

### 1.4 Pertanyaan penelitian

- **RQ1.** Bagaimana merancang circuit zk-SNARK untuk bukti satu atribut numerik (ambang IPK) tanpa membuka nilainya?
- **RQ2.** Bagaimana issuer binding dan holder binding diintegrasikan ke circuit yang sama?
- **RQ3.** Bagaimana challenge-based replay protection diterapkan, dan di mana batas penegakannya?
- **RQ4.** Berapa biaya performa: waktu pembuktian, waktu verifikasi, ukuran proof, memori, jumlah constraint, dan gas?
- **RQ5.** Bagaimana kontribusi tiap mekanisme terhadap hasil uji keamanan dan terhadap overhead komputasi?

---

## 2. Metode

Pendekatan: pengembangan prototipe dan evaluasi eksperimental. Seluruh kode ada di repositori [abyalax/ZK-Credential](https://github.com/abyalax/ZK-Credential).

### 2.1 Aktor, pernyataan, dan model ancaman

Tiga aktor: **Issuer** (institusi yang menandatangani kredensial), **Holder** (mahasiswa yang menyimpan kredensial dan membangkitkan proof), **Verifier**. Pernyataan yang dibuktikan: _"Pemegang memiliki kredensial yang diterbitkan issuer terdaftar, terikat pada kunci pemegang, dengan $\text{IPK} \ge T$, yang menjawab challenge segar milik verifier ini."_ Proof hanya membuka $T$, identitas issuer (sebagai hash kunci), challenge, dan verifier.

Penyerang yang dimodelkan: holder yang tidak memiliki kredensial, pemegang salinan tanpa kunci, issuer tidak terdaftar, verifier yang meneruskan (relay) proof, penyerang yang memutar ulang proof, dan penyerang yang memutasi proof atau public signal. Di luar cakupan: side-channel, kolusi holder (berbagi kunci), kompromi trusted setup, dan revocation (keputusan D7).

### 2.2 Primitif dan encoding

Groth16 pada kurva BN254, circuit Circom 2, Poseidon dari circomlib, EdDSA-Poseidon pada BabyJubJub. Semua nilai yang masuk circuit adalah elemen field skalar BN254 $\mathbb{F}_r$ dengan

$$r = 21888242871839275222246405745257275088548364400416034343698204186575808495617$$

Atribut teks dienkode dengan $F_{str}(s) = \text{int}_{BE}\big(\text{SHA-256}(\text{"zk-credential:v1:"} \,\|\, \text{utf8}(s))[0..30]\big)$, 248 bit sehingga selalu $< r$ tanpa bias modular. IPK adalah bilangan bulat $g \in [0, 400]$ (IPK $\times$ 100). Challenge adalah 31 byte acak (bukan 32, karena 256 bit dapat melebihi $r$ dan reduksi modulo membuat dua challenge berbeda bertabrakan).

Komitmen kredensial dan tanda tangan issuer:

$$C = \text{Poseidon}(id,\ issuerId,\ holderPK,\ studentNo,\ name,\ degree,\ gradDate,\ g,\ issuedAt)$$

$$\sigma = \text{EdDSAPoseidon.sign}(sk_I,\ C) = (R_8, S)$$

Kunci holder: $holderPK = \text{Poseidon}(holderSK)$ dengan $holderSK$ 31 byte acak. Pilihan ini jauh lebih murah dalam constraint daripada perkalian skalar BabyJubJub, dan cukup karena holder hanya perlu membuktikan pengetahuan preimage, bukan menandatangani.

### 2.3 Tangga ablation

| Konfigurasi | Circuit     | Private input                       | Public signal                             | Tambahan pada pernyataan                        |
| ----------- | ----------- | ----------------------------------- | ----------------------------------------- | ----------------------------------------------- |
| B1          | `threshold` | $g$                                 | $T$                                       | $0 \le g \le 400$, $g \ge T$                    |
| B2          | `issuer`    | + atribut, $(A_x, A_y)$, $(R_8, S)$ | $issuerKeyHash, T$                        | + tanda tangan valid atas $C$ dengan kunci itu  |
| B3          | `holder`    | + $holderSK$                        | sama                                      | + $\text{Poseidon}(holderSK) = holderPK$ di $C$ |
| B4          | `full`      | sama                                | $issuerKeyHash, T, challenge, verifierId$ | + proof terikat pada challenge dan verifier     |

Rentang IPK diperiksa secara eksplisit karena `GreaterEqThan(9)` dari circomlib hanya sah untuk masukan $< 2^9$: tanpa pemeriksaan rentang, $g = 600$ diterima untuk $T = 300$. Pada B4, `challenge` dan `verifierId` masuk ke constraint kuadrat, sehingga mengubahnya di public signal membuat verifikasi kriptografis gagal. Pada Groth16, public input yang tidak dipakai constraint apa pun tidak memengaruhi verifikasi, jadi pengikatan ini harus eksplisit.

### 2.4 Arsitektur hybrid

Arsitektur berlapis (domain, application, infrastructure, interfaces) dengan Result type; domain bebas paket dan ditegakkan oleh test arsitektur. Penegakan dibagi: registry issuer dan verifier Groth16 ada di smart contract (Hardhat, jaringan lokal), sedangkan challenge diterbitkan, dikonsumsi, dan kedaluwarsa di luar rantai, terikat ke proof di dalam circuit. Alasan: challenge on-chain memerlukan transaksi per sesi dan tidak menambah jaminan karena pengikatan kriptografisnya sudah di circuit. Konsekuensinya, replay diuji di level domain dan circuit, bukan di level kontrak.

### 2.5 Pembanding

- **A, tanda tangan digital terbuka:** verifier menerima seluruh atribut (8 atribut terbuka) dan memeriksa tanda tangan EdDSA-Poseidon issuer di luar circuit.
- **SD:** implementasi minimal SD-JWT dengan key binding (Ed25519, SHA-256 bawaan Node). Verifier menerima nilai IPK persis (1 atribut terbuka). Ini bukan pustaka tersertifikasi dan interoperabilitasnya tidak diuji.

### 2.6 Evaluasi keamanan

Katalog 22 skenario serangan (`experiments/scenarios/catalog.ts`) pada kategori threshold, issuer, holder, replay, dan malformed, ditambah 4 skenario jujur. Setiap skenario dijalankan dengan proof Groth16 sungguhan pada B1 sampai B4. Serangan yang diterima oleh B1 sampai B3 dicatat lebih dulu di katalog (`openIn`); test memastikan hasil nyata sama dengan katalog. Metrik: _verification success rate_ (skenario jujur diterima) dan _attack rejection rate_.

Karena katalog disusun penulis dan hasil B1 sampai B3 ditetapkan lebih dulu, katalog tidak independen. Kami menambahkan **uji mutasi** (`tests/security/mutation-soundness.test.ts`) pada satu proof jujur B4: setiap koordinat proof ($\pi_a$, $\pi_b$, $\pi_c$) digeser $+1$ dan diganti $0$, setiap public signal digeser $+1$, $-1$, diganti $0$, setiap pasangan signal ditukar, serta signal ditambah dan dibuang. Uji memanggil `engine.verify` langsung agar mutan yang keliru diterima tidak mengonsumsi challenge dan menyembunyikan mutan berikutnya.

### 2.7 Evaluasi performa

Protokol: 5 warm-up dan 30 pengukuran per konfigurasi (keputusan D5), hanya di Node. Metrik: waktu prove (termasuk pembangkitan witness lewat `snarkjs.groth16.fullProve`), waktu verifikasi, ukuran proof dan payload, peak RSS, jumlah constraint, dan gas (`estimateGas` `verifyCredential` pada Hardhat in-process, hanya B4).

Run utama (`experiments/results/2026-12-28-222815/gas/`, profil `core`, 3 ronde berselang-seling, satu proses per konfigurasi) dijalankan di Intel Core i5-13420H, 12 core, 23,7 GB RAM, Windows 10.0.26300, Node 22.23.5, snarkjs 0.7.6, circomlibjs 0.1.7, circom 2.2.3. Tiga run lain dipakai sebagai ulangan (Bagian 3.4).

**Analisis statistik.** Selain mean, median, dan simpangan baku, kami menghitung p95 (interpolasi linear), selisih median dengan interval bootstrap persentil 95% (10.000 resample, PRNG berbenih), uji Mann-Whitney $U$ dua sisi (pendekatan normal dengan koreksi ties dan kontinuitas), koreksi Holm atas tiga langkah ablation per metrik, dan Cliff's $\delta$. Implementasi divalidasi terhadap scipy dan numpy pada data kecil dan pada run yang tersimpan. Uji-uji ini mengandaikan sampel yang dapat dipertukarkan, sehingga kami juga melaporkan autokorelasi lag-1 dan pergeseran paruh-kedua terhadap paruh-pertama:

$$\text{shift} = \frac{\text{median}(x_{n/2+1..n})}{\text{median}(x_{1..n/2})} - 1$$

Sebuah langkah dinyatakan _andal_ hanya bila kedua sampelnya stabil ($|\text{shift}| \le 0{,}25$ dan lag-1 $\le 0{,}5$) atau kedua sampel tidak tumpang tindih sama sekali ($|\delta| = 1$), karena drift di dalam satu blok tidak dapat menukar urutan dua sampel yang terpisah penuh.

### 2.8 Analisis privasi kumulatif

Misalkan pengetahuan gabungan semua verifier tentang IPK adalah interval $[lo, hi]$ dengan $lo \le g \le hi$, awalnya $[0, 400]$. Satu permintaan ambang $T$ yang dijawab memperbarui:

$$[lo, hi] \leftarrow \begin{cases} [\max(lo, T),\ hi] & \text{proof diberikan } (g \ge T) \\ [lo,\ \min(hi, T-1)] & \text{holder tidak dapat membuktikan } (g < T) \end{cases}$$

Ukuran himpunan anonimitas $n = hi - lo + 1$ dan informasi yang bocor $\log_2 401 - \log_2 n$ bit. Penyerang bisection yang tidak tahu $g$ memilih ambang yang paling seimbang membelah rentang tersisa. Batas atas kebocoran diukur dengan penyerang _clairvoyant_ yang tahu $g$ dan selalu meminta ambang paling informatif; jaminan yang berlaku terhadapnya berlaku terhadap semua penyerang.

**Kontrol.** Di sisi holder, permintaan dijawab hanya bila (i) $T$ kelipatan `thresholdStep` $s$ dan (ii) setiap jawaban yang masih mungkin menyisakan $n \ge k$ (`minAnonymitySet`), atau tidak menambah informasi. Keputusan hanya bergantung pada $[lo, hi]$ dan $T$, tidak pernah pada $g$, sehingga penolakan tidak membocorkan apa pun. Pengetahuan dicatat per kredensial, bukan per verifier, karena identitas verifier bebas dibuat dan transkrip dapat dipertukarkan. Kegagalan membuktikan juga dicatat karena ia membocorkan $g < T$. Eksperimen `pnpm experiment:privacy` menjalankan 13 kebijakan terhadap seluruh 401 nilai IPK.

### 2.9 Audit artefak

Sebelum menjalankan ulang apa pun, repositori diperiksa: `pnpm typecheck`, `pnpm lint`, dan `pnpm test` pada HEAD, lalu pembacaan harness benchmark. Cacat dan perbaikannya dibahas di Bagian 3.7.

---

## 3. Hasil

### 3.1 Biaya circuit

| Konfigurasi | Constraint | Tambahan dari tingkat sebelumnya |
| ----------- | ---------- | -------------------------------- |
| B1          | 62         | -                                |
| B2          | 9.896      | +9.834 (issuer binding)          |
| B3          | 10.311     | +415 (+4,2%) (holder binding)    |
| B4          | 10.313     | +2 (replay binding)              |

Issuer binding mendominasi: langkah B1 → B2 menyumbang 95,4% dari constraint B4 (verifikasi EdDSA-Poseidon dan komitmen Poseidon sembilan masukan). Replay binding hanya dua constraint kuadrat (`challenge * challenge` dan `verifierId * verifierId`). `estimateGas` `verifyCredential` pada B4 adalah 251.386 gas; pemeriksaan challenge off-chain tidak memakai gas.

### 3.2 Keamanan: serangan dan skenario jujur

Run P5 (`experiments/results/2026-12-28-212520/scenarios/`), proof Groth16 sungguhan:

| Konfigurasi | Skenario jujur diterima | Serangan ditolak (dari 22) | Tingkat penolakan | Serangan yang lolos                                                                                                                                              |
| ----------- | ----------------------- | -------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1          | 4 dari 4                | 13                         | 59,1%             | kredensial dimanipulasi, tanda tangan issuer lain, tanda tangan cacat, holder tanpa kunci, tebakan secret (2), relabel challenge, relay, challenge di luar field |
| B2          | 4 dari 4                | 16                         | 72,7%             | holder tanpa kunci, tebakan secret (2), relabel challenge, relay, challenge di luar field                                                                        |
| B3          | 4 dari 4                | 19                         | 86,4%             | relabel challenge, relay ke verifier lain, challenge di luar field                                                                                               |
| B4          | 4 dari 4                | 22                         | 100%              | tidak ada                                                                                                                                                        |

Tiap mekanisme menutup kelompok serangan yang berbeda dan tidak tumpang tindih: issuer binding menutup manipulasi atribut dan tanda tangan tidak sah (tiga serangan), holder binding menutup penggunaan salinan tanpa kunci (tiga serangan), replay binding menutup relabel challenge, relay, dan encoding di luar field (tiga serangan). Pembanding SD-JWT menolak 16 dari 16 serangan yang berlaku bagi format itu; serangan khusus encoding ZK dikeluarkan dari perbandingan, jadi penyebutnya lebih kecil daripada B1 sampai B4.

**Uji mutasi.** `tests/security/mutation-soundness.test.ts` dijalankan dengan proof sungguhan (`experiments/results/2026-12-28-224057/`): proof jujur diterima, 44 dari 44 mutan ditolak, dan 2 klaim yang salah ditolak. Hasil ini hanya mencakup perubahan satu elemen atau satu pertukaran pada satu proof.

### 3.3 Performa

Run utama, 30 pengukuran per konfigurasi:

| Konfigurasi | Prove ms (mean ± std) | Prove median | Prove p95 | Verify ms (mean ± std) | Verify median | Payload B | Peak RSS MB |
| ----------- | --------------------- | ------------ | --------- | ---------------------- | ------------- | --------- | ----------- |
| A           | 0,0 ± 0,0             | 0,01         | 0,07      | 18,05 ± 0,58           | 17,95         | 580       | 364,7       |
| SD          | 0,1 ± 0,0             | 0,05         | 0,07      | 0,21 ± 0,03            | 0,20          | 1.204     | 151,2       |
| B1          | 42,6 ± 3,3            | 42,1         | 47,4      | 10,08 ± 1,97           | 10,13         | 755       | 490,3       |
| B2          | 436,3 ± 18,4          | 431,9        | 462,8     | 8,46 ± 1,19            | 8,06          | 834       | 762,2       |
| B3          | 453,7 ± 21,0          | 451,0        | 492,7     | 8,54 ± 1,20            | 8,08          | 834       | 769,0       |
| B4          | 446,9 ± 15,3          | 445,3        | 472,3     | 8,58 ± 1,46            | 8,00          | 919       | 753,5       |

Ukuran proof (JSON) B1 sampai B4 hampir konstan pada 721 sampai 724 byte (Groth16: ukuran proof tidak bergantung pada ukuran circuit); payload B4 adalah 919 byte, 339 byte lebih besar dari A.

### 3.4 Keandalan selisih antar-konfigurasi

Selisih median run utama dengan interval bootstrap 95% (`p6-statistics.md`):

| Langkah | Metrik | Selisih median (ms) | CI 95%          | Cliff $\delta$ | Putusan          |
| ------- | ------ | ------------------- | --------------- | -------------- | ---------------- |
| B1 → B2 | prove  | +389,8              | [382,4; 397,9]  | 1,00           | terbedakan       |
| B1 → B2 | verify | −2,07               | [−3,13; −0,54]  | −0,55          | terbedakan       |
| B2 → B3 | prove  | +19,1               | [6,6; 28,8]     | 0,51           | terbedakan       |
| B3 → B4 | prove  | −5,8                | [−15,7; 5,5]    | −0,16          | tidak terbedakan |
| B1 → B4 | prove  | +403,1              | [396,8; 407,9]  | 1,00           | terbedakan       |
| A → B4  | verify | −9,96               | [−10,14; −9,44] | −1,00          | terbedakan       |

Selisih median (ms) pada empat run tersimpan; tanda \* berarti terbedakan setelah koreksi Holm. Run
`222815` dan `223445` memakai profil `core`; `223746` (gas) dan `224039` (tanpa gas) dijalankan dengan
flag `simulation`, `manual-flow`, dan `api-docs` aktif, yang tidak masuk jalur komputasi benchmark.

| Metrik | Langkah | 222815   | 223445   | 223746   | 224039   |
| ------ | ------- | -------- | -------- | -------- | -------- |
| prove  | B1 → B2 | +389,8\* | +398,1\* | +398,4\* | +396,1\* |
| prove  | B2 → B3 | +19,1\*  | +3,2     | +6,8     | +9,0\*   |
| prove  | B3 → B4 | −5,8     | −0,4     | −0,3     | +5,4     |
| verify | B1 → B2 | −2,07\*  | −2,62\*  | −1,94\*  | −2,04\*  |
| verify | B2 → B3 | +0,02    | −0,05    | +0,03    | −0,54    |
| verify | B3 → B4 | −0,08    | +0,30    | +0,24    | +0,17    |

Pada run `224039` waktu verifikasi B2 ditandai tidak stabil (lag-1 0,51), sehingga dua baris verify
yang melibatkan B2 di run itu hanya indikatif.

### 3.5 Kebocoran kumulatif dan kontrol pengungkapan

Hasil `pnpm experiment:privacy` (deterministik, 401 nilai IPK per baris):

| Step $s$ | Min set $k$ | Teridentifikasi persis (bisection) | Rerata himpunan akhir | Bit bocor (rerata) | Permintaan maks | Himpunan min (clairvoyant) | Ambang pertama yang dapat dipakai | Ambang umum yang tetap terlayani |
| -------- | ----------- | ---------------------------------- | --------------------- | ------------------ | --------------- | -------------------------- | --------------------------------- | -------------------------------- |
| tanpa    | tanpa       | 100%                               | 1,0                   | 8,65               | 9               | 1                          | 100%                              | 2,00; 2,50; 3,00; 3,50; 3,75     |
| 1        | 25          | 0%                                 | 25,1                  | 4,00               | 4               | 25                         | 88,0%                             | semua                            |
| 25       | 25          | 0%                                 | 25,1                  | 4,00               | 4               | 25                         | 94,1%                             | semua                            |
| 25       | 50          | 0%                                 | 50,1                  | 3,00               | 3               | 50                         | 82,4%                             | 2,00; 2,50; 3,00; 3,50           |
| 25       | 100         | 0%                                 | 100,3                 | 2,00               | 2               | 100                        | 58,8%                             | 2,00; 2,50; 3,00                 |

Tanpa kontrol, penyerang bisection memulihkan seluruh 401 nilai IPK dalam sembilan permintaan, tepat sesuai $\lceil \log_2 401 \rceil$. Dengan kontrol, himpunan anonimitas terkecil yang dapat dicapai penyerang mana pun (termasuk clairvoyant) sama dengan $k$ pada kedua belas kebijakan berkontrol, dan tidak ada nilai yang teridentifikasi persis. Test unit memeriksa ini secara menyeluruh untuk ketiga kebijakan uji terhadap semua 401 nilai, dan memeriksa bahwa permintaan konkuren tidak dapat sama-sama lolos terhadap pengetahuan lama.

### 3.6 Biaya privasi terhadap pembanding

A membuka 8 atribut dan SD-JWT membuka 1 atribut (nilai IPK persis); B1 sampai B4 membuka 0 atribut dan hanya $T$. Biayanya: B4 butuh pembuktian sekitar 445 ms median pada Node dengan snarkjs. Verifikasinya (8,0 ms median) lebih cepat daripada A (18,0 ms), tetapi jauh lebih lambat daripada SD-JWT (0,20 ms; penyusunan presentasi SD 0,05 ms).

### 3.7 Cacat artefak yang ditemukan dan diperbaiki

| Cacat                                                                                                                                | Dampak                                                                                                       | Perbaikan                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Rename `demo` → `simulation` setengah jalan: enam file dan skrip `record:demo` tidak ikut diganti                                    | `pnpm test` merah (tiga file test tidak dapat mengimpor modul), `pnpm typecheck` merah                       | Ganti nama file, skrip, dan pesan kesalahan                                 |
| `Runner.issue()` bertipe `() => void`, baseline A memanggil `void makeSignCredential(...)()`                                         | Waktu issue konfigurasi A hanya mengukur penjadwalan, bukan penandatanganan                                  | Tipe `Awaitable`, `issue` menunggu penandatanganan selesai                  |
| Commit terakhir mengubah loop berurutan menjadi `Promise.all`                                                                        | Semua konfigurasi akan berjalan bersamaan dan saling berebut CPU pada run berikutnya                         | Satu child process per konfigurasi, dijalankan satu per satu                |
| `run.ts` memanggil worker di dalam proses yang sama sejak commit P6 asli, padahal laporan menyatakan "one process per configuration" | Heap, JIT, dan peak RSS dipakai bersama; peak RSS B3 dan B4 identik (849,2 MB), pola nilai maksimum berjalan | `isolated.ts` menjalankan child process sungguhan                           |
| Setiap konfigurasi diukur dalam satu blok berurutan                                                                                  | Konfigurasi tercampur dengan keadaan mesin (B3 dan B4 bergeser)                                              | Ronde berselang-seling dengan urutan acak berbenih (`--rounds=3`, `--seed`) |
| Dua konfigurasi Biome dengan root ganda (`web/biome.json`); dua `void` pada handler UI                                               | `pnpm lint` merah                                                                                            | `web/biome.json` memperluas konfigurasi root; hapus `void`                  |
| Komentar urutan public signal pada `variants/issuer.circom` salah; salah ketik hasil find-and-replace pada `protocol.md`             | Dokumentasi menyesatkan (urutan sebenarnya `[issuerKeyHash, gpaThreshold]`)                                  | Perbaiki komentar dan teks                                                  |

Hasil P5 dan P6 yang dilaporkan di naskah ini dijalankan ulang pada 2026-12-28 setelah perbaikan di atas. Hasil lama sudah dihapus dari repositori (tersedia di riwayat git).

---

## 4. Pembahasan

### 4.1 Jawaban atas pertanyaan penelitian

**RQ1.** Satu atribut numerik dibuktikan dengan pemeriksaan rentang eksplisit dan perbandingan `GreaterEqThan`, 62 constraint. Pernyataan ini bersifat zero-knowledge **per proof**. Bagian 3.5 menunjukkan bahwa ia tidak menjamin privasi terhadap rangkaian permintaan, sehingga klaim "verifier hanya tahu $T$" harus dipersempit menjadi klaim per proof, dilengkapi kontrol kumulatif bila verifier tidak dipercaya.

**RQ2.** Issuer binding dan holder binding berbagi satu komitmen $C$: tanda tangan issuer menutupi $holderPK$, dan circuit membuktikan pengetahuan preimage dari kunci yang sama. Holder binding hanya 415 constraint karena kunci holder berupa hash, bukan kunci tanda tangan.

**RQ3.** Replay protection dikerjakan dengan mengikat `challenge` dan `verifierId` ke circuit (2 constraint) dan menegakkan sisanya (penerbitan, kedaluwarsa, konsumsi satu kali, kesesuaian verifier) di luar rantai. Batasnya: konsumsi satu kali atomik hanya di dalam satu proses, sehingga dua proses CLI yang memverifikasi proof yang sama pada saat yang sama bisa sama-sama lolos. Replay diuji di level domain dan circuit, bukan di kontrak.

**RQ4.** Biaya dominan ada pada issuer binding (62 → 9.896 constraint, +0,39 detik median prove, tanpa kenaikan waktu verifikasi). Proof sekitar 720 byte, payload 919 byte, gas verifikasi 251.386. Waktu absolut dipengaruhi snarkjs di Node dan tidak boleh digeneralisasi ke mesin lain.

**RQ5.** Kontribusi keamanan tiap mekanisme jelas dan terpisah (Bagian 3.2). Kontribusi biaya waktunya hanya besar dan konsisten untuk issuer binding. Biaya holder binding dan replay binding secara constraint kecil (4,2% dan 0,02%), dan biaya waktunya kecil serta tidak konsisten antar-run (Bagian 3.4). Klaim yang dapat dipertahankan: dua mekanisme tambahan menambah keamanan besar untuk biaya constraint kecil; klaim bahwa keduanya menambah (atau mengurangi) detik tertentu tidak dapat dipertahankan.

### 4.2 Mengapa ulangan penting

Satu run dapat menyatakan langkah B2 → B3 "terbedakan" (+19,1 ms), tetapi dua dari tiga run lain tidak. Nilai $p$ dari satu run hanya menggambarkan keadaan mesin pada run itu. Versi awal harness, yang mengukur tiap konfigurasi sebagai satu blok dalam satu proses, bahkan menghasilkan selisih ratusan milidetik yang tidak dapat dijelaskan oleh circuit (data lama ada di riwayat git). Isolasi proses, ronde berselang-seling, diagnosis stabilitas, dan ulangan run adalah pengaman yang murah.

### 4.3 Privasi versus kegunaan

Kontrol pengungkapan mengubah titik operasi: dengan $s = 25$ dan $k = 50$, penyerang terbaik pun tidak dapat mempersempit IPK lebih dari jendela 0,50 poin (3 bit pada kasus terburuk), dan ambang 2,00 sampai 3,50 tetap dapat dibuktikan. Biayanya ambang di atas 3,50 tidak dapat dibuktikan, yang relevan bagi persyaratan setingkat _cum laude_. Himpunan anonimitas dihitung dengan prior seragam atas 0,00 sampai 4,00; IPK nyata mengelompok di rentang sempit sehingga himpunan anonimitas efektif lebih kecil dari model. Kebijakan sadar-prior adalah pekerjaan lanjutan. Kontrol ini adalah kebijakan holder, bukan sifat circuit: ia tidak melindungi holder yang menonaktifkannya atau memegang beberapa kredensial dengan IPK sama.

### 4.4 Ancaman terhadap validitas

- **Katalog serangan disusun penulis** dan hasil B1 sampai B3 ditetapkan lebih dulu lewat `openIn`. Tingkat penolakan 100% pada B4 hanya berlaku untuk serangan di katalog. Uji mutasi mengurangi ketergantungan ini tetapi hanya menguji perubahan satu-elemen pada satu proof.
- **Run P6 berasal dari satu mesin.** Empat run tersimpan adalah ulangan pada perangkat keras yang sama. Selisih di bawah 20 ms (B2 → B3 → B4) tidak konsisten antar-run.
- **Ceremony satu kontributor.** Siapa pun yang menjalankan `pnpm setup:zk` memegang toxic waste; klaim soundness berlaku di bawah asumsi setup jujur dan kunci tidak boleh dipakai untuk kredensial nyata.
- **Data sintetis** dengan satu atribut numerik; kredensial nyata menambah ukuran komitmen dan kerja witness.
- **Gadget tanda tangan.** `EdDSAPoseidonVerifier` dari circomlib memeriksa $S$ di bawah orde subgrup dan menolak kunci publik berorde kecil, tetapi tidak memeriksa $A$ atau $R_8$ berada pada kurva. $A$ tercakup registry; $R_8$ disuplai prover. Tidak ada serangan yang ditemukan, dan pemeriksaan on-curve untuk $R_8$ adalah langkah penguatan opsional yang tidak diterapkan karena mengubah jumlah constraint dan verifier yang dihasilkan.
- **Autentikasi kanal.** `verifierId` dipilih holder saat membuat proof; relay hanya digagalkan bila holder mengisinya dari pihak yang benar-benar berbicara dengannya. Antarmuka holder harus menampilkan identitas verifier.
- **Berbagi secret.** `holderSK` adalah secret statis; siapa pun yang diberi secret itu dapat menyajikan kredensial.
- **Pembanding SD-JWT** adalah implementasi minimal.
- **Tanpa revocation** (D7), sehingga kredensial yang dicabut tetap dapat dibuktikan.

### 4.5 Posisi terhadap karya terkait

Dibanding ZKBAR-V yang berfokus pada arsitektur sistem dan interoperabilitas ([Sensors 2025](https://doi.org/10.3390/s25113450)), kontribusi di sini lebih sempit tetapi terukur: tiap mekanisme keamanan diisolasi dalam tangga ablation, dan klaim keamanan diuji dengan proof sungguhan. Perbandingan atas fitur DIAR, VeriZKP, dan karya lintas negara ditunda sampai sumbernya dibaca ulang **[verifikasi]**. Dibanding SD-JWT, pendekatan ZKP menukar biaya waktu (ratusan milidetik pembuktian versus di bawah satu milidetik) dengan privasi yang berbeda secara kualitatif: nilai IPK tidak pernah terungkap. Perbedaan itu adalah sifat format dan tidak berasal dari pengukuran.

### 4.6 Implikasi dan pekerjaan lanjutan

1. Ulang P6 pada perangkat keras lain untuk menguji generalisasi.
2. Tetapkan kebijakan disclosure default (saat ini mati) dan tampilkan di antarmuka simulasi, termasuk identitas verifier.
3. Evaluasi kebijakan sadar-prior atas distribusi IPK nyata.
4. Pertimbangkan pemeriksaan on-curve untuk $R_8$, lalu ulang P5 dan P6.
5. Ceremony multi-kontributor dan penyimpanan basis data untuk konsumsi challenge antar-proses.

---

## 5. Kesimpulan

Menggabungkan issuer binding, holder binding, dan replay protection dalam satu circuit Groth16 menutup 22 dari 22 serangan pada katalog, sedangkan tiap tingkat ablation meninggalkan celah yang sebanding dengan mekanisme yang belum ada. Biaya sebagian besar berasal dari verifikasi tanda tangan di dalam circuit (62 → 9.896 constraint, sekitar 0,39 detik tambahan pembuktian); holder binding dan replay protection menambah 415 dan 2 constraint dengan biaya waktu yang kecil dan tidak konsisten antar-run. Dua temuan metodologis dan satu temuan privasi memengaruhi cara hasil dibaca: selisih benchmark yang kecil harus diperiksa stabilitasnya dan diulang, harness yang menjalankan konfigurasi di proses yang sama atau bersamaan tidak memberi pengukuran per-konfigurasi, dan klaim "hanya $T$ yang terungkap" berlaku per proof, bukan untuk rangkaian permintaan adaptif yang memulihkan IPK dalam sembilan langkah. Kontrol kumulatif di sisi holder menjaga himpunan anonimitas pada ukuran yang ditetapkan dengan mengorbankan ambang tertinggi.

---

## Ketersediaan data dan reproduksibilitas

| Hasil                           | Perintah                                                                    | Berkas                                                |
| ------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------- |
| Serangan (P5)                   | `pnpm experiment:p5`                                                        | `experiments/results/2026-12-28-212520/scenarios/` |
| Performa (P6)                   | `pnpm experiment:p6 --runs=30 --rounds=3` lalu `pnpm experiment:p6:analyze` | `experiments/results/<timestamp>/{gas,no-gas}/`       |
| Statistik P6 pada run tersimpan | `pnpm experiment:p6:analyze -- --timestamp=2026-12-28-222815`               | `.../gas/p6-statistics.md`, `p6-significance.csv`     |
| Gas deploy dan `addIssuer`      | `pnpm experiment:chain-gas --issuers=10`                                    | `experiments/results/2026-12-28-220033/`              |
| Kebocoran kumulatif (P10)       | `pnpm experiment:privacy`                                                   | `experiments/results/2026-12-28-220248/privacy/`  |
| Uji mutasi                      | `pnpm test:security`                                                        | `experiments/results/2026-12-28-224057/`              |

Seluruh data kredensial bersifat sintetis dan tidak memuat data pribadi mahasiswa nyata.

## Referensi

1. Berrios Moya, J. A., Ayoade, J., dan Uddin, M. A. (2025). A Zero-Knowledge Proof-Enabled Blockchain-Based Academic Record Verification System. _Sensors_, 25(11), 3450. [doi:10.3390/s25113450](https://doi.org/10.3390/s25113450)
2. Fett, D., Yasuda, K., dan Campbell, B. (2025). Selective Disclosure for JSON Web Tokens. RFC 9901. [rfc-editor.org](https://www.rfc-editor.org/info/rfc9901/)
3. Groth, J. (2016). On the Size of Pairing-Based Non-interactive Arguments. _EUROCRYPT 2016_. **[verifikasi]**
4. Grassi, L., Khovratovich, D., Rechberger, C., Roy, A., dan Schofnegger, M. (2021). Poseidon: A New Hash Function for Zero-Knowledge Proof Systems. _USENIX Security 2021_. **[verifikasi]**
5. Josefsson, S., dan Liusvaara, I. (2017). Edwards-Curve Digital Signature Algorithm (EdDSA). RFC 8032. **[verifikasi]**
6. W3C. Decentralized Identifiers (DIDs) v1.0 dan Verifiable Credentials Data Model v2.0. **[verifikasi edisi]**
7. Rustemi dkk. (2024), DIAR; Gatea dkk. (2026), VeriZKP; Rageshnithin dkk. (2025), verifikasi kredensial lintas negara; Chandra dkk. (2024); IEEE ICICT (2026); IEEE iSemantic (2026); Abidin, Tarigan, dan Prananingrum (2023); Sumarhadi dan Resman (2026). Dikutip dari proposal; **[verifikasi]** judul, venue, dan klaim sebelum dipakai di Bab 2.
8. iden3. circom, circomlib, dan snarkjs.
