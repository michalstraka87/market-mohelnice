-- ============================================================
-- Market Mohelnice: hybridní kontakt (zprávy + volitelný telefon)
-- Spusť v Supabase SQL Editoru na existující produkční databázi
-- po supabase/image-webp-storage.sql.
-- Idempotentní. Bezpečné spustit opakovaně.
-- ============================================================

ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS show_phone BOOLEAN NOT NULL DEFAULT TRUE;

-- ------------------------------------------------------------
-- Tabulky
-- ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.conversations (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id       UUID REFERENCES public.listings(id) ON DELETE SET NULL,
  buyer_id         UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  seller_id        UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_message_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT conversations_buyer_ne_seller CHECK (buyer_id <> seller_id)
);

-- UNIQUE s NULL listing_id: v PostgreSQL jsou NULL hodnoty různé,
-- proto smazaný inzerát nechá existující vlákna, ale nové vlákno
-- bez inzerátu trigger stejně odmítne.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'conversations_listing_buyer_unique'
  ) THEN
    ALTER TABLE public.conversations
      ADD CONSTRAINT conversations_listing_buyer_unique UNIQUE (listing_id, buyer_id);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.messages (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id  UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id        UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  body             TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at          TIMESTAMPTZ,
  CONSTRAINT messages_body_len CHECK (char_length(body) BETWEEN 1 AND 2000)
);

