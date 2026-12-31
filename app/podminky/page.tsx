import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Podmínky používání: Market Mohelnice',
}

const KONTAKT_EMAIL = 'michal.straka.87@gmail.com'
const KONTAKT_TELEFON = '732 347 681'
const KONTAKT_TELEFON_HREF = 'tel:+420732347681'

export default function PodminkyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Podmínky používání</h1>
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 space-y-4 text-sm text-gray-600 leading-relaxed">
        <p>
          Market Mohelnice je komunitní bazar pro Mohelnici a okolí. Používáním služby
          souhlasíš s těmito podmínkami.
        </p>

        <h2 className="text-lg font-semibold text-gray-900 pt-2">Provozovatel</h2>
        <p>
          Provozovatel a správce: Ing. Michal Straka, Západní 1434/16, 789 85 Mohelnice.<br />
          Provozovatel je fyzická osoba, nepodnikatel. Nejde o web města Mohelnice.<br />
          Kontakt:{' '}
          <a href={`mailto:${KONTAKT_EMAIL}`} className="text-primary underline">{KONTAKT_EMAIL}</a><br />
          Telefon:{' '}
          <a href={KONTAKT_TELEFON_HREF} className="text-primary underline">{KONTAKT_TELEFON}</a>
        </p>

        <h2 className="text-lg font-semibold text-gray-900 pt-2">Účet a obsah</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Registrace je určená fyzickým osobám z Mohelnice a okolí.</li>
          <li>Za obsah inzerátů, fotek a příspěvků odpovídá uživatel, který je vložil.</li>
          <li>Inzerát je veřejně viditelný 30 dní. Vlastník ho může v profilu obnovit.</li>
          <li>Telefonní číslo se zájemci ukáže až po přihlášení.</li>
          <li>Zprávy mezi uživateli se ukládají, aby služba mohla zprostředkovat kontakt k inzerátu.</li>
        </ul>

        <h2 className="text-lg font-semibold text-gray-900 pt-2">Pravidla komunity</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Popisuj věci pravdivě a jednej slušně.</li>
          <li>Nesmíš nabízet nelegální zboží, spamovat ani vydávat se za někoho jiného.</li>
          <li>Služba není určena k podnikatelskému prodeji nového zboží.</li>
          <li>Obsah můžeš nahlásit tlačítkem Nahlásit. Správce může obsah skrýt nebo smazat.</li>
          <li>Zakázané je nabízet léky na předpis, zbraně a střelivo, drogy, alkohol a tabák, padělky, kradené věci a cokoli dalšího, co je v rozporu se zákonem.</li>
          <li>Zvířata můžeš nabízet nebo darovat jen ze soukromého chovu. Uveď pravdivě věk, očkování a zdravotní stav, u psů i čipování. Zakázané jsou množírny, hromadný prodej a chráněné druhy bez dokladů.</li>
          <li>Místní tvůrci a domácí výrobci mohou nabízet vlastní výrobky v malém množství.</li>
          <li>Nesdílej odkazy na platební brány ani kurýrní služby a nežádej údaje z karty.</li>
        </ul>

        <h2 className="text-lg font-semibold text-gray-900 pt-2">Hodnocení a blokace</h2>
        <p>
          Přihlášený uživatel může ohodnotit jiného uživatele jednou. Pokud má účet
          alespoň 3 hodnocení a průměr 2 hvězdy nebo méně, bude automaticky zablokován.
          Správce může blokaci změnit. Proti blokaci se můžeš odvolat e-mailem na{' '}
          <a href={`mailto:${KONTAKT_EMAIL}`} className="text-primary underline">{KONTAKT_EMAIL}</a>
          . Hodnocení prověříme a účet případně odblokujeme.
        </p>

        <h2 className="text-lg font-semibold text-gray-900 pt-2">Odpovědnost</h2>
        <p>
          Market Mohelnice není stranou obchodu mezi uživateli. Setkávej se osobně
          na veřejném místě a neposílej peníze předem. Služba je poskytována bezplatně
          a bez záruky nepřetržité dostupnosti.
        </p>

        <p>
          Osobní údaje popisují <Link href="/ochrana-udaju" className="underline">Zásady ochrany osobních údajů</Link>.
        </p>

        <p>
          Provozovatel může tyto podmínky upravit. O podstatných změnách dá vědět na webu. Podmínky platí od 1. 1. 2027.
        </p>
      </div>
    </div>
  )
}
