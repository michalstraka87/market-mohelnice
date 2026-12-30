-- ============================================================
-- Market Mohelnice — security hardening for an existing database
-- Run in the Supabase SQL Editor after deploying the matching app changes.
-- Then run supabase/launch-features.sql.
-- Idempotent where practical. Does not print or require any secrets.
-- ============================================================

-- Admin flag used by the app
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;

-- Discussion tables used by /diskuze (create only if missing)
CREATE TABLE IF NOT EXISTS public.posts (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  text        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.replies (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id     UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  text        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

CREATE OR REPLACE FUNCTION public.protect_user_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- SECURITY INVOKER so SQL editor / owner updates are trusted, while
  -- anon/authenticated API calls cannot escalate privileges.
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NOT public.is_admin() THEN
      NEW.is_admin := FALSE;
      NEW.is_verified := FALSE;
      NEW.rating_avg := 0;
      NEW.rating_count := 0;
    END IF;
    RETURN NEW;
  END IF;

  IF NOT public.is_admin() THEN
    NEW.id := OLD.id;
    NEW.is_admin := OLD.is_admin;
    NEW.is_verified := OLD.is_verified;
    NEW.rating_avg := OLD.rating_avg;
    NEW.rating_count := OLD.rating_count;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_user_privileged_columns ON public.users;
CREATE TRIGGER protect_user_privileged_columns
BEFORE INSERT OR UPDATE ON public.users
FOR EACH ROW EXECUTE FUNCTION public.protect_user_privileged_columns();

ALTER TABLE public.users    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ratings  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.replies  ENABLE ROW LEVEL SECURITY;

-- Users policies
DROP POLICY IF EXISTS "Veřejné čtení profilů" ON public.users;
DROP POLICY IF EXISTS "Úprava vlastního profilu" ON public.users;
DROP POLICY IF EXISTS "Uživatel může vytvořit vlastní profil" ON public.users;
DROP POLICY IF EXISTS "Admin může upravit libovolný profil" ON public.users;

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

-- Phone lockdown is completed in launch-features.sql by moving numbers
-- to public.user_phones. A column-level REVOKE is a no-op while anon
-- still holds table-level SELECT on public.users.

-- Listings policies
DROP POLICY IF EXISTS "Veřejné čtení inzerátů" ON public.listings;
DROP POLICY IF EXISTS "Čtení inzerátů" ON public.listings;
DROP POLICY IF EXISTS "Přihlášený uživatel může vytvořit inzerát" ON public.listings;
DROP POLICY IF EXISTS "Vlastník může upravit inzerát" ON public.listings;
DROP POLICY IF EXISTS "Vlastník může smazat inzerát" ON public.listings;
DROP POLICY IF EXISTS "Admin může upravit inzerát" ON public.listings;
DROP POLICY IF EXISTS "Admin může smazat inzerát" ON public.listings;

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

-- Posts / replies policies
DROP POLICY IF EXISTS "Veřejné čtení příspěvků" ON public.posts;
DROP POLICY IF EXISTS "Přihlášený může vytvořit příspěvek" ON public.posts;
DROP POLICY IF EXISTS "Vlastník může upravit příspěvek" ON public.posts;
DROP POLICY IF EXISTS "Vlastník může smazat příspěvek" ON public.posts;
DROP POLICY IF EXISTS "Admin může smazat příspěvek" ON public.posts;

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

DROP POLICY IF EXISTS "Veřejné čtení odpovědí" ON public.replies;
DROP POLICY IF EXISTS "Přihlášený může odpovědět" ON public.replies;
DROP POLICY IF EXISTS "Vlastník může smazat odpověď" ON public.replies;
DROP POLICY IF EXISTS "Admin může smazat odpověď" ON public.replies;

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

-- Storage buckets + path-scoped policies
INSERT INTO storage.buckets (id, name, public)
VALUES ('listings-photos', 'listings-photos', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', TRUE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Veřejné čtení fotek" ON storage.objects;
DROP POLICY IF EXISTS "Přihlášený může nahrát fotky" ON storage.objects;
DROP POLICY IF EXISTS "Přihlášený může nahrát fotky inzerátu" ON storage.objects;
DROP POLICY IF EXISTS "Přihlášený může nahrát avatar" ON storage.objects;
DROP POLICY IF EXISTS "Vlastník může aktualizovat avatar" ON storage.objects;
DROP POLICY IF EXISTS "Vlastník může smazat fotky" ON storage.objects;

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

-- After rotating leaked credentials, grant the first admin from the SQL editor:
-- UPDATE public.users SET is_admin = TRUE WHERE id = '<admin-user-uuid>';
-- Then run supabase/launch-features.sql.
