-- ============================================================
-- Market Mohelnice: příznak viditelného telefonu u inzerátu
-- Spusť v Supabase SQL Editoru po supabase/messaging.sql.
-- Idempotentní. Bezpečné spustit opakovaně.
-- Vrací jen true/false, telefonní číslo nevrací.
-- ============================================================

CREATE OR REPLACE FUNCTION public.listing_has_visible_phone(p_listing_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT
        COALESCE(l.show_phone, TRUE)
        AND NULLIF(btrim(p.phone), '') IS NOT NULL
      FROM public.listings l
      LEFT JOIN public.user_phones p ON p.user_id = l.user_id
      WHERE l.id = p_listing_id
    ),
    FALSE
  );
$$;

REVOKE ALL ON FUNCTION public.listing_has_visible_phone(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.listing_has_visible_phone(UUID) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
