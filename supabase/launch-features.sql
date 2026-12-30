-- ============================================================
-- Market Mohelnice — launch features for an existing database
-- Run AFTER supabase/security-hardening.sql
-- Idempotent where practical. Safe to re-run.
-- ============================================================

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

UPDATE public.listings
SET expires_at = COALESCE(created_at, NOW()) + INTERVAL '30 days'
WHERE expires_at IS NULL;

ALTER TABLE public.listings
  ALTER COLUMN expires_at SET DEFAULT (NOW() + INTERVAL '30 days');

ALTER TABLE public.listings
  ALTER COLUMN expires_at SET NOT NULL;

CREATE INDEX IF NOT EXISTS listings_expires_at_idx ON public.listings (expires_at);

-- One rating per rater/ratee pair
DO $$
DECLARE
  cname text;
BEGIN
  FOR cname IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'ratings'
      AND con.contype = 'u'
  LOOP
    EXECUTE format('ALTER TABLE public.ratings DROP CONSTRAINT IF EXISTS %I', cname);
  END LOOP;
END $$;

DELETE FROM public.ratings a
USING public.ratings b
WHERE a.rater_id = b.rater_id
  AND a.rated_id = b.rated_id
  AND (
    a.created_at < b.created_at
    OR (a.created_at = b.created_at AND a.id::text < b.id::text)
  );

ALTER TABLE public.ratings
  DROP CONSTRAINT IF EXISTS ratings_rater_rated_unique;
ALTER TABLE public.ratings
  ADD CONSTRAINT ratings_rater_rated_unique UNIQUE (rater_id, rated_id);

CREATE TABLE IF NOT EXISTS public.reports (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reporter_id  UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  target_type  TEXT NOT NULL CHECK (target_type IN ('listing', 'post')),
  target_id    UUID NOT NULL,
  reason       TEXT NOT NULL,
  details      TEXT,
  status       TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS reports_status_idx ON public.reports (status, created_at DESC);

-- Move phone off public.users so anon select('*') cannot read it
CREATE TABLE IF NOT EXISTS public.user_phones (
  user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  phone   TEXT
);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'phone'
  ) THEN
    INSERT INTO public.user_phones (user_id, phone)
    SELECT id, phone FROM public.users
    ON CONFLICT (user_id) DO UPDATE SET phone = COALESCE(public.user_phones.phone, EXCLUDED.phone);

    ALTER TABLE public.users DROP COLUMN phone;
  END IF;
END $$;

REVOKE ALL ON public.user_phones FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.user_phones TO authenticated;
GRANT ALL ON public.user_phones TO service_role;

ALTER TABLE public.user_phones ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION update_user_rating()
RETURNS TRIGGER AS $$
DECLARE
  target UUID;
  avg_score NUMERIC;
  cnt INTEGER;
BEGIN
  target := COALESCE(NEW.rated_id, OLD.rated_id);
  SELECT AVG(score), COUNT(*) INTO avg_score, cnt
  FROM public.ratings WHERE rated_id = target;

  UPDATE public.users
  SET
    rating_avg   = COALESCE(avg_score, 0),
    rating_count = COALESCE(cnt, 0),
    is_blocked   = (COALESCE(cnt, 0) >= 3 AND COALESCE(avg_score, 0) <= 2)
  WHERE id = target;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS after_rating_insert ON public.ratings;
CREATE TRIGGER after_rating_insert
AFTER INSERT OR UPDATE OR DELETE ON public.ratings
FOR EACH ROW EXECUTE FUNCTION update_user_rating();

CREATE OR REPLACE FUNCTION public.protect_user_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- SECURITY INVOKER: API roles are restricted; SQL editor and the
  -- SECURITY DEFINER rating trigger can maintain privileged columns.
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NOT public.is_admin() THEN
      NEW.is_admin := FALSE;
      NEW.is_verified := FALSE;
      NEW.is_blocked := FALSE;
      NEW.rating_avg := 0;
      NEW.rating_count := 0;
    END IF;
    RETURN NEW;
  END IF;

  IF NOT public.is_admin() THEN
    NEW.id := OLD.id;
    NEW.is_admin := OLD.is_admin;
    NEW.is_verified := OLD.is_verified;
    NEW.is_blocked := OLD.is_blocked;
    NEW.rating_avg := OLD.rating_avg;
    NEW.rating_count := OLD.rating_count;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, full_name, city, is_admin, is_verified)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'Nový uživatel'),
    COALESCE(NEW.raw_user_meta_data->>'city', 'Mohelnice'),
    FALSE,
    FALSE
  );
  INSERT INTO public.user_phones (user_id, phone)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'phone')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Veřejné čtení hodnocení" ON public.ratings;
CREATE POLICY "Veřejné čtení hodnocení"
  ON public.ratings FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Přihlášený uživatel může hodnotit" ON public.ratings;
DROP POLICY IF EXISTS "Autor může upravit své hodnocení" ON public.ratings;
CREATE POLICY "Přihlášený uživatel může hodnotit"
  ON public.ratings FOR INSERT
  WITH CHECK (auth.uid() = rater_id AND auth.uid() != rated_id);

CREATE POLICY "Autor může upravit své hodnocení"
  ON public.ratings FOR UPDATE
  USING (auth.uid() = rater_id)
  WITH CHECK (auth.uid() = rater_id AND auth.uid() != rated_id);

DROP POLICY IF EXISTS "Přihlášený může nahlásit obsah" ON public.reports;
DROP POLICY IF EXISTS "Admin čte nahlášení" ON public.reports;
DROP POLICY IF EXISTS "Admin upraví nahlášení" ON public.reports;
DROP POLICY IF EXISTS "Vlastní nahlášení" ON public.reports;

CREATE POLICY "Přihlášený může nahlásit obsah"
  ON public.reports FOR INSERT
  WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "Vlastní nahlášení"
  ON public.reports FOR SELECT
  USING (auth.uid() = reporter_id OR public.is_admin());

CREATE POLICY "Admin upraví nahlášení"
  ON public.reports FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Přihlášený čte telefony" ON public.user_phones;
DROP POLICY IF EXISTS "Vlastník zapisuje telefon" ON public.user_phones;
DROP POLICY IF EXISTS "Vlastník upraví telefon" ON public.user_phones;

CREATE POLICY "Přihlášený čte telefony"
  ON public.user_phones FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "Vlastník zapisuje telefon"
  ON public.user_phones FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Vlastník upraví telefon"
  ON public.user_phones FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Recalculate ratings/blocks. Runs as SQL owner, so the protect trigger allows it.
UPDATE public.users u
SET
  rating_avg = COALESCE((SELECT AVG(score) FROM public.ratings r WHERE r.rated_id = u.id), 0),
  rating_count = COALESCE((SELECT COUNT(*) FROM public.ratings r WHERE r.rated_id = u.id), 0),
  is_blocked = (
    COALESCE((SELECT COUNT(*) FROM public.ratings r WHERE r.rated_id = u.id), 0) >= 3
    AND COALESCE((SELECT AVG(score) FROM public.ratings r WHERE r.rated_id = u.id), 0) <= 2
  );
