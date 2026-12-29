import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Podmínky používání — Market Mohelnice',
}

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
          Provozovatel: <strong>[DOPLNIT jméno / název provozovatele]</strong><br />
          Kontakt: <strong>[DOPLNIT e-mail provozovatele]</strong>
        </p>

        <h2 className="text-lg font-semibold text-gray-900 pt-2">Účet a obsah</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Registrace je určená fyzickým osobám z Mohelnice a okolí.</li>
          <li>Za obsah inzerátů, fotek a příspěvků odpovídá uživatel, který je vložil.</li>
          <li>Inzerát je veřejně viditelný 30 dní. Vlastník ho může v profilu obnovit.</li>
          <li>Telefonní číslo se zájemci ukáže až po přihlášení.</li>
        </ul>

        <h2 className="text-lg font-semibold text-gray-900 pt-2">Pravidla komunity</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Popisuj věci pravdivě a jednej slušně.</li>
          <li>Nesmíš nabízet nelegální zboží, spamovat ani vydávat se za někoho jiného.</li>
          <li>Služba není určena k podnikatelskému prodeji nového zboží.</li>
          <li>Obsah můžeš nahlásit tlačítkem Nahlásit. Správce může obsah skrýt nebo smazat.</li>
        </ul>

        <h2 className="text-lg font-semibold text-gray-900 pt-2">Hodnocení a blokace</h2>
        <p>
          Přihlášený uživatel může ohodnotit jiného uživatele jednou. Pokud má účet
          alespoň 3 hodnocení a průměr 2 hvězdy nebo méně, bude automaticky zablokován.
          Správce může blokaci změnit.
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
      </div>
    </div>
  )
}
