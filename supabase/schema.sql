-- =============================================================================
-- Fajar Trans Madiun — Skema Database Operasional Rental (/sim)
-- Jalankan file ini satu kali di Supabase SQL Editor untuk mengaktifkan
-- penyimpanan cloud lintas perangkat (HP & laptop owner).
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.sim_vehicles (
  id text PRIMARY KEY,
  nama text NOT NULL CHECK (char_length(trim(nama)) >= 2),
  plat_nomor text NOT NULL DEFAULT '',
  kategori text NOT NULL CHECK (kategori IN ('City Car', 'MPV', 'Minibus')),
  tipe_default text NOT NULL CHECK (tipe_default IN ('Lepas Kunci', 'Dengan Supir')),
  tarif_harian integer NOT NULL CHECK (tarif_harian > 0),
  kondisi text NOT NULL DEFAULT 'Siap' CHECK (kondisi IN ('Siap', 'Servis')),
  catatan text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sim_rentals (
  id text PRIMARY KEY,
  armada_id text NOT NULL REFERENCES public.sim_vehicles(id) ON DELETE RESTRICT,
  nama_penyewa text NOT NULL CHECK (char_length(trim(nama_penyewa)) >= 2),
  no_wa text NOT NULL DEFAULT '',
  tanggal_mulai date NOT NULL,
  jam_mulai text NOT NULL DEFAULT '08:00' CHECK (jam_mulai ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  tanggal_selesai date NOT NULL,
  jam_selesai text NOT NULL DEFAULT '08:00' CHECK (jam_selesai ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  durasi_hari integer NOT NULL CHECK (durasi_hari >= 1 AND durasi_hari <= 90),
  tipe_sewa text NOT NULL CHECK (tipe_sewa IN ('Lepas Kunci', 'Dengan Supir')),
  tarif_harian integer NOT NULL CHECK (tarif_harian > 0),
  biaya_tambahan integer NOT NULL DEFAULT 0 CHECK (biaya_tambahan >= 0),
  diskon_nominal integer NOT NULL DEFAULT 0 CHECK (diskon_nominal >= 0),
  total_biaya integer NOT NULL CHECK (total_biaya >= 0),
  jumlah_bayar integer NOT NULL DEFAULT 0 CHECK (jumlah_bayar >= 0 AND jumlah_bayar <= total_biaya),
  status text NOT NULL DEFAULT 'Booking' CHECK (status IN ('Booking', 'Berjalan', 'Selesai', 'Batal')),
  tujuan text NOT NULL DEFAULT '',
  catatan text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sim_rentals_time_order CHECK (
    tanggal_selesai > tanggal_mulai
    OR (tanggal_selesai = tanggal_mulai AND jam_selesai > jam_mulai)
  )
);

CREATE TABLE IF NOT EXISTS public.sim_contracts (
  id text PRIMARY KEY,
  armada_id text NOT NULL REFERENCES public.sim_vehicles(id) ON DELETE RESTRICT,
  nama_pihak text NOT NULL CHECK (char_length(trim(nama_pihak)) >= 2),
  pic_nama text NOT NULL DEFAULT '',
  no_wa text NOT NULL DEFAULT '',
  tanggal_mulai date NOT NULL,
  tanggal_selesai date NOT NULL,
  durasi_bulan integer NOT NULL CHECK (durasi_bulan >= 1 AND durasi_bulan <= 60),
  tarif_bulanan integer NOT NULL CHECK (tarif_bulanan > 0),
  total_nilai integer NOT NULL CHECK (total_nilai >= 0),
  jumlah_bayar integer NOT NULL DEFAULT 0 CHECK (jumlah_bayar >= 0 AND jumlah_bayar <= total_nilai),
  status text NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif', 'Selesai', 'Batal')),
  catatan text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sim_contracts_date_order CHECK (tanggal_selesai > tanggal_mulai)
);

-- Index untuk performa query harian, cek bentrok jadwal, dan rekap bulanan
CREATE INDEX IF NOT EXISTS idx_sim_rentals_armada_id
  ON public.sim_rentals (armada_id);

CREATE INDEX IF NOT EXISTS idx_sim_rentals_tanggal_mulai
  ON public.sim_rentals (tanggal_mulai DESC);

CREATE INDEX IF NOT EXISTS idx_sim_rentals_active_schedule
  ON public.sim_rentals (armada_id, tanggal_mulai, tanggal_selesai)
  WHERE status IN ('Booking', 'Berjalan');

CREATE INDEX IF NOT EXISTS idx_sim_contracts_armada_id
  ON public.sim_contracts (armada_id);

CREATE INDEX IF NOT EXISTS idx_sim_contracts_active
  ON public.sim_contracts (armada_id, tanggal_mulai, tanggal_selesai)
  WHERE status = 'Aktif';

-- Kunci keamanan penuh: hanya server API (/api/sim) dengan service_role yang boleh akses
ALTER TABLE public.sim_vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sim_rentals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sim_contracts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.sim_vehicles FROM anon, authenticated;
REVOKE ALL ON public.sim_rentals FROM anon, authenticated;
REVOKE ALL ON public.sim_contracts FROM anon, authenticated;
