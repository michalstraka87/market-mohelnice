-- ============================================================
-- Mohelnice Marketplace — Database Schema
-- Spusť tento soubor v Supabase SQL Editoru
-- Pro existující databázi spusť v tomto pořadí:
--   1) supabase/security-hardening.sql
--   2) supabase/launch-features.sql
--   3) supabase/preferred-location.sql
--   4) supabase/image-webp-storage.sql
--   5) supabase/messaging.sql
--   6) supabase/messaging-phone-flag.sql
--   7) supabase/message-notifications.sql
-- ============================================================

-- Povolit UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE price_type_enum AS ENUM ('free', 'symbolic', 'fixed', 'negotiable');

CREATE TYPE symbolic_price_enum AS ENUM (
  'cokolada',
  'kava',
  'pivo',
  'lahvac',
  'banany',
  'ovoce',
  'buchta',
  'vlastni'
);

-- ============================================================
-- TABULKA: users (rozšíření Supabase auth.users)
-- ============================================================

CREATE TABLE public.users (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name     TEXT NOT NULL,
  city          TEXT NOT NULL DEFAULT 'Mohelnice',
  avatar_url    TEXT,
  bio           TEXT,
  preferred_transfer_location TEXT DEFAULT 'Mohelnice',
  preferred_transfer_lat NUMERIC(10, 7),
  preferred_transfer_lng NUMERIC(10, 7),
  is_verified   BOOLEAN NOT NULL DEFAULT FALSE,
  is_admin      BOOLEAN NOT NULL DEFAULT FALSE,
  is_blocked    BOOLEAN NOT NULL DEFAULT FALSE,
  rating_avg    NUMERIC(3, 2) NOT NULL DEFAULT 0,
  rating_count  INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Phone is stored separately so anonymous select('*') cannot read it
CREATE TABLE public.user_phones (
  user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  phone   TEXT
);

-- ============================================================
-- TABULKA: listings
-- ============================================================

CREATE TABLE public.listings (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title           TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  description     TEXT NOT NULL CHECK (char_length(description) BETWEEN 1 AND 2000),
  category        TEXT NOT NULL,
  price_type      price_type_enum NOT NULL,
  price_amount    NUMERIC(10, 2),
  price_text      TEXT,
  photos          TEXT[] NOT NULL DEFAULT '{}',
  transfer_location TEXT,
  location_lat    NUMERIC(10, 7),
  location_lng    NUMERIC(10, 7),
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  is_sold         BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at      TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  show_phone      BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT listings_photos_max CHECK (cardinality(photos) <= 8)
);

CREATE INDEX listings_category_idx    ON public.listings (category);
CREATE INDEX listings_is_active_idx   ON public.listings (is_active);
CREATE INDEX listings_user_id_idx     ON public.listings (user_id);
CREATE INDEX listings_created_at_idx  ON public.listings (created_at DESC);
CREATE INDEX listings_expires_at_idx  ON public.listings (expires_at);
CREATE INDEX listings_search_idx      ON public.listings USING GIN (to_tsvector('simple', title || ' ' || description));

-- ============================================================
-- TABULKA: ratings
-- ============================================================

CREATE TABLE public.ratings (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  rater_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  rated_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  listing_id  UUID REFERENCES public.listings(id) ON DELETE SET NULL,
  score       SMALLINT NOT NULL CHECK (score BETWEEN 1 AND 5),
  comment     TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (rater_id, rated_id)
);

-- ============================================================
-- TABULKY: posts + replies (komunitní diskuze)
-- ============================================================

CREATE TABLE public.posts (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title       TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  text        TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 2000),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.replies (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id     UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  text        TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 1000),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX posts_created_at_idx ON public.posts (created_at DESC);
CREATE INDEX replies_post_id_idx  ON public.replies (post_id);

-- ============================================================
-- TABULKA: reports (nahlášení inzerátů a příspěvků)
-- ============================================================

CREATE TABLE public.reports (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reporter_id  UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  target_type  TEXT NOT NULL CHECK (target_type IN ('listing', 'post')),
  target_id    UUID NOT NULL,
  reason       TEXT NOT NULL,
  details      TEXT,
  status       TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX reports_status_idx ON public.reports (status, created_at DESC);

-- ============================================================
-- FUNKCE: admin helper (SECURITY DEFINER, bez RLS rekurze)
-- ============================================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_admin FROM public.users WHERE id = auth.uid()),
    FALSE
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, anon;

-- ============================================================
-- FUNKCE: automatická aktualizace rating_avg a rating_count
-- ============================================================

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

CREATE TRIGGER after_rating_insert
AFTER INSERT OR UPDATE OR DELETE ON public.ratings
FOR EACH ROW EXECUTE FUNCTION update_user_rating();

-- ============================================================
-- FUNKCE: automatické vytvoření profilu po registraci
-- ============================================================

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

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================
-- FUNKCE: uživatel nesmí sám měnit privilegované sloupce
-- ============================================================

CREATE OR REPLACE FUNCTION public.protect_user_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- SECURITY INVOKER: current_user is authenticated/anon for API calls,
  -- and postgres/supabase_admin in the SQL editor. Rating updates run from
  -- a SECURITY DEFINER trigger, so current_user is the function owner.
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

CREATE TRIGGER protect_user_privileged_columns
BEFORE INSERT OR UPDATE ON public.users
FOR EACH ROW EXECUTE FUNCTION public.protect_user_privileged_columns();

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================

ALTER TABLE public.users    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_phones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ratings  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.replies  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports  ENABLE ROW LEVEL SECURITY;

-- Users
CREATE POLICY "Veřejné čtení profilů"
  ON public.users FOR SELECT USING (TRUE);

CREATE POLICY "Uživatel může vytvořit vlastní profil"
  ON public.users FOR INSERT
  WITH CHECK (auth.uid() = id AND is_admin = FALSE AND is_verified = FALSE);

CREATE POLICY "Úprava vlastního profilu"
  ON public.users FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Admin může upravit libovolný profil"
  ON public.users FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

REVOKE ALL ON public.user_phones FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.user_phones TO authenticated;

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

-- Listings: veřejné aktivní, vlastník i neaktivní, admin vše
CREATE POLICY "Čtení inzerátů"
  ON public.listings FOR SELECT
  USING (is_active = TRUE OR auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Přihlášený uživatel může vytvořit inzerát"
  ON public.listings FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Vlastník může upravit inzerát"
  ON public.listings FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admin může upravit inzerát"
  ON public.listings FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Vlastník může smazat inzerát"
  ON public.listings FOR DELETE
  USING (auth.uid() = user_id);

CREATE POLICY "Admin může smazat inzerát"
  ON public.listings FOR DELETE
  USING (public.is_admin());

-- Ratings
CREATE POLICY "Veřejné čtení hodnocení"
  ON public.ratings FOR SELECT USING (TRUE);

CREATE POLICY "Přihlášený uživatel může hodnotit"
  ON public.ratings FOR INSERT
  WITH CHECK (auth.uid() = rater_id AND auth.uid() != rated_id);

CREATE POLICY "Autor může upravit své hodnocení"
  ON public.ratings FOR UPDATE
  USING (auth.uid() = rater_id)
  WITH CHECK (auth.uid() = rater_id AND auth.uid() != rated_id);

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

-- Posts
CREATE POLICY "Veřejné čtení příspěvků"
  ON public.posts FOR SELECT USING (TRUE);

CREATE POLICY "Přihlášený může vytvořit příspěvek"
  ON public.posts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Vlastník může upravit příspěvek"
  ON public.posts FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Vlastník může smazat příspěvek"
  ON public.posts FOR DELETE
  USING (auth.uid() = user_id);

CREATE POLICY "Admin může smazat příspěvek"
  ON public.posts FOR DELETE
  USING (public.is_admin());

-- Replies
CREATE POLICY "Veřejné čtení odpovědí"
  ON public.replies FOR SELECT USING (TRUE);

CREATE POLICY "Přihlášený může odpovědět"
  ON public.replies FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Vlastník může smazat odpověď"
  ON public.replies FOR DELETE
  USING (auth.uid() = user_id);

CREATE POLICY "Admin může smazat odpověď"
  ON public.replies FOR DELETE
  USING (public.is_admin());

-- ============================================================
-- STORAGE: fotky inzerátů + avatary
-- ============================================================

INSERT INTO storage.buckets (id, name, public, allowed_mime_types)
VALUES (
  'listings-photos',
  'listings-photos',
  TRUE,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']::text[]
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  TRUE,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']::text[]
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Veřejné čtení fotek"
  ON storage.objects FOR SELECT
  USING (bucket_id IN ('listings-photos', 'avatars'));

CREATE POLICY "Přihlášený může nahrát fotky inzerátu"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'listings-photos'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Přihlášený může nahrát avatar"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Vlastník může aktualizovat avatar"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Vlastník může smazat fotky"
  ON storage.objects FOR DELETE
  USING (
    bucket_id IN ('listings-photos', 'avatars')
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============================================================
-- Kategorie jsou definovány na frontendu:
-- 'elektronika' | 'obleceni' | 'nabytek' | 'auto-moto' | 'dum-zahrada'
-- 'sport' | 'deti-hracky' | 'knihy' | 'zvirata' | 'sluzby' | 'ostatni'
-- ============================================================