CREATE INDEX IF NOT EXISTS conversations_buyer_last_idx
  ON public.conversations (buyer_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS conversations_seller_last_idx
  ON public.conversations (seller_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS conversations_listing_id_idx
  ON public.conversations (listing_id);
CREATE INDEX IF NOT EXISTS conversations_last_message_at_idx
  ON public.conversations (last_message_at DESC);

CREATE INDEX IF NOT EXISTS messages_conversation_created_idx
  ON public.messages (conversation_id, created_at);
CREATE INDEX IF NOT EXISTS messages_sender_created_idx
  ON public.messages (sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS messages_unread_idx
  ON public.messages (conversation_id, sender_id)
  WHERE read_at IS NULL;

-- ------------------------------------------------------------
-- Pomocné funkce
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_blocked_user(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_blocked FROM public.users WHERE id = p_user_id),
    FALSE
  );
$$;

REVOKE ALL ON FUNCTION public.is_blocked_user(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_blocked_user(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.is_conversation_participant(p_conversation_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversations c
    WHERE c.id = p_conversation_id
      AND (c.buyer_id = auth.uid() OR c.seller_id = auth.uid())
  );
$$;

REVOKE ALL ON FUNCTION public.is_conversation_participant(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_conversation_participant(UUID) TO authenticated;

-- ------------------------------------------------------------
-- Trigger: konverzaci smí založit jen kupující u aktivního inzerátu
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.enforce_conversation_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  listing_owner UUID;
  listing_active BOOLEAN;
  listing_sold BOOLEAN;
  listing_expires TIMESTAMPTZ;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;

  IF NEW.listing_id IS NULL THEN
    RAISE EXCEPTION 'LISTING_REQUIRED';
  END IF;

  SELECT l.user_id, l.is_active, l.is_sold, l.expires_at
    INTO listing_owner, listing_active, listing_sold, listing_expires
  FROM public.listings l
  WHERE l.id = NEW.listing_id;

  IF listing_owner IS NULL THEN
    RAISE EXCEPTION 'LISTING_NOT_FOUND';
  END IF;

  IF listing_active IS NOT TRUE
     OR listing_sold IS TRUE
     OR listing_expires IS NULL
     OR listing_expires <= NOW() THEN
    RAISE EXCEPTION 'LISTING_NOT_ACTIVE';
  END IF;

  IF listing_owner = auth.uid() THEN
    RAISE EXCEPTION 'CANNOT_MESSAGE_OWN_LISTING';
  END IF;

  IF public.is_blocked_user(auth.uid()) THEN
    RAISE EXCEPTION 'USER_BLOCKED';
  END IF;

  IF public.is_blocked_user(listing_owner) THEN
    RAISE EXCEPTION 'SELLER_BLOCKED';
  END IF;

  NEW.buyer_id := auth.uid();
  NEW.seller_id := listing_owner;
  NEW.created_at := COALESCE(NEW.created_at, NOW());
  NEW.last_message_at := COALESCE(NEW.last_message_at, NOW());
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_conversation_insert ON public.conversations;
CREATE TRIGGER enforce_conversation_insert
BEFORE INSERT ON public.conversations
FOR EACH ROW EXECUTE FUNCTION public.enforce_conversation_insert();

CREATE OR REPLACE FUNCTION public.protect_conversation_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  NEW.id := OLD.id;
  NEW.listing_id := OLD.listing_id;
  NEW.buyer_id := OLD.buyer_id;
  NEW.seller_id := OLD.seller_id;
  NEW.created_at := OLD.created_at;
  NEW.last_message_at := OLD.last_message_at;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_conversation_columns ON public.conversations;
CREATE TRIGGER protect_conversation_columns
BEFORE UPDATE ON public.conversations
FOR EACH ROW EXECUTE FUNCTION public.protect_conversation_columns();

-- ------------------------------------------------------------
-- Trigger: zpráva jen od účastníka, zákaz spam a blokace
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.enforce_message_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  conv public.conversations%ROWTYPE;
  recent_count INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;

  SELECT * INTO conv FROM public.conversations WHERE id = NEW.conversation_id;
  IF conv.id IS NULL THEN
    RAISE EXCEPTION 'CONVERSATION_NOT_FOUND';
  END IF;

  IF auth.uid() <> conv.buyer_id AND auth.uid() <> conv.seller_id THEN
    RAISE EXCEPTION 'NOT_PARTICIPANT';
  END IF;

  IF public.is_blocked_user(auth.uid()) THEN
    RAISE EXCEPTION 'USER_BLOCKED';
  END IF;

  NEW.sender_id := auth.uid();
  NEW.body := btrim(NEW.body);
  NEW.created_at := COALESCE(NEW.created_at, NOW());
  NEW.read_at := NULL;

  IF NEW.body IS NULL OR char_length(NEW.body) < 1 OR char_length(NEW.body) > 2000 THEN
    RAISE EXCEPTION 'INVALID_BODY';
  END IF;

  SELECT COUNT(*) INTO recent_count
  FROM public.messages
  WHERE sender_id = auth.uid()
    AND created_at > NOW() - INTERVAL '10 minutes';

  IF recent_count >= 30 THEN
    RAISE EXCEPTION 'RATE_LIMIT';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_message_insert ON public.messages;
CREATE TRIGGER enforce_message_insert
BEFORE INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.enforce_message_insert();

CREATE OR REPLACE FUNCTION public.bump_conversation_last_message()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.conversations
  SET last_message_at = NEW.created_at
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS bump_conversation_last_message ON public.messages;
CREATE TRIGGER bump_conversation_last_message
AFTER INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.bump_conversation_last_message();

CREATE OR REPLACE FUNCTION public.protect_message_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  -- Klient nesmí měnit obsah. read_at nastavuje jen mark_conversation_read.
  NEW.id := OLD.id;
  NEW.conversation_id := OLD.conversation_id;
  NEW.sender_id := OLD.sender_id;
  NEW.body := OLD.body;
  NEW.created_at := OLD.created_at;
  NEW.read_at := OLD.read_at;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_message_columns ON public.messages;
CREATE TRIGGER protect_message_columns
BEFORE UPDATE ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.protect_message_columns();

-- ------------------------------------------------------------
-- Označení přečtení: jen příjemce
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.mark_conversation_read(p_conversation_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;

  IF NOT public.is_conversation_participant(p_conversation_id) THEN
    RAISE EXCEPTION 'NOT_PARTICIPANT';
  END IF;

  UPDATE public.messages
  SET read_at = NOW()
  WHERE conversation_id = p_conversation_id
    AND sender_id <> auth.uid()
    AND read_at IS NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_conversation_read(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_conversation_read(UUID) TO authenticated;

-- ------------------------------------------------------------
-- RLS
-- ------------------------------------------------------------

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.conversations FROM anon, authenticated;
REVOKE ALL ON public.messages FROM anon, authenticated;
GRANT SELECT, INSERT ON public.conversations TO authenticated;
GRANT SELECT, INSERT ON public.messages TO authenticated;
GRANT ALL ON public.conversations TO service_role;
GRANT ALL ON public.messages TO service_role;

DROP POLICY IF EXISTS "Účastník čte konverzace" ON public.conversations;
DROP POLICY IF EXISTS "Kupující založí konverzaci" ON public.conversations;
DROP POLICY IF EXISTS "Účastník čte zprávy" ON public.messages;
DROP POLICY IF EXISTS "Účastník pošle zprávu" ON public.messages;

CREATE POLICY "Účastník čte konverzace"
  ON public.conversations FOR SELECT
  USING (auth.uid() = buyer_id OR auth.uid() = seller_id);

CREATE POLICY "Kupující založí konverzaci"
  ON public.conversations FOR INSERT
  WITH CHECK (
    auth.uid() = buyer_id
    AND buyer_id <> seller_id
    AND listing_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.listings l
      WHERE l.id = listing_id
        AND l.user_id = seller_id
        AND l.user_id <> auth.uid()
        AND l.is_active = TRUE
        AND l.is_sold = FALSE
        AND l.expires_at > NOW()
    )
    AND NOT public.is_blocked_user(auth.uid())
  );

CREATE POLICY "Účastník čte zprávy"
  ON public.messages FOR SELECT
  USING (public.is_conversation_participant(conversation_id));

CREATE POLICY "Účastník pošle zprávu"
  ON public.messages FOR INSERT
  WITH CHECK (
    sender_id = auth.uid()
    AND public.is_conversation_participant(conversation_id)
    AND NOT public.is_blocked_user(auth.uid())
  );

NOTIFY pgrst, 'reload schema';
