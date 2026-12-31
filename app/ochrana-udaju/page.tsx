import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Zásady ochrany osobních údajů: Market Mohelnice',
}

const KONTAKT_EMAIL = 'michal.straka.87@gmail.com'
const KONTAKT_TELEFON = '732 347 681'
const KONTAKT_TELEFON_HREF = 'tel:+420732347681'

export default function OchranaUdajuPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Zásady ochrany osobních údajů</h1>
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 space-y-4 text-sm text-gray-600 leading-relaxed">
        <p>
          Tyto zásady popisují, jak Market Mohelnice zpracovává osobní údaje uživatelů
          komunitního bazaru pro Mohelnici a okolí.
        </p>

        <h2 className="text-lg font-semibold text-gray-900 pt-2">Správce údajů</h2>
        <p>
          Provozovatel a správce: Ing. Michal Straka, Západní 1434/16, 789 85 Mohelnice.<br />
          Správce je fyzická osoba, nepodnikatel.<br />
          Kontakt:{' '}
          <a href={`mailto:${KONTAKT_EMAIL}`} className="text-primary underline">{KONTAKT_EMAIL}</a><br />
          Telefon:{' '}
          <a href={KONTAKT_TELEFON_HREF} className="text-primary underline">{KONTAKT_TELEFON}</a>
        </p>

        <h2 className="text-lg font-semibold text-gray-900 pt-2">Jaké údaje zpracováváme</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Registrační údaje: jméno, e-mail, město, volitelně telefon a profilová fotka.</li>
          <li>Obsah, který vložíš: inzeráty, fotky, příspěvky v diskuzi, hodnocení a nahlášení.</li>
          <li>Zprávy mezi uživateli ukládáme, abychom mohli poskytovat službu.</li>
          <li>Technické údaje nutné pro přihlášení a bezpečnost účtu.</li>
        </ul>

        <h2 className="text-lg font-semibold text-gray-900 pt-2">Účel a právní základ</h2>
        <p>
          Údaje používáme k provozování účtu, zveřejnění inzerátů, kontaktu mezi zájemcem
          a prodávajícím, moderaci a ochraně komunity. Právním základem je plnění smlouvy
          (podmínky používání), oprávněný zájem na bezpečném provozu a u registrace také
          tvůj souhlas.
        </p>

        <h2 className="text-lg font-semibold text-gray-900 pt-2">Komu údaje předáváme</h2>
        <p>
          Telefon prodávajícího se zobrazí až přihlášenému zájemci. Provozní zpracovatelé
          jsou poskytovatel hostingu Vercel a databáze/úložiště Supabase. Údaje neprodáváme.
          Data jsou uložena na serverech Supabase v EU. Vercel může zpracovávat technické údaje i mimo EU na základě standardních smluvních doložek.
          E-mailová upozornění na nové zprávy odesílá zpracovatel Resend a v profilu je můžeš vypnout.
        </p>

        <h2 className="text-lg font-semibold text-gray-900 pt-2">Cookies</h2>
        <p>
          Používáme jen nezbytné cookies pro přihlášení a udržení relace. Reklamní ani
          analytické cookies třetích stran nenasazujeme.
        </p>

        <h2 className="text-lg font-semibold text-gray-900 pt-2">Doba uložení a tvoje práva</h2>
        <p>
          Údaje držíme po dobu existence účtu a poté po dobu nutnou k ochraně práv.
          Máš právo na přístup, opravu, výmaz, omezení zpracování, námitku a stížnost
          u Úřadu pro ochranu osobních údajů. Žádosti posílej na{' '}
          <a href={`mailto:${KONTAKT_EMAIL}`} className="text-primary underline">{KONTAKT_EMAIL}</a>
          . Odpovíme nejpozději do 30 dnů. Stížnost můžeš podat u Úřadu pro ochranu osobních údajů (
          <a href="https://uoou.gov.cz" className="text-primary underline" target="_blank" rel="noopener noreferrer">https://uoou.gov.cz</a>
          ).
        </p>

        <p>
          Související dokument: <Link href="/podminky" className="underline">Podmínky používání</Link>
        </p>

        <p>
          Tyto zásady platí od 1. 1. 2027.
        </p>
      </div>
    </div>
  )
}
