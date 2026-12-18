# Panduan Perawatan: Paspor Madu Gudem Bee Farm

Panduan ini untuk mahasiswa Politeknik di Bintan dan staf kebun yang akan merawat website ini.
Kamu **tidak perlu menjadi programmer**. Sebagian besar perubahan cukup di satu file (`content.json`),
dan untuk perubahan yang lebih besar kamu bisa minta bantuan AI (Claude, ChatGPT, Copilot, Cursor).

Website: https://gudem-bee-farm.vercel.app

---

## 1. Cara kerjanya

Pemandu lokal memimpin rombongan. Di kebun ada **9 papan QR**:

| Papan | Letak | Saat dipindai |
|---|---|---|
| MULAI | Pintu masuk | Check-in pengunjung (dihitung; jendela yang wajib dijawab: "Saya sendiri" atau "Rombongan" + jumlah orang), video sambutan Pak Meldi, cara bermain |
| 1 sampai 7 | Di setiap sarang | Cerita lebah itu: animasi GIF + teks + suara, halaman demi halaman. Pengunjung dapat 1 cap |
| SELESAI | Pintu keluar | Jika 7 cap lengkap: lencana "Ahli Madu" (bisa disimpan sebagai gambar) |

Cap disimpan di HP pengunjung. Tidak ada login, tidak ada aplikasi yang perlu diunduh, dan tetap jalan tanpa sinyal
setelah dibuka sekali.

## 2. Isi folder

```
content.json        SEMUA isi: lebah, cerita, teks 3 bahasa, harga, FAQ, kontak, tempat di peta
index.html          kerangka halaman + kumpulan ikon
styles.css          tampilan (warna, ukuran, tata letak)
js/core.js          alat bersama yang dipakai semua halaman
js/pages/*.js       satu file = satu halaman (start, passport, bee-story, end, map, shop, help, signs, admin, language)
js/main.js          memuat content.json dan memilih halaman sesuai alamat (#/...)
sw.js               supaya bisa dipakai tanpa sinyal
api/                hitungan pengunjung untuk pemilik (anonim)
assets/gif/         animasi karakter lebah + video Pak Meldi
assets/photos/      foto asli lebah (berlisensi bebas, dengan nama fotografer)
assets/audio/       rekaman suara mahasiswa (nanti)
tools/check.mjs     pemeriksa otomatis
AGENTS.md           aturan proyek untuk AI (bahasa Inggris)
```

Navigasi: bilah tab di bawah layar (Sambutan Pak Meldi, Paspor dengan jumlah stempel, Peta, Toko, Bantuan) di halaman utama. Bilah atas
hanya logo dan tombol bahasa. Halaman cerita lebah tidak punya bilah.
Tombol QR bulat kecil (kanan bawah) membuka kamera di dalam panduan (tidak perlu pindah ke aplikasi kamera). Hanya papan
Gudem Bee Farm yang diikuti.


## 3. Perubahan yang paling sering

### Mengubah teks atau harga
Buka `content.json`, ubah teks **di dalam tanda kutip** saja. Setiap teks punya 3 bahasa:
```json
"title": { "en": "Harvest honey", "id": "Panen madu", "zh": "采收蜂蜜" }
```
Jangan hapus koma, `{ }` atau `[ ]`. Satu koma hilang = website rusak.

Toko: semua barang ada di `"products"` (nama, ukuran, `"price"`, foto `assets/photos/shop-<id>.webp`, deskripsi).
`"group": "honey"` = Madu kami, `"more"` = Lainnya dari kebun. Harga kosong = "Tanya di resepsionis".

### Menambah cerita lebah (GIF + teks + suara)
1. Simpan GIF di `assets/gif/`, suara MP3 di `assets/audio/` (contoh nama: `itama-1-id.mp3`).
2. Di `content.json`, cari lebahnya (misalnya `"id": "itama"`) lalu isi `"story"`:
```json
"story": [
  { "text": { "en": "Hi, I'm Itama!", "id": "Hai, aku Itama!", "zh": "你好，我是 Itama！" },
    "voice": { "id": "assets/audio/itama-1-id.mp3", "en": "assets/audio/itama-1-en.mp3" } },
  { "gif": "assets/gif/itama-2.webp",
    "text": { "en": "...", "id": "...", "zh": "..." } }
]
```
- Satu `{ ... }` = satu halaman cerita. Pengunjung pindah halaman dengan tombol panah.
- `"photo": {"src": "bee"}` (foto utama lebah; `"bee"` saja juga masih bisa) atau foto lain `{ "src", "credit", "license", "link" }` menampilkan foto asli
  besar, dan GIF lebah mengecil di pojok seperti sedang menjelaskan foto itu.
