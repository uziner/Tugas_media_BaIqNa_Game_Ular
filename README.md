# 🐍 Game Ular Edukasi 3D (Media Pembelajaran Interaktif)

Repositori ini berisi kode sumber untuk aplikasi web permainan edukasi **Ular Tangga / Game Ular 3D** berbasis *browser* (*client-side*). Proyek ini dikembangkan sebagai media pembelajaran interaktif yang menggabungkan elemen permainan 3D dengan sistem kuis real-time antara guru dan siswa.

---

## ✨ Fitur Utama

Berdasarkan struktur modul di dalam proyek ini, aplikasi memiliki beberapa fitur utama:

1. **Lingkungan & Karakter 3D Interaktif**
   - Rendering arena permainan 3D (`arena-3d.js`) dan model karakter pemain 3D (`karakter-3d.js`) lengkap dengan animasi (`animasi.js`), pergerakan (`gerakan.js`), serta efek suara (`suara.js`).
   - Dukungan mode layar penuh (`layar-penuh.js`) untuk pengalaman bermain yang imersif.

2. **Sistem Kuis & Manajemen Soal**
   - Bank soal bawaan (`data-soal.js`) yang terintegrasi dengan alur permainan (`menu-dan-kuis.js`).
   - Fitur **Impor Soal** (`impor-soal.js`) yang memudahkan pengajar memasukkan daftar pertanyaan baru secara dinamis.

3. **Mode Multipemain / Interaksi Guru & Siswa**
   - Koneksi jaringan terpisah untuk peran **Guru** (`jaringan-guru.js`) dan **Siswa** (`jaringan-siswa.js`).
   - Fitur **Remote Guru** (`remote-guru.js`) untuk mengontrol jalannya sesi permainan dari perangkat pengajar.
   - Integrasi **QR Code** (`qrcode.js`) untuk mempermudah siswa bergabung ke dalam sesi permainan secara cepat.

4. **Keamanan & Evaluasi Hasil Belajar**
   - Proteksi akses menggunakan kata sandi (`password.js` & `password.css`).
   - Pembuatan **Laporan Nilai** otomatis (`laporan-nilai.js`) untuk merekapitulasi skor dan hasil kuis siswa setelah permainan selesai.

5. **Siap Deployment & PWA-Ready**
   - Dilengkapi dengan set ikon lengkap (`icons/`) untuk berbagai perangkat (*favicon*, *Apple Touch Icon*, dan ikon aplikasi web).
   - Konfigurasi deployment siap pakai untuk platform **Vercel** (`vercel.json`).

---

## 📁 Struktur Direktori

```text
tugas_media_baiqna_game_ular/
├── css/
│   ├── password.css          # Styling untuk halaman/modal autentikasi kata sandi
│   └── style.css             # Styling utama antarmuka pengguna (UI) permainan
├── icons/                    # Aset ikon aplikasi untuk berbagai ukuran layar & perangkat
├── js/
│   ├── animasi.js            # Pengaturan animasi objek dan transisi dalam permainan
│   ├── arena-3d.js           # Pembuatan papan/arena permainan berbasis 3D
│   ├── aturan-permainan.js   # Logika dan mekanisme aturan main
│   ├── cdn-cadangan.js       # Mekanisme fallback jika library CDN utama gagal dimuat
│   ├── cek-library.js        # Validasi kesiapan library eksternal sebelum game dimulai
│   ├── data-soal.js          # Penyimpanan data pertanyaan kuis default
│   ├── gerakan.js            # Kontrol pergerakan karakter di dalam arena
│   ├── hapus-netlify.js      # Utilitas pembersihan elemen/script bawaan hosting
│   ├── impor-soal.js         # Parser dan pengelola fitur unggah/impor soal kuis
│   ├── jaringan-guru.js      # Logika koneksi dan manajemen room untuk sisi Guru
│   ├── jaringan-siswa.js     # Logika koneksi untuk sisi Siswa
│   ├── jaringan.js           # Modul inti komunikasi jaringan
│   ├── karakter-3d.js        # Pembuatan dan kustomisasi mesh karakter pemain 3D
│   ├── laporan-nilai.js      # Pengolahan skor dan ekspor/tampilan laporan evaluasi siswa
│   ├── layar-penuh.js        # Kontrol mode Fullscreen API
│   ├── menu-dan-kuis.js      # Pengelolaan navigasi menu dan tampilan pop-up kuis
│   ├── mulai.js              # Inisialisasi awal aplikasi dan game loop
│   ├── password.js           # Logika verifikasi kata sandi akses
│   ├── qrcode.js             # Generator QR Code untuk tautan/kode room permainan
│   ├── remote-guru.js        # Kontrol jarak jauh sesi permainan oleh guru
│   ├── state.js              # Manajemen state (status) global permainan
│   ├── suara.js              # Pengelola efek audio dan latar suara
│   └── tampilan-pemain.js    # Pembaruan UI terkait status, giliran, dan skor pemain
├── index.html                # Halaman utama aplikasi web
├── robots.txt                # Konfigurasi indexing mesin pencari
└── vercel.json               # Konfigurasi routing dan deployment untuk Vercel
```

---

## 🚀 Cara Menjalankan Proyek

Karena proyek ini dibangun menggunakan teknologi web standar (*HTML, CSS, dan Vanilla JavaScript*), Anda dapat menjalankannya dengan mudah tanpa proses *build* yang rumit:

### 1. Menjalankan Secara Lokal
1. **Clone** atau unduh repositori ini ke komputer Anda:
   ```bash
   git clone https://github.com/uziner/tugas_media_baiqna_game_ular.git
   ```
2. Masuk ke direktori proyek:
   ```bash
   cd tugas_media_baiqna_game_ular
   ```
3. Jalankan menggunakan *local web server* (sangat disarankan menggunakan ekstensi **Live Server** di VS Code, atau menggunakan Python/Node.js) agar modul JavaScript dan aset berjalan tanpa kendala CORS:
   ```bash
   # Menggunakan Python 3
   python -m http.server 8000
   ```
4. Buka browser dan akses `http://localhost:8000`.

### 2. Deploy ke Vercel
Repositori ini sudah dilengkapi dengan file `vercel.json`. Anda cukup menghubungkan repositori GitHub ini ke dashboard [Vercel](https://vercel.com/) untuk melakukan *deployment* otomatis secara gratis.

---

## 🛠️ Teknologi yang Digunakan

- **HTML5 & CSS3** — Struktur halaman dan tata letak responsif.
- **JavaScript (ES6+)** — Logika permainan, manajemen state, dan manipulasi DOM.
- **WebGL / 3D Rendering** — Visualisasi arena dan karakter 3D interaktif.
- **QRCode.js** — Pembuatan kode QR instan untuk bergabung ke dalam sesi permainan.

---

## 📝 Catatan Pengembangan

Proyek ini dibuat sebagai bagian dari **Tugas Media Pembelajaran (BaIqNa)**. Silakan sesuaikan daftar pertanyaan di dalam `js/data-soal.js` atau gunakan fitur impor soal langsung di dalam aplikasi untuk menyesuaikan materi pelajaran.