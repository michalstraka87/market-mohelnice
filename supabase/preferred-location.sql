-- ============================================================
-- Market Mohelnice — výchozí místo předání
-- Idempotentní. Bezpečné spustit opakovaně.
-- Spusť v Supabase SQL Editoru na existující produkční databázi
-- po supabase/launch-features.sql.
-- ============================================================

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS preferred_transfer_location TEXT DEFAULT 'Mohelnice';

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS preferred_transfer_lat NUMERIC(10, 7);

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS preferred_transfer_lng NUMERIC(10, 7);

-- preferred_transfer_* nejsou privilegované sloupce.
-- Trigger public.protect_user_privileged_columns je proto nemění
-- a uživatel smí upravit jen svůj řádek díky RLS:
--   "Úprava vlastního profilu" USING/WITH CHECK (auth.uid() = id)

NOTIFY pgrst, 'reload schema';