- `"tag"` (misalnya "Fakta seru") dan `"suit": true` (kartu baju pelindung, cukup sekali per lebah yang menggigit).
- `gif` di halaman boleh dikosongkan: GIF karakter lebah akan dipakai.
- Suara hanya diputar jika pengunjung menekan tombolnya.
- Ukuran: GIF di bawah 1 MB. Suara: jalankan `sh tools/optimize.sh rekaman.m4a` (mono, 16 kHz, 20 kbps, sekitar 15 KB per halaman).
  Ada suara latar (anak-anak, angin)? Bersihkan dulu dengan alat AI, misalnya Adobe Podcast Enhance (gratis, di browser).

### Gambar ikon berwarna
Gambar lucu di daftar "Cara kerjanya" dan tips ada di `assets/illus/` (misalnya `walk.svg`, `rain.svg`).
Untuk mengganti, simpan gambar SVG baru dengan nama yang sama. Untuk menambah yang baru, minta AI menambahkannya
ke daftar `ILLUS` di `js/core.js` dan ke `sw.js`.

### Label keamanan lebah
Setiap lebah punya `"temper"`: `gentle` ("Agresivitas rendah"), `careful` ("Agresivitas sedang") atau
`danger` ("Agresivitas tinggi"). Label ini muncul di papan QR, paspor dan halaman cerita. Untuk lebah `careful` dan
`danger`, pengunjung juga melihat saran memakai baju pelindung lebah. Ubah hanya jika pemilik kebun setuju.

### Suara sambutan Pak Meldi
Rekaman ada per bahasa: `assets/audio/mr-meldi-welcome-3.mp3` (Indonesia, suara asli), `mr-meldi-welcome-en.mp3` dan `mr-meldi-welcome-zh.mp3` (Inggris dan Mandarin, suara AI dibuat tim) (kalau diganti, pakai nama file BARU lalu ubah `farm.guide.voice` di `content.json`) dan diputar dengan tombol "Dengarkan Pak Meldi" di halaman Mulai.
Untuk menggantinya, simpan MP3 baru (mono, 48 kbps, sebaiknya di bawah 1 menit) dengan nama yang sama.

### Ukuran file: tetap kecil!
Banyak pengunjung memakai Wi-Fi kebun yang sama, jadi semua gambar harus kecil. Sebelum memakai GIF, foto atau
rekaman baru, kecilkan dulu dengan satu perintah:
```
sh tools/optimize.sh ~/Downloads/lebah-baru.gif
```
Hasilnya file `.webp` (gambar) atau `.mp3` (suara) di folder `assets/`. Pakai nama file baru itu di `content.json`.
Sekarang seluruh panduan hanya ±1,2 MB.

