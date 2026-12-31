# Market Mohelnice — nastavení

## 1. Supabase projekt

1. Vytvoř projekt na [supabase.com](https://supabase.com)
2. Region: EU
3. Ulož databázové heslo mimo git. Do repozitáře hesla nepatří.

## 2. SQL

**Nová databáze**

1. SQL Editor → vlož `supabase/schema.sql` → Run
2. Potom spusť `supabase/messaging.sql`
3. Potom spusť `supabase/messaging-phone-flag.sql`
4. Potom spusť `supabase/message-notifications.sql`

**Existující produkční databáze** (v tomto pořadí)

1. `supabase/security-hardening.sql`
2. `supabase/launch-features.sql`
3. `supabase/preferred-location.sql`
4. `supabase/image-webp-storage.sql`
5. `supabase/messaging.sql`
6. `supabase/messaging-phone-flag.sql`
7. `supabase/message-notifications.sql`

Po těchto skriptech nastav prvního admina v SQL editoru (auth.uid() je tam prázdné, proto to musí běžet jako vlastník databáze):

```sql
UPDATE public.users
SET is_admin = TRUE
WHERE id = '<admin-user-uuid>';
```

## 3. Environment variables

V `.env.local` i ve Vercelu:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
NEXT_PUBLIC_SITE_URL=https://www.marketmohelnice.cz
SUPABASE_SERVICE_ROLE_KEY=...
RESEND_API_KEY=...
NOTIFY_FROM=Market Mohelnice <zpravy@marketmohelnice.cz>
```

Anon klíč je veřejný klientský klíč. Service role klíč do frontendu nedávej.
`SUPABASE_SERVICE_ROLE_KEY` a `RESEND_API_KEY` jsou jen serverové. Když chybí, zprávy dál fungují a e-mail se neodešle.
`NOTIFY_FROM` je volitelné. Výchozí odesílatel je `Market Mohelnice <zpravy@marketmohelnice.cz>`.
V Resend musí být ověřená doména `marketmohelnice.cz`.

## 4. Auth URL

V Supabase → Authentication → URL Configuration:

- Site URL: `https://www.marketmohelnice.cz`
- Redirect URLs: `https://www.marketmohelnice.cz/auth/callback` a `http://localhost:3000/auth/callback`

Uprav e-mailové šablony (potvrzení registrace, reset hesla) na češtinu, pokud ještě nejsou.

## 5. Storage

Buckety `listings-photos` a `avatars` mají být public. Politiky jsou v SQL skriptech výše. Po `supabase/image-webp-storage.sql` buckety přijímají JPEG, PNG, WEBP a GIF.

## 6. Spuštění

```bash
npm install
npm run dev
```

## 7. Před veřejným spuštěním

- Otoč všechna hesla, která kdy byla v gitu
- Pokud byl `password.txt` v historii veřejného repozitáře, historii přepiš nebo repo udělej privátní
- Ověř Vercel env vars a custom domain
