# 🎓 AlumnusTrace: Sistem Pelacakan Alumni Terintegrasi

**AlumnusTrace** adalah platform dashboard manajemen data alumni berskala besar yang dirancang untuk efisiensi, kecepatan, dan estetika premium. Aplikasi ini dibangun dengan arsitektur full-stack untuk menangani lebih dari **140.000 data alumni** dengan performa yang tetap responsif.

---

## ✨ Fitur Utama

- **📊 Dashboard Statistik Real-time**: Visualisasi data alumni berdasarkan status validasi dan ketersediaan informasi karir.
- **🔍 Pencarian Cerdas & Cepat**: Fitur pencarian berbasis NIM atau Nama dengan performa tinggi (didukung oleh indexing database).
- **🖱️ Floating Search Experience**: Bar pencarian dinamis yang muncul secara elegan saat pengguna melakukan scroll pada data.
- **🛡️ Sistem Validasi Dua Tahap**:
  - **Otomatis**: Sistem melacak kelengkapan data (LinkedIn, HP, Email) untuk menentukan status awal.
  - **Manual**: Fitur kurasi oleh administrator untuk memastikan data benar-benar akurat.
- **📱 Desain Modern & Responsif**: Antarmuka berbasis *Glassmorphism* dengan tema gelap yang premium, dioptimalkan untuk berbagai ukuran layar.
- **⚡ Performa Skala Besar**: Menggunakan teknik *Server-side Pagination* (PHP & MySQL) untuk memastikan loading data tetap instan meskipun dataset sangat besar.

---

## 📋 Feature Checklist & Status

| Kategori | Fitur Utama | Status | Deskripsi |
| :--- | :--- | :---: | :--- |
| **Core** | Dashboard Statistik | ✅ | Visualisasi jumlah alumni & status validasi. |
| | Search NIM & Nama | ✅ | Pencarian instan pada 140k+ data. |
| | Paginasi Server-side | ✅ | Loading data per halaman (30 data/load). |
| | Detail Profil Alumni | ✅ | Halaman khusus informasi detail tiap alumni. |
| **UX/UI** | Floating Search Bar | ✅ | Bar pencarian dinamis saat scroll ke bawah. |
| | Glassmorphism Design | ✅ | Tema gelap modern dengan efek kaca transparan. |
| | Smooth Transitions | ✅ | Animasi antar halaman & transisi halus. |
| | Responsive Layout | ✅ | Tampilan optimal di Mobile, Tablet, & Desktop. |
| **Security** | .env Credentials | ✅ | Melindungi password database & admin. |
| | .htaccess Protection | ✅ | Memblokir akses publik ke folder sensitif. |
| | Login Authentication | ✅ | Gerbang keamanan untuk akses Dashboard. |
| **Database** | MySQL Integration | ✅ | Penyimpanan data terstruktur & aman. |
| | Indexed Search | ✅ | Kecepatan pencarian optimal dengan Indexing. |

---

## 🛠️ Arsitektur Teknologi

Aplikasi ini menggunakan stack teknologi modern yang berfokus pada performa dan skalabilitas:

### Backend (Server-side)
- **PHP 8.x**: Bahasa pemrograman utama untuk logika API dan pengolahan data.
- **MySQL**: Sistem manajemen database untuk penyimpanan data alumni yang terstruktur.
- **RESTful API Architecture**: Komunikasi data antara frontend dan backend melalui endpoint API yang efisien.
- **Security Logic**: Perlindungan data sensitif menggunakan file `.env` dan proteksi `.htaccess` untuk mengamankan direktori server.

### Frontend (Client-side)
- **Vanilla JavaScript (ES6+)**: Logika aplikasi tanpa ketergantungan library berat untuk memastikan kecepatan loading.
- **Tailwind CSS**: Framework CSS untuk styling yang cepat, modern, dan konsisten.
- **Aesthetic Components**: Penggunaan Google Fonts (Inter) dan FontAwesome untuk elemen visual yang elegan.
- **Dynamic Interaction**: Animasi transisi antar halaman dan efek kursor kustom untuk pengalaman pengguna yang lebih hidup.

---

## 🏗️ Struktur Proyek

```
dailyproject4/
├── api/                # Logika Backend & Koneksi Database
├── css/                # Token & Utility Desain
├── js/                 # Logika Utama Dashboard & Profil
├── img/                # Aset Visual & Logo
├── sql/                # Skema Database (MySQL)
├── index.html          # Gerbang Utama Dashboard
├── alumni-profile.html # Halaman Detail Alumni
├── .htaccess           # Keamanan & Konfigurasi Server
└── .env                # Pengaturan Lingkungan (Database & Admin)
```

---

## 🛡️ Keamanan Data

- **API Protection**: Memastikan setiap permintaan data diproses dengan aman di sisi server.
- **Credential Masking**: Password dan informasi database tidak pernah diekspos di kode frontend.
- **Directory Security**: Menggunakan konfigurasi `.htaccess` untuk memblokir akses publik ke file konfigurasi sensitif.

---

## 🚀 Kesimpulan

AlumnusTrace bukan sekadar dashboard data biasa; ini adalah solusi komprehensif untuk institusi yang ingin mengelola data alumni dalam jumlah besar dengan cara yang modern, aman, dan sangat cepat.

**Dirancang untuk Masa Depan Digital Alumni.**
*Mei 2026 - Final Production Release*
