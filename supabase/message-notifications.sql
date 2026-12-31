-- ============================================================
-- Market Mohelnice: e-mailová upozornění na nové zprávy
-- Spusť v Supabase SQL Editoru na existující produkční databázi
-- po supabase/messaging.sql a supabase/messaging-phone-flag.sql.
-- Idempotentní. Bezpečné spustit opakovaně.
-- Tento soubor nespouštěj z aplikace, jen ručně v SQL editoru.
-- ============================================================

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS email_notifications BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS public.message_notifications (
  conversation_id  UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  recipient_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  last_sent_at     TIMESTAMPTZ,
  PRIMARY KEY (conversation_id, recipient_id)
);

CREATE INDEX IF NOT EXISTS message_notifications_recipient_idx
  ON public.message_notifications (recipient_id, last_sent_at DESC);

ALTER TABLE public.message_notifications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.message_notifications FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.message_notifications TO service_role;

-- Atomické nárokování odeslání: jeden e-mail na konverzaci a příjemce,
-- dokud příjemce vlákno neotevře, a nejvýše jednou za 15 minut.
CREATE OR REPLACE FUNCTION public.claim_message_notification(
  p_conversation_id UUID,
  p_recipient_id UUID
)
RETURNS TABLE (
  claimed BOOLEAN,
  claimed_at TIMESTAMPTZ,
  previous_sent_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_last_sent TIMESTAMPTZ;
  v_last_read TIMESTAMPTZ;
  v_now TIMESTAMPTZ := NOW();
  v_is_participant BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM public.conversations c
    WHERE c.id = p_conversation_id
      AND (c.buyer_id = p_recipient_id OR c.seller_id = p_recipient_id)
  ) INTO v_is_participant;

  IF v_is_participant IS NOT TRUE THEN
    claimed := FALSE;
    claimed_at := NULL;
    previous_sent_at := NULL;
    RETURN NEXT;
    RETURN;
  END IF;

  INSERT INTO public.message_notifications (conversation_id, recipient_id, last_sent_at)
  VALUES (p_conversation_id, p_recipient_id, NULL)
  ON CONFLICT (conversation_id, recipient_id) DO NOTHING;

  SELECT n.last_sent_at
    INTO v_last_sent
  FROM public.message_notifications n
  WHERE n.conversation_id = p_conversation_id
    AND n.recipient_id = p_recipient_id
  FOR UPDATE;

  SELECT MAX(m.read_at)
    INTO v_last_read
  FROM public.messages m
  WHERE m.conversation_id = p_conversation_id
    AND m.sender_id <> p_recipient_id
    AND m.read_at IS NOT NULL;

  IF v_last_sent IS NOT NULL THEN
    IF v_last_sent > v_now - INTERVAL '15 minutes' THEN
      claimed := FALSE;
      claimed_at := NULL;
      previous_sent_at := v_last_sent;
      RETURN NEXT;
      RETURN;
    END IF;

    IF v_last_read IS NULL OR v_last_sent >= v_last_read THEN
      claimed := FALSE;
      claimed_at := NULL;
      previous_sent_at := v_last_sent;
      RETURN NEXT;
      RETURN;
    END IF;
  END IF;

  UPDATE public.message_notifications
  SET last_sent_at = v_now
  WHERE conversation_id = p_conversation_id
    AND recipient_id = p_recipient_id;

  claimed := TRUE;
  claimed_at := v_now;
  previous_sent_at := v_last_sent;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_message_notification(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_message_notification(UUID, UUID) TO service_role;

-- Vrátí nárok, pokud se e-mail nepodařilo odeslat.
CREATE OR REPLACE FUNCTION public.release_message_notification(
  p_conversation_id UUID,
  p_recipient_id UUID,
  p_claimed_at TIMESTAMPTZ,
  p_previous_sent_at TIMESTAMPTZ
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.message_notifications
  SET last_sent_at = p_previous_sent_at
  WHERE conversation_id = p_conversation_id
    AND recipient_id = p_recipient_id
    AND last_sent_at = p_claimed_at;
END;
$$;

REVOKE ALL ON FUNCTION public.release_message_notification(UUID, UUID, TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_message_notification(UUID, UUID, TIMESTAMPTZ, TIMESTAMPTZ) TO service_role;

NOTIFY pgrst, 'reload schema';