### Mengganti foto lebah
Pakai foto berlisensi bebas saja (iNaturalist atau Wikimedia Commons, lisensi CC BY / CC BY-SA / CC0).
**Jangan ambil dari Pinterest atau Google Images.** Tulis nama fotografer dan lisensinya:
```json
"photo": { "src": "assets/photos/bee-itama.webp", "credit": "Angie Gan", "license": "CC BY 4.0", "link": "https://..." }
```
Kecilkan foto ke lebar ±1000 px dan di bawah 200 KB (https://squoosh.app).

### Kisah kebun
Bagian "Kisah kami" di halaman Mulai ada di `content.json` → `"about"` (kutipan dan 3 poin singkat).

### Peta
Peta digambar sendiri oleh website (bukan foto) dan hanya menampilkan tempat, tanpa lebah (sarang sering dipindah).
Untuk memindahkan tempat, ubah `mapX` (persen dari kiri) dan `mapY` (persen dari atas) di `content.json`.

### Tur singkat untuk pengunjung baru
Saat pertama kali membuka panduan, pengunjung melihat tur singkat (layar digelapkan, satu tombol disorot).
Teksnya ada di `content.json` → `"tour"`. Pengunjung bisa mengulanginya dari Bantuan → "Cara memakai panduan ini".

### Teks poster MULAI dan SELESAI
Ada di `content.json` → `"posters"` (sapaan di gelembung, judul, dan 3 langkah bergambar).

### Mencetak 9 papan QR
Pindai **kartu QR staf** (`docs/staff-qr-card.pdf`, simpan di resepsionis) → **Cetak 9 papan QR** (`#/signs`) → Cetak.
Atau buka `gudem-bee-farm.vercel.app/#/signs`. Halaman staf tidak ditautkan di panduan untuk pengunjung.
Ukuran A5 (atau A4 diperbesar), cetak berwarna, lalu **laminasi** supaya tahan hujan.

## 4. Memeriksa sebelum menyimpan

Di folder proyek, jalankan:
```
node tools/check.mjs
```
Jika muncul `ERROR`, perbaiki dulu. Vercel juga menjalankan pemeriksaan yang sama sebelum setiap publish
(`vercel.json`): jika ada ERROR, versi baru tidak diterbitkan dan versi lama tetap online (lihat Vercel → Deployments →
Build Logs). Pemeriksaan ini juga mencegah perubahan id lebah atau nomor sarang yang sudah dicetak di papan QR, dan
memberi peringatan untuk kata yang terdengar seperti klaim kesehatan. Lalu coba di komputer:
```
python3 -m http.server 8080
```
Buka http://localhost:8080 dan tampilkan seperti HP (tekan F12 → ikon HP). Coba ketiga bahasa.

## 5. Memakai AI untuk perubahan

AI membaca `AGENTS.md` (aturan proyek) secara otomatis jika kamu memakai Claude Code, Cursor, Copilot atau Codex.
Tulis permintaan yang jelas dan spesifik. Contoh:

- *"Tambahkan cerita untuk lebah biroi. GIF ada di ~/Downloads/biroi-1.gif dan biroi-2.gif (kecilkan dulu dengan tools/optimize.sh), teksnya: ... Jalankan node tools/check.mjs setelahnya."*
- *"Ganti harga madu Itama menjadi IDR 260,000."*
- *"Papan QR nomor 3 terpotong saat dicetak. Perbaiki tanpa mengubah papan lain."*
- *"Tambahkan pertanyaan FAQ: jam buka 08.00–17.00, dalam 3 bahasa."*

Aturan saat memakai AI:
- Minta AI **menjelaskan apa yang diubah**, lalu periksa sendiri di browser.
- Cerita sekarang adalah **draf** buatan AI dari buklet kebun dan situs https://lianimul.github.io/GudemBeeFarm/.
  Periksa faktanya bersama kebun. Jangan biarkan AI menambah klaim kesehatan (misalnya "menyembuhkan diabetes").
- Suara dan GIF selalu dari tim, bukan buatan AI.
- Jangan biarkan AI menambah framework, npm, atau "build step". Website ini sengaja dibuat sederhana.
- Untuk perubahan besar (fitur baru), minta AI membuat rencana dulu (OpenSpec: "openspec propose ...").
- Jika aturan proyek berubah, minta AI memperbarui `AGENTS.md`, `PANDUAN.md` dan `README.md` juga.

## 6. Menerbitkan (publish)

Website terhubung ke GitHub (repo `KaungPyaeHtet/Gudem-Bee-Farm`, cabang `main`) dan Vercel.
Setiap kali perubahan dikirim (push) ke `main`, website langsung berubah dalam ±1 menit.
Karena itu: periksa dulu (langkah 4), baru push. Jika ada yang rusak, kembalikan perubahan terakhir di GitHub.

Jika mengubah `index.html`, file di `js/` atau `styles.css`: naikkan `CACHE_VERSION` di `sw.js`
(misalnya `gudem-shell-v13` → `v14`) supaya HP pengunjung mendapat versi baru.

## 7. Nomor kontak kebun
Bantuan (tanda tanya) → "Hubungi Gudem Bee Farm". Nomornya **+62 812-1348-3136** (0812-1348-3136); untuk mengganti, ubah di
`content.json` → `"contact"` → `"number"`.
Tombol "Simpan lencana" di paspor baru muncul setelah pengunjung memindai QR FINISH.
Cerita tiap lebah 5–6 halaman, kalimat pendek yang mudah dibacakan (lihat skill add-bee-story).

## 8. Statistik pemilik

Pindai kartu QR staf → Statistik pengunjung (`#/admin`, atau buka `gudem-bee-farm.vercel.app/#/admin`) lalu ketik PIN staf (tanya pemilik). Halaman papan QR (`#/signs`) memakai PIN yang sama. Yang dihitung: pengunjung, jumlah orang yang check-in
(guru TK atau pemimpin rombongan bisa check-in untuk seluruh rombongan dengan memasukkan jumlah orang) dan bahasa.
Papan sarang, selesai tur, dan lencana tidak dihitung. Tidak ada nama, IP atau data pribadi.
Data harian disimpan selamanya (tidak dihapus otomatis), sebagai catatan jangka panjang untuk kebun dan pariwisata Bintan.
Halaman Selesai menanyakan dua hal dengan sekali ketuk: penilaian kunjungan dan asal pengunjung (Indonesia / Luar negeri). Di bawahnya ada tombol "Beri ulasan di Google" ke halaman Google Maps resmi kebun (`farm.reviewUrl`, bisa diubah di editor: Halaman Selamat datang → Kebun; kosong = tanpa tombol). Hanya tautan, tidak ada yang dihitung.
Dasbor bisa difilter per Hari, Bulan (Jan sampai Des), Tahun, atau Semua. Tombol **Unduh periode ini (CSV)** menyimpan
periode yang dipilih sebagai file spreadsheet (satu baris per hari, total di bawah). Pilih "Semua" sebulan sekali sebagai
cadangan dan laporan. "Pengunjung" di dasbor = jumlah orang dari jawaban "Saya sendiri / Rombongan" (ditanya sekali saja per HP; membuka
halaman atau memindai papan tidak dihitung). Penghitungan dimulai ulang pada 16 Des 2026.

### Halaman staf
Buka `<situs>/#/admin` (atau pindai kartu QR staf) lalu ketik PIN staf. Ada 3 tab di atas: **Statistik**,
**Lebah & toko** (saklar) dan **Poster QR** (cetak papan). PIN hanya ditanya sekali per tab browser, sampai **Kunci**.

### Mengedit panduan di browser (editor konten, tanpa kode)
Buka **`<situs>/cms/`** (misalnya https://gudem-bee-farm.vercel.app/cms/) lalu ketuk **Sign In with GitHub**.
Staf juga bisa mengetuk **Edit konten** di menu staf. **Isi panduan** berisi satu layar per bagian (mudah di HP):
Toko, Lebah dan cerita, Halaman Selamat datang, Bantuan dan peta, Paspor dan selesai, Tombol dan label, Kredit dan lainnya.
Nama kolom dan petunjuknya dalam Bahasa Indonesia; tombol editor sendiri (Save = simpan, Add = tambah, Expand All = buka semua) tetap bahasa Inggris. Tombol **English** di atas menampilkan editor dalam bahasa Inggris (tombol **Bahasa** untuk kembali).
- Setiap teks punya kotak **Inggris** (wajib), **Indonesia** dan **Mandarin**. Kotak kosong = teks bahasa Inggris yang tampil.
- **Setiap Save langsung tayang untuk pengunjung.** Jangan pernah menulis percobaan (lebah atau produk "test") di editor.
- **Menghapus:** tombol ✕ selalu bertanya "Hapus ini?" dulu. Tidak sengaja? Pilih Cancel, atau ketuk **Restore** sebelum Save.
- **Tambah produk:** Produk toko → Add → isi id (huruf kecil, tanpa spasi), grup, nama, ukuran, harga, deskripsi, foto.
  Foto otomatis dikecilkan (WebP, 800 px).
- **Lebah:** nama, label keamanan, foto (kredit dan lisensi wajib), halaman cerita dan suara. Jangan pernah mengubah id
  atau nomor sarang lebah yang sudah ada (tercetak di papan QR; publish akan ditolak).
- **Tambah spesies lebah baru:** Lebah dan cerita → Add Bee → id (huruf kecil, misalnya `tetragonula-x`), nomor sarang
  berikutnya, nama, label keamanan, halaman cerita. Simpan, lalu cetak papan QR-nya di halaman staf (Poster QR).
  Pengelola menambahkan `id: nomor` ke `PRINTED_SIGNS` di `tools/check.mjs`. Lebah baru yang papannya belum dicetak bisa dihapus (✕ pada lebah, lalu OK); lebah yang papannya sudah dicetak tidak bisa (publikasi diblokir): sembunyikan dengan saklar.
- Suara atau foto pengganti: unggah dengan **nama file baru** supaya HP mengambil file yang baru.
- **Muat ulang (reload) halaman editor sebelum mulai mengedit**, dan jangan dibiarkan terbuka berjam-jam: editor bekerja
  dari salinan konten saat dibuka, jadi perubahan orang lain di antaranya bisa tertimpa.
- **Save** = terbit dalam sekitar satu menit. Jika pemeriksaan otomatis menemukan masalah, situs tidak berubah
  (lihat Vercel → Deployments → Build Logs).
- **Batalkan:** setiap simpanan adalah versi di GitHub (riwayat `content.json`); versi lama bisa dikembalikan.
- Teks madu dan produk: rasa, tekstur dan kegunaan saja, jangan klaim menyembuhkan atau mencegah penyakit.

### Menyiapkan login editor (sekali saja, sekitar 5 menit)
1. GitHub → Settings → Developer settings → OAuth Apps → **New OAuth App**. Nama: `Gudem Bee Farm editor`,
   Homepage URL: `https://gudem-bee-farm.vercel.app`, Authorization callback URL: `https://gudem-bee-farm.vercel.app/api/cms-auth`.
2. Register, lalu **Generate a new client secret**. Salin Client ID dan secret (secret hanya tampil sekali).
3. Vercel → proyek → Settings → Environment Variables: tambahkan `GITHUB_CLIENT_ID` dan `GITHUB_CLIENT_SECRET`
   (Production), lalu Redeploy. Jangan pernah menaruh secret di file repositori.
4. **Tambah editor:** repositori GitHub → Settings → Collaborators → Add people (peran Write). Setiap editor perlu akun
   GitHub gratis. **Hapus editor** dengan cara yang sama.
5. Coba: buka `<situs>/cms/`, login, ubah teks percobaan, simpan, cek situs setelah satu menit, lalu batalkan.

### Agar tetap berjalan bertahun-tahun (periksa setahun sekali)
- **Akun:** repositori GitHub, proyek Vercel dan OAuth App dimiliki akun yang dikuasai kebun, dengan minimal dua orang yang
  bisa login. Pindahkan sebelum mahasiswa pergi.
- **Node.js di Vercel:** Project Settings → Node.js Version: pilih versi terbaru yang tersedia.
- **Cadangan:** otomatis. Setiap tanggal 1, GitHub Action (`.github/workflows/monthly-backup.yml`) menyimpan semua
  statistik ke **branch `backups`** di repositori (`stats-all.csv`, `months/YYYY-MM.csv`, `switches.json`). Branch itu
  tidak pernah dipublikasikan, jadi angkanya tetap privat. Sekali saja: GitHub → Settings → Secrets and variables →
  Actions → New repository secret `STATS_PIN` = PIN staf (ganti juga di sana jika PIN diganti). Menjalankan manual:
  Actions → Monthly backup → Run workflow.
- **Editor:** buka `/cms/` dan login. Jika editor berhenti bekerja, panduan tidak terpengaruh; content.json tetap bisa
  diedit manual.
- **Papan QR:** jangan pernah mengganti nama atau menghapus proyek Vercel (alamatnya tercetak di setiap papan).

### Mematikan lebah atau produk (tanpa kode)
Buka `<situs>/#/admin` (PIN staf) → **Lebah & toko**. Ketuk saklar: lebah yang sudah tidak dipelihara, atau produk yang
habis, hilang dari panduan semua pengunjung dalam satu menit (paspor, jumlah cap, lencana, poster, toko). Ketuk lagi untuk
menampilkannya kembali. Lepas juga papan sarang lebah itu. Minimal satu lebah selalu aktif. Di teks, tulis `{bees}`
(bukan angka 7) supaya jumlahnya selalu benar.

### Mengganti PIN staf
PIN staf membuka Statistik (`#/admin`) dan papan QR (`#/signs`). **Jangan pernah menulis PIN itu sendiri di file mana pun**
(repo bisa dilihat orang lain). Yang disimpan hanya "sidik jari" PIN (hash SHA-256): 64 huruf/angka acak.

1. Pilih PIN baru (misalnya 6 angka). Buat hash-nya di Terminal:
   - Mac: `printf '123456' | shasum -a 256`
   - Linux: `printf '123456' | sha256sum`
   - Windows (PowerShell): `[BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes('123456'))).Replace('-','').ToLower()`

   Ganti `123456` dengan PIN baru. Salin 64 huruf/angka yang muncul (tanpa tanda `-` di belakangnya).
2. Tempel hash itu di **dua** tempat, menggantikan yang lama (cari `STAFF_PIN_HASH`):
   - `js/core.js` (yang memeriksa PIN di layar)
   - `api/_pin.js` (server: statistik dan saklar Lebah & toko)

   Keduanya harus sama. Kalau hanya satu yang diganti, PIN baru akan ditolak.
3. Di `sw.js`, naikkan `CACHE_VERSION` (misalnya `gudem-shell-v105` → `gudem-shell-v106`) supaya ponsel memuat versi baru.
4. Jalankan `node tools/check.mjs` (harus "All good"), lalu simpan dan publish (lihat bagian 6).
5. Coba: buka `<situs>/#/admin`, ketik PIN baru (harus terbuka) dan PIN lama (harus ditolak).
6. Beri tahu staf PIN baru secara langsung (bukan lewat grup chat atau file). Kartu QR staf tidak perlu dicetak ulang.

Catatan: di Vercel juga bisa diisi variabel `STAFF_PIN`, tetapi itu hanya mengganti PIN di server, bukan di layar.
Jadi tetap pakai langkah di atas.
