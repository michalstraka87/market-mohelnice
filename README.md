# Market Mohelnice

Komunitní marketplace pro Mohelnici a okolí. Lidé nabízejí, darují a shánějí věci bez poplatků a bez prostředníků.

Produkce: [https://www.marketmohelnice.cz](https://www.marketmohelnice.cz)

## Co aplikace umí

- Hlavní stránka s kategoriemi a hledáním v názvu i popisu
- Detail inzerátu: fotky, cena, mapa, zpráva a volitelný telefon po přihlášení, hodnocení, nahlášení
- Zprávy: `/zpravy` a vlákno ke každému inzerátu
- Přidání inzerátu ve 3 krocích, platnost 30 dní, obnova z profilu
- Registrace, přihlášení, reset hesla, profil
- Diskuze s odpověďmi
- Admin: inzeráty, uživatelé, diskuze, hlášení, blokace
- Právní stránky: `/podminky`, `/ochrana-udaju`

## Stack

- Next.js 16, TypeScript, Tailwind CSS 4, Leaflet
- Supabase (Auth, Postgres, Storage)
- Vercel

## Databáze

Nová instalace: spusť `supabase/schema.sql`.

Existující produkční databáze, v tomto pořadí:

1. `supabase/security-hardening.sql`
2. `supabase/launch-features.sql`
3. `supabase/preferred-location.sql`
4. `supabase/image-webp-storage.sql`
5. `supabase/messaging.sql`
6. `supabase/messaging-phone-flag.sql`

Bez těchto skriptů může aplikace běžet v omezeném režimu (například bez hlášení nebo blokace).

## Lokální spuštění

1. Zkopíruj `.env.local` s `NEXT_PUBLIC_SUPABASE_URL` a `NEXT_PUBLIC_SUPABASE_ANON_KEY`
2. Volitelně nastav `NEXT_PUBLIC_SITE_URL`
3. `npm install`
4. `npm run dev`

Podrobnosti jsou v `SETUP.md`.

## Právní údaje

Provozovatel a správce údajů je Ing. Michal Straka, Západní 1434/16, 789 85 Mohelnice. Kontakt: michal.straka.87@gmail.com, telefon 732 347 681. Podmínky a zásady ochrany údajů platí od 1. 1. 2027.
