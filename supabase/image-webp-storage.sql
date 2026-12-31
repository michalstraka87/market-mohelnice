-- ============================================================
-- Market Mohelnice: povolit WebP ve storage bucketech
-- Spusť v Supabase SQL Editoru na existující produkční databázi
-- po supabase/preferred-location.sql.
-- Idempotentní. Bezpečné spustit opakovaně.
--
-- SQL v schema.sql a security-hardening.sql buckety zakládá
-- bez allowed_mime_types. Živé nastavení bucketů nejde ověřit
-- veřejným anon klíčem. Tento skript výslovně povolí JPEG, PNG,
-- WEBP a GIF, aby nahrávání zkomprimovaných fotek ve WebP
-- nepadalo, pokud má bucket omezený seznam MIME typů.
-- Existující JPEG a PNG soubory zůstanou čitelné.
-- ============================================================

UPDATE storage.buckets
SET allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']::text[]
WHERE id IN ('listings-photos', 'avatars');
