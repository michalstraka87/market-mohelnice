-- ============================================================
-- Market Mohelnice — launch features for an existing database
-- Run AFTER supabase/security-hardening.sql
-- Idempotent where practical. Safe to re-run.
-- ============================================================

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days');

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
  AND a.created_at < b.created_at;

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
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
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

ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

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

-- Recalculate block flags for existing ratings
UPDATE public.users u
SET
  rating_avg = COALESCE((SELECT AVG(score) FROM public.ratings r WHERE r.rated_id = u.id), 0),
  rating_count = COALESCE((SELECT COUNT(*) FROM public.ratings r WHERE r.rated_id = u.id), 0),
  is_blocked = (
    COALESCE((SELECT COUNT(*) FROM public.ratings r WHERE r.rated_id = u.id), 0) >= 3
    AND COALESCE((SELECT AVG(score) FROM public.ratings r WHERE r.rated_id = u.id), 0) <= 2
  );
