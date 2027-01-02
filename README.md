<div align="center">
  <img src="./public/logo.png" alt="Fajar Trans Madiun Logo" width="110" height="110" />

  # Fajar Trans Madiun — Website & Panel Admin Operasional
  **Solusi Transportasi, Rental Mobil, Dinas Kantor, Paket Wisata & Jemput Bandara di Madiun**
</div>

---

## Ringkasan Sistem

**Fajar Trans Madiun (`fajartrans-web`)** terdiri dari dua bagian utama:

1. **Website Publik** (`/`, `/armada`, `/tentang-kami`, `/kontak`)
   - Desain modern **Warm Ivory & Charcoal Editorial** selaras dengan logo emas-amber Fajar Trans, nyaman di mata, dengan struktur tata letak berbeda di setiap tab:
     - **Beranda (`/`)**: Editorial asymmetric hero, cakupan layanan, armada favorit, 4 langkah pemesanan, dan ulasan Google Maps.
     - **Armada (`/armada`)**: Showroom interaktif dengan filter kategori (`City Car`, `MPV`, `Minibus`), filter layanan (`Lepas Kunci` / `Dengan Supir`), pencarian, dan pengurutan harga.
     - **Tentang Kami (`/tentang-kami`)**: Profil dokumenter dengan foto garasi asli Tempursari, metrik layanan, Visi & Misi, dan standar operasional.
     - **Kontak (`/kontak`)**: Formulir penyusun pesan WhatsApp cepat + peta interaktif Google Maps lokasi garasi.
   - **Statistik Pengunjung Real-Time (`/api/visitors`)**: Menyimpan statistik harian/mingguan/bulanan/tahunan/total secara atomik di Supabase (`public.site_visitors`) dengan fallback otomatis.

2. **Panel Admin Operasional Internal (`/admin`)**
   - Khusus 1 akun **Owner** (tidak ditampilkan pada navigasi publik dan diblokir di `robots.txt` / `X-Robots-Tag`).
   - Route `/sim` lama telah dihapus (404).
   - Fitur lengkap:
     - **Beranda Operasional**: Ringkasan unit jalan, unit siap, unit kontrak, tagihan belum lunas, dan jadwal 7 hari ke depan.
     - **Catatan Sewa Harian**: Pengaturan tanggal & jam berangkat/pulang WIB, cek bentrok otomatis lintas sewa & kontrak, data instansi/kantor opsional, Nota WhatsApp, dan **Invoice Resmi PDF**.
     - **Unit Kontrak**: Pengelolaan kontrak bulanan/korporat lengkap dengan cicilan bulanan, Nota WA, dan **Invoice Resmi PDF**.
     - **Invoice Resmi PDF**: Dilengkapi logo usaha, kop & alamat kantor, nomor invoice & kode nota, tanggal & jam terbit WIB, tabel rincian layanan, **Terbilang** Bahasa Indonesia, status/stempel `LUNAS`, rekening bank transfer, serta tombol **Download PDF**, **Kirim PDF** (Web Share ke WhatsApp HP), dan **Cetak A4**.
     - **Armada & Rekap**: Status live (`Siap`, `Dipakai`, `Kontrak`, `Servis`), sinkronisasi latar belakang otomatis lintas perangkat tanpa tombol sinkron manual, rekap bulanan & per mobil, ekspor CSV (aman dari formula injection), serta cetak laporan.
     - **Pengaturan Invoice & Rekening**: Owner dapat mengubah kop usaha, NPWP, rekening bank, nama penandatangan, dan catatan kaki invoice kapan saja (tersimpan di Supabase `invoice_settings`).

---

## Arsitektur & Keamanan Supabase

Skema database lengkap berada di [`supabase/schema.sql`](./supabase/schema.sql) dan telah diterapkan ke project Supabase `fajartrans-madiun` (`ap-southeast-1` / Singapura):

- **Zero Client-Side Exposure**: Seluruh 8 tabel (`vehicles`, `rentals`, `contracts`, `invoice_settings`, `admin_audit_logs`, `auth_rate_limits`, `site_visitors`, `admin_revoked_sessions`) dan seluruh fungsi SQL mengaktifkan `ENABLE ROW LEVEL SECURITY`, `FORCE ROW LEVEL SECURITY`, policy `RESTRICTIVE DENY`, serta `REVOKE ALL` dari `PUBLIC`, `anon`, dan `authenticated`.
- **Akses Server-Only**: Hanya Next.js Route Handler (`/api/admin`, `/api/admin/auth`, `/api/visitors`) yang berkomunikasi dengan Supabase menggunakan `SUPABASE_SERVICE_ROLE_KEY` (tidak pernah memakai prefix `NEXT_PUBLIC_`).
- **Autentikasi Owner Diperketat**:
  - Cookie sesi `HttpOnly`, `SameSite=Lax`, `Secure` (HTTPS), ditandatangani HMAC-SHA256 (`ADMIN_AUTH_SECRET`), dengan pencabutan sesi terdistribusi (`public.admin_revoked_sessions`) saat logout.
  - Mendukung password plaintext env (`ADMIN_OWNER_PASSWORD`) maupun hash `scrypt` (`ADMIN_OWNER_PASSWORD_HASH`).
  - **Fail-Closed di Produksi**: Di lingkungan Vercel, login dan penyimpanan ditolak jika konfigurasi secret/password/Supabase belum lengkap.
  - **Anti Brute-Force Terdistribusi**: Maksimal 5 percobaan gagal per 15 menit per IP dan 15 percobaan per akun (kunci otomatis 15 menit, `429 Too Many Requests`) tersimpan di `public.auth_rate_limits`.
  - **Proteksi CSRF, Ukuran Payload & Header Keamanan**: Verifikasi `Origin`/`Referer`/`Sec-Fetch-Site`, batas ukuran body JSON (`413 Payload Too Large`), CSP produksi tanpa `'unsafe-eval'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `X-Robots-Tag: noindex` pada `/admin` & `/api`, `HSTS`, dan `Referrer-Policy`.

---

## Pengaturan Environment Variable

Salin [`.env.example`](./.env.example) menjadi `.env.local` untuk pengembangan lokal, dan pasang seluruh variabel berikut di **Vercel Project Settings -> Environment Variables**:

| Variabel | Wajib di Produksi | Keterangan |
|---|---|---|
| `SUPABASE_URL` | Ya | URL project Supabase (`https://<project-ref>.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Ya | Secret / `service_role` key dari Supabase Dashboard (JANGAN pakai `NEXT_PUBLIC_`) |
| `ADMIN_OWNER_USERNAME` | Ya | Username owner (default `owner`) |
| `ADMIN_OWNER_PASSWORD` | Ya* | Kata sandi owner (*atau gunakan `ADMIN_OWNER_PASSWORD_HASH`) |
| `ADMIN_AUTH_SECRET` | Ya | Kunci acak minimal 32 karakter untuk tanda tangan sesi cookie |

---

## Perintah Pengembangan & Verifikasi

```bash
npm install
npm run dev      # Jalankan server lokal di http://localhost:3000
npm test         # Jalankan unit test logika, invoice, dan keamanan auth
npm run lint     # Periksa ESLint
npm run build    # Build produksi Next.js
node scripts/smoke-test-server.mjs  # Pengujian HTTP, 404 /sim, CSRF, rate-limit, dan auth /admin
```
