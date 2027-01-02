-- =============================================================================
-- Fajar Trans Madiun — Hardened Production Database Schema (Supabase Postgres 17)
-- Project: fajartrans-madiun (ap-southeast-1)
-- Security Model: Zero client-side exposure. All tables locked down with
-- RLS + FORCE RLS + RESTRICTIVE DENY + REVOKE ALL from PUBLIC/anon/authenticated.
-- Only Next.js server routes (/api/admin, /api/visitors) using service_role
-- (never exposed to browser) may access this database.
-- =============================================================================

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.vehicles (
  id text PRIMARY KEY CHECK (id ~ '^[A-Z0-9_-]{2,32}$'),
  nama text NOT NULL CHECK (char_length(trim(nama)) >= 2 AND char_length(nama) <= 120),
  plat_nomor text NOT NULL DEFAULT '' CHECK (char_length(plat_nomor) <= 24),
  warna text NOT NULL DEFAULT '' CHECK (char_length(warna) <= 40),
  kategori text NOT NULL CHECK (kategori IN ('City Car', 'MPV', 'Minibus')),
  tipe_default text NOT NULL CHECK (tipe_default IN ('Lepas Kunci', 'Dengan Supir')),
  tarif_harian bigint NOT NULL CHECK (tarif_harian > 0 AND tarif_harian <= 100000000),
  kondisi text NOT NULL DEFAULT 'Siap' CHECK (kondisi IN ('Siap', 'Servis')),
  catatan text NOT NULL DEFAULT '' CHECK (char_length(catatan) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.rentals (
  id text PRIMARY KEY CHECK (id ~ '^[A-Z0-9_-]{2,32}$'),
  armada_id text NOT NULL REFERENCES public.vehicles(id) ON DELETE RESTRICT,
  nama_penyewa text NOT NULL CHECK (char_length(trim(nama_penyewa)) >= 2 AND char_length(nama_penyewa) <= 150),
  instansi_penyewa text NOT NULL DEFAULT '' CHECK (char_length(instansi_penyewa) <= 180),
  alamat_penyewa text NOT NULL DEFAULT '' CHECK (char_length(alamat_penyewa) <= 300),
  no_wa text NOT NULL DEFAULT '' CHECK (char_length(no_wa) <= 32),
  tanggal_mulai date NOT NULL,
  jam_mulai text NOT NULL DEFAULT '08:00' CHECK (jam_mulai ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  tanggal_selesai date NOT NULL,
  jam_selesai text NOT NULL DEFAULT '08:00' CHECK (jam_selesai ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  durasi_hari integer NOT NULL CHECK (durasi_hari >= 1 AND durasi_hari <= 90),
  tipe_sewa text NOT NULL CHECK (tipe_sewa IN ('Lepas Kunci', 'Dengan Supir')),
  tarif_harian bigint NOT NULL CHECK (tarif_harian > 0 AND tarif_harian <= 100000000),
  biaya_tambahan bigint NOT NULL DEFAULT 0 CHECK (biaya_tambahan >= 0 AND biaya_tambahan <= 1000000000),
  keterangan_tambahan text NOT NULL DEFAULT '' CHECK (char_length(keterangan_tambahan) <= 200),
  diskon_nominal bigint NOT NULL DEFAULT 0 CHECK (diskon_nominal >= 0),
  total_biaya bigint NOT NULL CHECK (total_biaya >= 0),
  jumlah_bayar bigint NOT NULL DEFAULT 0 CHECK (jumlah_bayar >= 0 AND jumlah_bayar <= total_biaya),
  metode_bayar text NOT NULL DEFAULT '' CHECK (char_length(metode_bayar) <= 60),
  status text NOT NULL DEFAULT 'Booking' CHECK (status IN ('Booking', 'Berjalan', 'Selesai', 'Batal')),
  tujuan text NOT NULL DEFAULT '' CHECK (char_length(tujuan) <= 200),
  catatan text NOT NULL DEFAULT '' CHECK (char_length(catatan) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rentals_time_order CHECK (
    tanggal_selesai > tanggal_mulai
    OR (tanggal_selesai = tanggal_mulai AND jam_selesai > jam_mulai)
  )
);

CREATE TABLE IF NOT EXISTS public.contracts (
  id text PRIMARY KEY CHECK (id ~ '^[A-Z0-9_-]{2,32}$'),
  armada_id text NOT NULL REFERENCES public.vehicles(id) ON DELETE RESTRICT,
  nama_pihak text NOT NULL CHECK (char_length(trim(nama_pihak)) >= 2 AND char_length(nama_pihak) <= 180),
  alamat_pihak text NOT NULL DEFAULT '' CHECK (char_length(alamat_pihak) <= 300),
  pic_nama text NOT NULL DEFAULT '' CHECK (char_length(pic_nama) <= 120),
  no_wa text NOT NULL DEFAULT '' CHECK (char_length(no_wa) <= 32),
  tanggal_mulai date NOT NULL,
  tanggal_selesai date NOT NULL,
  durasi_bulan integer NOT NULL CHECK (durasi_bulan >= 1 AND durasi_bulan <= 60),
  tarif_bulanan bigint NOT NULL CHECK (tarif_bulanan > 0 AND tarif_bulanan <= 1000000000),
  total_nilai bigint NOT NULL CHECK (total_nilai >= 0),
  jumlah_bayar bigint NOT NULL DEFAULT 0 CHECK (jumlah_bayar >= 0 AND jumlah_bayar <= total_nilai),
  metode_bayar text NOT NULL DEFAULT '' CHECK (char_length(metode_bayar) <= 60),
  status text NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif', 'Selesai', 'Batal')),
  catatan text NOT NULL DEFAULT '' CHECK (char_length(catatan) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT contracts_date_order CHECK (tanggal_selesai > tanggal_mulai)
);

CREATE TABLE IF NOT EXISTS public.invoice_settings (
  id text PRIMARY KEY CHECK (id = 'default'),
  company_name text NOT NULL DEFAULT 'Fajar Trans Madiun' CHECK (char_length(trim(company_name)) >= 2 AND char_length(company_name) <= 120),
  company_tagline text NOT NULL DEFAULT 'Rental Mobil, Paket Wisata & Transportasi Korporat' CHECK (char_length(company_tagline) <= 180),
  company_address text NOT NULL DEFAULT 'Jl. Cemp. Sari, Nongkobener, Tempursari, Kec. Wungu, Kabupaten Madiun, Jawa Timur 63181' CHECK (char_length(company_address) <= 300),
  company_phone text NOT NULL DEFAULT '0897-7312-135' CHECK (char_length(company_phone) <= 40),
  company_email text NOT NULL DEFAULT 'Fajartric@gmail.com' CHECK (char_length(company_email) <= 120),
  company_npwp text NOT NULL DEFAULT '' CHECK (char_length(company_npwp) <= 50),
  bank_name text NOT NULL DEFAULT '' CHECK (char_length(bank_name) <= 80),
  bank_account_number text NOT NULL DEFAULT '' CHECK (char_length(bank_account_number) <= 60),
  bank_account_holder text NOT NULL DEFAULT '' CHECK (char_length(bank_account_holder) <= 120),
  signer_name text NOT NULL DEFAULT 'Fajar Trans Madiun' CHECK (char_length(signer_name) <= 120),
  signer_title text NOT NULL DEFAULT 'Owner / Pimpinan' CHECK (char_length(signer_title) <= 120),
  invoice_notes text NOT NULL DEFAULT 'Terima kasih telah mempercayakan perjalanan Anda kepada Fajar Trans Madiun.' CHECK (char_length(invoice_notes) <= 600),
  payment_terms text NOT NULL DEFAULT 'Pembayaran dapat dilakukan melalui transfer ke rekening resmi di atas atau tunai saat serah terima unit.' CHECK (char_length(payment_terms) <= 600),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.invoice_settings (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor text NOT NULL CHECK (char_length(actor) <= 80),
  action text NOT NULL CHECK (char_length(action) <= 80),
  entity_type text NOT NULL DEFAULT '' CHECK (char_length(entity_type) <= 40),
  entity_id text NOT NULL DEFAULT '' CHECK (char_length(entity_id) <= 64),
  ip_hash text NOT NULL DEFAULT '' CHECK (char_length(ip_hash) <= 64),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.auth_rate_limits (
  key text PRIMARY KEY CHECK (char_length(key) <= 128),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  window_started_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.site_visitors (
  bucket_key text PRIMARY KEY CHECK (char_length(bucket_key) <= 64),
  count bigint NOT NULL DEFAULT 0 CHECK (count >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_revoked_sessions (
  jti text PRIMARY KEY CHECK (char_length(jti) BETWEEN 8 AND 64),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rentals_armada_id ON public.rentals (armada_id);
CREATE INDEX IF NOT EXISTS idx_rentals_tanggal_mulai ON public.rentals (tanggal_mulai DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_rentals_active_schedule ON public.rentals (armada_id, tanggal_mulai, tanggal_selesai) WHERE status IN ('Booking', 'Berjalan');
CREATE INDEX IF NOT EXISTS idx_contracts_armada_id ON public.contracts (armada_id);
CREATE INDEX IF NOT EXISTS idx_contracts_tanggal_mulai ON public.contracts (tanggal_mulai DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_contracts_active ON public.contracts (armada_id, tanggal_mulai, tanggal_selesai) WHERE status = 'Aktif';
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at ON public.admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_auth_rate_limits_updated_at ON public.auth_rate_limits (updated_at);
CREATE INDEX IF NOT EXISTS idx_admin_revoked_sessions_expires_at ON public.admin_revoked_sessions (expires_at);

DROP TRIGGER IF EXISTS trg_vehicles_updated_at ON public.vehicles;
CREATE TRIGGER trg_vehicles_updated_at BEFORE UPDATE ON public.vehicles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_rentals_updated_at ON public.rentals;
CREATE TRIGGER trg_rentals_updated_at BEFORE UPDATE ON public.rentals FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_contracts_updated_at ON public.contracts;
CREATE TRIGGER trg_contracts_updated_at BEFORE UPDATE ON public.contracts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_invoice_settings_updated_at ON public.invoice_settings;
CREATE TRIGGER trg_invoice_settings_updated_at BEFORE UPDATE ON public.invoice_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_auth_rate_limits_updated_at ON public.auth_rate_limits;
CREATE TRIGGER trg_auth_rate_limits_updated_at BEFORE UPDATE ON public.auth_rate_limits FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.ops_replace_all_data(
  p_vehicles jsonb,
  p_rentals jsonb,
  p_contracts jsonb,
  p_settings jsonb DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.rentals;
  DELETE FROM public.contracts;
  DELETE FROM public.vehicles;

  IF p_vehicles IS NOT NULL AND jsonb_typeof(p_vehicles) = 'array' AND jsonb_array_length(p_vehicles) > 0 THEN
    INSERT INTO public.vehicles (id, nama, plat_nomor, warna, kategori, tipe_default, tarif_harian, kondisi, catatan, created_at)
    SELECT
      r->>'id', r->>'nama', COALESCE(r->>'plat_nomor', ''), COALESCE(r->>'warna', ''), r->>'kategori', r->>'tipe_default',
      (r->>'tarif_harian')::bigint, COALESCE(r->>'kondisi', 'Siap'), COALESCE(r->>'catatan', ''),
      COALESCE((r->>'created_at')::timestamptz, now())
    FROM jsonb_array_elements(p_vehicles) AS r;
  END IF;

  IF p_rentals IS NOT NULL AND jsonb_typeof(p_rentals) = 'array' AND jsonb_array_length(p_rentals) > 0 THEN
    INSERT INTO public.rentals (
      id, armada_id, nama_penyewa, instansi_penyewa, alamat_penyewa, no_wa,
      tanggal_mulai, jam_mulai, tanggal_selesai, jam_selesai, durasi_hari,
      tipe_sewa, tarif_harian, biaya_tambahan, keterangan_tambahan, diskon_nominal,
      total_biaya, jumlah_bayar, metode_bayar, status, tujuan, catatan, created_at, updated_at
    )
    SELECT
      r->>'id', r->>'armada_id', r->>'nama_penyewa', COALESCE(r->>'instansi_penyewa', ''),
      COALESCE(r->>'alamat_penyewa', ''), COALESCE(r->>'no_wa', ''), (r->>'tanggal_mulai')::date,
      COALESCE(r->>'jam_mulai', '08:00'), (r->>'tanggal_selesai')::date, COALESCE(r->>'jam_selesai', '08:00'),
      (r->>'durasi_hari')::integer, r->>'tipe_sewa', (r->>'tarif_harian')::bigint,
      COALESCE((r->>'biaya_tambahan')::bigint, 0), COALESCE(r->>'keterangan_tambahan', ''),
      COALESCE((r->>'diskon_nominal')::bigint, 0), (r->>'total_biaya')::bigint,
      COALESCE((r->>'jumlah_bayar')::bigint, 0), COALESCE(r->>'metode_bayar', ''),
      COALESCE(r->>'status', 'Booking'), COALESCE(r->>'tujuan', ''), COALESCE(r->>'catatan', ''),
      COALESCE((r->>'created_at')::timestamptz, now()), COALESCE((r->>'updated_at')::timestamptz, now())
    FROM jsonb_array_elements(p_rentals) AS r;
  END IF;

  IF p_contracts IS NOT NULL AND jsonb_typeof(p_contracts) = 'array' AND jsonb_array_length(p_contracts) > 0 THEN
    INSERT INTO public.contracts (
      id, armada_id, nama_pihak, alamat_pihak, pic_nama, no_wa,
      tanggal_mulai, tanggal_selesai, durasi_bulan, tarif_bulanan,
      total_nilai, jumlah_bayar, metode_bayar, status, catatan, created_at, updated_at
    )
    SELECT
      r->>'id', r->>'armada_id', r->>'nama_pihak', COALESCE(r->>'alamat_pihak', ''),
      COALESCE(r->>'pic_nama', ''), COALESCE(r->>'no_wa', ''), (r->>'tanggal_mulai')::date,
      (r->>'tanggal_selesai')::date, (r->>'durasi_bulan')::integer, (r->>'tarif_bulanan')::bigint,
      (r->>'total_nilai')::bigint, COALESCE((r->>'jumlah_bayar')::bigint, 0),
      COALESCE(r->>'metode_bayar', ''), COALESCE(r->>'status', 'Aktif'), COALESCE(r->>'catatan', ''),
      COALESCE((r->>'created_at')::timestamptz, now()), COALESCE((r->>'updated_at')::timestamptz, now())
    FROM jsonb_array_elements(p_contracts) AS r;
  END IF;

  IF p_settings IS NOT NULL AND jsonb_typeof(p_settings) = 'object' THEN
    INSERT INTO public.invoice_settings (
      id, company_name, company_tagline, company_address, company_phone,
      company_email, company_npwp, bank_name, bank_account_number,
      bank_account_holder, signer_name, signer_title, invoice_notes, payment_terms
    ) VALUES (
      'default',
      COALESCE(NULLIF(trim(p_settings->>'company_name'), ''), 'Fajar Trans Madiun'),
      COALESCE(p_settings->>'company_tagline', 'Rental Mobil, Paket Wisata & Transportasi Korporat'),
      COALESCE(p_settings->>'company_address', 'Jl. Cemp. Sari, Nongkobener, Tempursari, Kec. Wungu, Kabupaten Madiun, Jawa Timur 63181'),
      COALESCE(p_settings->>'company_phone', '0897-7312-135'),
      COALESCE(p_settings->>'company_email', 'Fajartric@gmail.com'),
      COALESCE(p_settings->>'company_npwp', ''),
      COALESCE(p_settings->>'bank_name', ''),
      COALESCE(p_settings->>'bank_account_number', ''),
      COALESCE(p_settings->>'bank_account_holder', ''),
      COALESCE(p_settings->>'signer_name', 'Fajar Trans Madiun'),
      COALESCE(p_settings->>'signer_title', 'Owner / Pimpinan'),
      COALESCE(p_settings->>'invoice_notes', 'Terima kasih telah mempercayakan perjalanan Anda kepada Fajar Trans Madiun.'),
      COALESCE(p_settings->>'payment_terms', 'Pembayaran dapat dilakukan melalui transfer ke rekening resmi di atas atau tunai saat serah terima unit.')
    )
    ON CONFLICT (id) DO UPDATE SET
      company_name = EXCLUDED.company_name,
      company_tagline = EXCLUDED.company_tagline,
      company_address = EXCLUDED.company_address,
      company_phone = EXCLUDED.company_phone,
      company_email = EXCLUDED.company_email,
      company_npwp = EXCLUDED.company_npwp,
      bank_name = EXCLUDED.bank_name,
      bank_account_number = EXCLUDED.bank_account_number,
      bank_account_holder = EXCLUDED.bank_account_holder,
      signer_name = EXCLUDED.signer_name,
      signer_title = EXCLUDED.signer_title,
      invoice_notes = EXCLUDED.invoice_notes,
      payment_terms = EXCLUDED.payment_terms;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.ops_check_login_rate_limit(
  p_key text,
  p_max_attempts integer DEFAULT 5,
  p_window_seconds integer DEFAULT 900,
  p_lock_seconds integer DEFAULT 900,
  p_record_failure boolean DEFAULT false
)
RETURNS TABLE (allowed boolean, remaining_attempts integer, retry_after_seconds integer)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := now();
  v_row public.auth_rate_limits%ROWTYPE;
BEGIN
  DELETE FROM public.auth_rate_limits
  WHERE updated_at < v_now - interval '1 day'
    AND (locked_until IS NULL OR locked_until <= v_now);

  IF NOT p_record_failure THEN
    SELECT * INTO v_row FROM public.auth_rate_limits WHERE key = p_key;

    IF FOUND AND v_row.locked_until IS NOT NULL AND v_row.locked_until > v_now THEN
      RETURN QUERY SELECT false, 0, GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_row.locked_until - v_now)))::integer);
      RETURN;
    END IF;

    IF NOT FOUND OR v_row.window_started_at + make_interval(secs => p_window_seconds) <= v_now THEN
      RETURN QUERY SELECT true, p_max_attempts, 0;
    ELSE
      RETURN QUERY SELECT true, GREATEST(0, p_max_attempts - v_row.attempts), 0;
    END IF;
    RETURN;
  END IF;

  INSERT INTO public.auth_rate_limits (key, attempts, window_started_at, locked_until, updated_at)
  VALUES (
    p_key,
    1,
    v_now,
    CASE WHEN 1 >= p_max_attempts THEN v_now + make_interval(secs => p_lock_seconds) ELSE NULL END,
    v_now
  )
  ON CONFLICT (key) DO UPDATE SET
    window_started_at = CASE
      WHEN public.auth_rate_limits.locked_until IS NOT NULL AND public.auth_rate_limits.locked_until > v_now
        THEN public.auth_rate_limits.window_started_at
      WHEN public.auth_rate_limits.window_started_at + make_interval(secs => p_window_seconds) <= v_now
        THEN v_now
      ELSE public.auth_rate_limits.window_started_at
    END,
    attempts = CASE
      WHEN public.auth_rate_limits.locked_until IS NOT NULL AND public.auth_rate_limits.locked_until > v_now
        THEN public.auth_rate_limits.attempts
      WHEN public.auth_rate_limits.window_started_at + make_interval(secs => p_window_seconds) <= v_now
        THEN 1
      ELSE public.auth_rate_limits.attempts + 1
    END,
    locked_until = CASE
      WHEN public.auth_rate_limits.locked_until IS NOT NULL AND public.auth_rate_limits.locked_until > v_now
        THEN public.auth_rate_limits.locked_until
      WHEN (
        CASE
          WHEN public.auth_rate_limits.window_started_at + make_interval(secs => p_window_seconds) <= v_now
            THEN 1
          ELSE public.auth_rate_limits.attempts + 1
        END
      ) >= p_max_attempts
        THEN v_now + make_interval(secs => p_lock_seconds)
      ELSE NULL
    END,
    updated_at = v_now
  RETURNING * INTO v_row;

  IF v_row.locked_until IS NOT NULL AND v_row.locked_until > v_now THEN
    RETURN QUERY SELECT false, 0, GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_row.locked_until - v_now)))::integer);
  ELSE
    RETURN QUERY SELECT true, GREATEST(0, p_max_attempts - v_row.attempts), 0;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.ops_clear_login_rate_limit(p_key text)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.auth_rate_limits WHERE key = p_key;
END;
$$;

CREATE OR REPLACE FUNCTION public.ops_hit_visitor_buckets(
  p_keys text[],
  p_increment boolean DEFAULT false
)
RETURNS TABLE (bucket_key text, count bigint)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF p_increment THEN
    INSERT INTO public.site_visitors (bucket_key, count, updated_at)
    SELECT DISTINCT k, 1, now() FROM unnest(p_keys) AS k ORDER BY k
    ON CONFLICT ON CONSTRAINT site_visitors_pkey DO UPDATE
      SET count = public.site_visitors.count + 1, updated_at = now();
  END IF;

  RETURN QUERY
  SELECT k AS bucket_key, COALESCE(v.count, 0)::bigint AS count
  FROM unnest(p_keys) AS k
  LEFT JOIN public.site_visitors AS v ON v.bucket_key = k;
END;
$$;

CREATE OR REPLACE FUNCTION public.ops_revoke_session_jti(
  p_jti text,
  p_expires_at timestamptz
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.admin_revoked_sessions WHERE expires_at <= now();
  INSERT INTO public.admin_revoked_sessions (jti, expires_at, revoked_at)
  VALUES (p_jti, p_expires_at, now())
  ON CONFLICT (jti) DO UPDATE SET expires_at = EXCLUDED.expires_at, revoked_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.ops_is_session_revoked(p_jti text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.admin_revoked_sessions
    WHERE jti = p_jti AND expires_at > now()
  );
END;
$$;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'vehicles', 'rentals', 'contracts', 'invoice_settings',
    'admin_audit_logs', 'auth_rate_limits', 'site_visitors',
    'admin_revoked_sessions'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', tbl);
    EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', tbl);
    EXECUTE format('DROP POLICY IF EXISTS deny_all_client_access ON public.%I', tbl);
    EXECUTE format(
      'CREATE POLICY deny_all_client_access ON public.%I AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)',
      tbl
    );
  END LOOP;
END $$;

REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

REVOKE ALL ON FUNCTION public.ops_replace_all_data(jsonb, jsonb, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ops_replace_all_data(jsonb, jsonb, jsonb, jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.ops_check_login_rate_limit(text, integer, integer, integer, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ops_check_login_rate_limit(text, integer, integer, integer, boolean) TO service_role;

REVOKE ALL ON FUNCTION public.ops_clear_login_rate_limit(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ops_clear_login_rate_limit(text) TO service_role;

REVOKE ALL ON FUNCTION public.ops_hit_visitor_buckets(text[], boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ops_hit_visitor_buckets(text[], boolean) TO service_role;

REVOKE ALL ON FUNCTION public.ops_revoke_session_jti(text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ops_revoke_session_jti(text, timestamptz) TO service_role;

REVOKE ALL ON FUNCTION public.ops_is_session_revoked(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ops_is_session_revoked(text) TO service_role;

-- Seed template katalog resmi (plat nomor asli diisi privat via Supabase / panel /admin)
INSERT INTO public.vehicles (id, nama, plat_nomor, warna, kategori, tipe_default, tarif_harian, kondisi, catatan)
VALUES
  ('ARM-01', 'New Brio MT', '', 'Putih', 'City Car', 'Lepas Kunci', 300000, 'Siap', 'Manual'),
  ('ARM-02', 'New Brio MT', '', 'Merah', 'City Car', 'Lepas Kunci', 300000, 'Siap', 'Manual'),
  ('ARM-03', 'New Brio AT', '', 'Lemon', 'City Car', 'Lepas Kunci', 300000, 'Siap', 'Matic'),
  ('ARM-04', 'Brio AT', '', 'Kuning', 'City Car', 'Lepas Kunci', 300000, 'Siap', 'Matic'),
  ('ARM-05', 'Brio AT', '', 'Kuning', 'City Car', 'Lepas Kunci', 300000, 'Siap', 'Matic'),
  ('ARM-06', 'All New Avanza AT', '', 'Hitam', 'MPV', 'Lepas Kunci', 350000, 'Siap', 'Matic'),
  ('ARM-07', 'All New Avanza AT', '', 'Hitam', 'MPV', 'Lepas Kunci', 350000, 'Siap', 'Matic'),
  ('ARM-08', 'All New Xenia MT', '', 'Putih', 'MPV', 'Lepas Kunci', 350000, 'Siap', 'Manual'),
  ('ARM-09', 'Avanza Veloz FC MT', '', 'Putih', 'MPV', 'Lepas Kunci', 350000, 'Siap', 'Manual'),
  ('ARM-10', 'Xenia FC MT', '', 'Putih', 'MPV', 'Lepas Kunci', 350000, 'Siap', 'Manual'),
  ('ARM-11', 'Innova Reborn AT', '', 'Hitam', 'MPV', 'Lepas Kunci', 600000, 'Siap', 'Matic'),
  ('ARM-12', 'Innova Reborn AT', '', 'Hitam', 'MPV', 'Lepas Kunci', 600000, 'Siap', 'Matic'),
  ('ARM-13', 'Innova Reborn AT', '', 'Putih', 'MPV', 'Lepas Kunci', 600000, 'Siap', 'Matic'),
  ('ARM-14', 'Hiace Premio', '', 'Putih', 'Minibus', 'Dengan Supir', 1500000, 'Siap', ''),
  ('ARM-15', 'Hiace Commuter', '', 'Silver', 'Minibus', 'Dengan Supir', 1200000, 'Siap', '')
ON CONFLICT (id) DO NOTHING;
