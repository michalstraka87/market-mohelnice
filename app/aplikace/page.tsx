import type { Metadata } from 'next'
import Link from 'next/link'
import InstallGuide from '@/components/pwa/InstallGuide'
import { SITE_HOST } from '@/lib/constants'
import { publicPageMetadata } from '@/lib/seo'

export const metadata: Metadata = {
  ...publicPageMetadata({
    path: '/aplikace',
    title: 'Stáhni si Market Mohelnice do mobilu',
    description:
      'Návod, jak si přidat Market Mohelnice na plochu Androidu i iPhonu. Zdarma, bez obchodu s aplikacemi, za pár sekund.',
  }),
}

const FAQ = [
  {
    q: 'Je to bezpečné a zdarma?',
    a: `Ano. Market je zdarma a nestahuješ nic z neznámého obchodu. Ikona na ploše jen otevře stejný web ${SITE_HOST}, který už znáš z prohlížeče.`,
  },
  {
    q: 'Musím aplikaci aktualizovat?',
    a: 'Ne. Když Market otevřeš, načte se aktuální verze sama. V obchodě s aplikacemi nic nehledáš a nic ručně neaktualizuješ.',
  },
  {
    q: 'Jak aplikaci odstraním?',
    a: 'Podrž prst na ikoně Marketu na ploše a zvol Odebrat nebo Odinstalovat. Z telefonu zmizí jen ikona, účet ani inzeráty se tím nesmažou.',
  },
]

export default function AplikacePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:py-12">
      <div className="mb-8 text-center sm:mb-10">
        <p className="mb-3 text-5xl" aria-hidden="true">📱</p>
        <h1 className="text-3xl font-bold text-gray-900 sm:text-4xl">
          Stáhni si Market Mohelnice do mobilu
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-gray-500 sm:text-lg">
          Market si přidáš na plochu jako běžnou aplikaci. Je to zdarma, bez obchodu
          s aplikacemi a zabere to asi 10 sekund. Aktualizuje se sám a v telefonu
          skoro nezabere místo.
        </p>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { icon: '🆓', label: 'Zdarma' },
          { icon: '🏪', label: 'Bez obchodu' },
          { icon: '⏱️', label: 'Asi 10 sekund' },
          { icon: '🔄', label: 'Sám se aktualizuje' },
        ].map(item => (
          <div
            key={item.label}
            className="rounded-xl border border-gray-100 bg-white px-3 py-4 text-center shadow-sm"
          >
            <p className="text-2xl" aria-hidden="true">{item.icon}</p>
            <p className="mt-1 text-xs font-medium text-gray-700 sm:text-sm">{item.label}</p>
          </div>
        ))}
      </div>

      <InstallGuide />

      <section className="mt-10 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-8">
        <h2 className="mb-5 text-xl font-bold text-gray-900">Časté otázky</h2>
        <div className="space-y-5">
          {FAQ.map(item => (
            <div key={item.q}>
              <h3 className="font-semibold text-gray-900">{item.q}</h3>
              <p className="mt-1 text-sm leading-relaxed text-gray-600">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-10 border-t border-gray-100 py-8 text-center">
        <p className="mb-4 text-sm text-gray-500">Až budeš mít ikonu na ploše, můžeš rovnou prohlížet inzeráty.</p>
        <Link
          href="/"
          className="inline-block rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-primary-hover"
        >
          Procházet inzeráty
        </Link>
      </div>
    </div>
  )
}
