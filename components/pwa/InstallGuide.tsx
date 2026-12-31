'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { SITE_HOST } from '@/lib/constants'
import { isStandaloneDisplay } from '@/lib/pwa-device'
import {
  promptAppInstall,
  startInstallPromptCapture,
  subscribeInstallPrompt,
  type BeforeInstallPromptEvent,
} from '@/lib/pwa-install'

type DeviceKind = 'android' | 'ios' | 'other'

function isIosDevice() {
  const ua = navigator.userAgent
  const iPhoneOrIpad = /iPad|iPhone|iPod/.test(ua)
  const iPadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  return iPhoneOrIpad || iPadOs
}

function detectDevice(): DeviceKind {
  if (isIosDevice()) return 'ios'
  if (/Android/i.test(navigator.userAgent)) return 'android'
  return 'other'
}

function StepNumber({ n }: { n: number }) {
  return (
    <span
      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-white"
    >
      {n}
    </span>
  )
}

function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 88 140" className="h-28 w-[4.4rem] flex-shrink-0" aria-hidden="true">
      <rect x="4" y="4" width="80" height="132" rx="14" fill="#fff" stroke="#E5E7EB" strokeWidth="3" />
      <rect x="32" y="10" width="24" height="4" rx="2" fill="#E5E7EB" />
      {children}
    </svg>
  )
}

function AndroidMenuIllustration() {
  return (
    <PhoneFrame>
      <rect x="14" y="22" width="60" height="10" rx="3" fill="#F3F4F6" />
      <circle cx="66" cy="27" r="2" fill="var(--primary)" />
      <circle cx="66" cy="33" r="2" fill="var(--primary)" />
      <circle cx="66" cy="39" r="2" fill="var(--primary)" />
      <rect x="18" y="48" width="52" height="54" rx="8" fill="var(--primary-light)" />
      <rect x="26" y="58" width="36" height="6" rx="3" fill="var(--primary)" />
      <rect x="26" y="70" width="28" height="5" rx="2.5" fill="var(--primary)" fillOpacity="0.28" />
      <rect x="26" y="81" width="32" height="5" rx="2.5" fill="var(--primary)" fillOpacity="0.28" />
    </PhoneFrame>
  )
}

function AndroidInstallIllustration() {
  return (
    <PhoneFrame>
      <rect x="16" y="36" width="56" height="68" rx="10" fill="var(--primary-light)" />
      <rect x="30" y="48" width="28" height="28" rx="8" fill="var(--primary)" />
      <text x="44" y="67" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="700">M</text>
      <rect x="26" y="84" width="36" height="10" rx="5" fill="var(--primary)" />
    </PhoneFrame>
  )
}

function HomeScreenIllustration() {
  return (
    <PhoneFrame>
      <rect x="18" y="28" width="22" height="22" rx="6" fill="var(--primary)" />
      <text x="29" y="43" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="700">M</text>
      <rect x="48" y="28" width="22" height="22" rx="6" fill="#F3F4F6" />
      <rect x="18" y="58" width="22" height="22" rx="6" fill="#F3F4F6" />
      <rect x="48" y="58" width="22" height="22" rx="6" fill="#F3F4F6" />
      <rect x="18" y="88" width="22" height="22" rx="6" fill="#F3F4F6" />
      <rect x="48" y="88" width="22" height="22" rx="6" fill="#F3F4F6" />
    </PhoneFrame>
  )
}

function SafariShareIllustration() {
  return (
    <PhoneFrame>
      <rect x="14" y="22" width="60" height="78" rx="6" fill="#F9FAFB" />
      <rect x="14" y="108" width="60" height="18" rx="4" fill="#F3F4F6" />
      <rect x="38" y="111" width="12" height="12" rx="2" fill="none" stroke="var(--primary)" strokeWidth="2" />
      <path d="M44 118 V113" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" />
      <path d="M41.5 115.5 L44 113 L46.5 115.5" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </PhoneFrame>
  )
}

function AddToHomeIllustration() {
  return (
    <PhoneFrame>
      <rect x="16" y="28" width="56" height="84" rx="8" fill="var(--primary-light)" />
      <rect x="24" y="40" width="40" height="8" rx="4" fill="var(--primary)" fillOpacity="0.28" />
      <rect x="24" y="54" width="40" height="8" rx="4" fill="var(--primary)" fillOpacity="0.28" />
      <rect x="24" y="68" width="40" height="14" rx="7" fill="var(--primary)" />
      <text x="44" y="78" textAnchor="middle" fill="#fff" fontSize="7" fontWeight="700">Přidat na plochu</text>
    </PhoneFrame>
  )
}

function Step({
  n,
  title,
  text,
  illustration,
}: {
  n: number
  title: string
  text: string
  illustration: ReactNode
}) {
  return (
    <li className="flex items-start gap-3 sm:gap-4">
      <StepNumber n={n} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-gray-900">{title}</p>
        <p className="mt-1 text-sm leading-relaxed text-gray-600">{text}</p>
      </div>
      <div className="hidden sm:block">{illustration}</div>
    </li>
  )
}

function SectionCard({
  id,
  highlighted,
  badge,
  title,
  subtitle,
  children,
}: {
  id: string
  highlighted: boolean
  badge?: string
  title: string
  subtitle: string
  children: ReactNode
}) {
  return (
    <section
      id={id}
      className={`rounded-2xl border bg-white p-5 shadow-sm sm:p-8 ${
        highlighted ? 'border-primary/30 ring-2 ring-primary/20' : 'border-gray-100'
      }`}
    >
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">{title}</h2>
          <p className="mt-1 text-sm text-gray-500">{subtitle}</p>
        </div>
        {badge && (
          <span
            className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-white"
          >
            {badge}
          </span>
        )}
      </div>
      {children}
    </section>
  )
}

function AndroidSection({ highlighted }: { highlighted: boolean }) {
  return (
    <SectionCard
      id="android"
      highlighted={highlighted}
      badge={highlighted ? 'Tvůj telefon' : undefined}
      title="Android (Chrome)"
      subtitle="Funguje v prohlížeči Chrome. Zabere to pár klepnutí."
    >
      <ol className="space-y-6">
        <Step
          n={1}
          title="Otevři stránku v Chrome"
          text={`Do adresního řádku napiš ${SITE_HOST} a stránku otevři.`}
          illustration={<AndroidMenuIllustration />}
        />
        <Step
          n={2}
          title="Klepni na menu ⋮ vpravo nahoře"
          text="Jsou to tři tečky v horním rohu prohlížeče Chrome."
          illustration={<AndroidMenuIllustration />}
        />
        <Step
          n={3}
          title="Klepni na „Nainstalovat aplikaci“"
          text="Když tam tato položka není, zvol „Přidat na plochu“."
          illustration={<AndroidInstallIllustration />}
        />
        <Step
          n={4}
          title="Potvrď „Nainstalovat“"
          text="Chrome se zeptá ještě jednou. Stačí potvrdit."
          illustration={<AndroidInstallIllustration />}
        />
        <Step
          n={5}
          title="Ikona je na ploše"
          text="Market Mohelnice najdeš mezi ostatními aplikacemi. Otevřeš ji jedním klepnutím."
          illustration={<HomeScreenIllustration />}
        />
      </ol>

      <div className="mt-6 rounded-xl bg-gray-50 p-4 text-sm leading-relaxed text-gray-600">
        <p className="font-semibold text-gray-900">Máš Samsung a prohlížeč Samsung Internet?</p>
        <p className="mt-1">
          Klepni na menu <span className="font-medium text-gray-800">≡</span>
          {' '}→ <span className="font-medium text-gray-800">Přidat stránku na</span>
          {' '}→ <span className="font-medium text-gray-800">Domovská obrazovka</span>.
        </p>
      </div>
    </SectionCard>
  )
}

function IosSection({ highlighted }: { highlighted: boolean }) {
  return (
    <SectionCard
      id="iphone"
      highlighted={highlighted}
      badge={highlighted ? 'Tvůj telefon' : undefined}
      title="iPhone / iPad (Safari)"
      subtitle="Na iPhonu a iPadu musíš použít Safari. Jiné prohlížeče ikonu na plochu často nepřidají správně."
    >
      <ol className="space-y-6">
        <Step
          n={1}
          title="Otevři stránku v Safari"
          text={`Safari je modrá ikona s kompasem. Stránku ${SITE_HOST} otevři právě v něm.`}
          illustration={<SafariShareIllustration />}
        />
        <Step
          n={2}
          title="Klepni na Sdílet"
          text="Dole uprostřed je čtverec se šipkou nahoru. To je tlačítko Sdílet."
          illustration={<SafariShareIllustration />}
        />
        <Step
          n={3}
          title="Posuň nabídku a klepni na „Přidat na plochu“"
          text="V seznamu sjížděj dolů, dokud neuvidíš položku Přidat na plochu."
          illustration={<AddToHomeIllustration />}
        />
        <Step
          n={4}
          title="Klepni na „Přidat“"
          text="Vpravo nahoře potvrď Přidat. Ikona Marketu se objeví na ploše."
          illustration={<HomeScreenIllustration />}
        />
      </ol>

      <div className="mt-6 rounded-xl bg-gray-50 p-4 text-sm leading-relaxed text-gray-600">
        <p className="font-semibold text-gray-900">Máš na iPhonu Chrome?</p>
        <p className="mt-1">
          Od iOS 16.4 to jde i tam: klepni na <span className="font-medium text-gray-800">Sdílet</span>
          {' '}a potom na <span className="font-medium text-gray-800">Přidat na plochu</span>.
          Nejjistější je ale Safari.
        </p>
      </div>
    </SectionCard>
  )
}

export default function InstallGuide() {
  const [device, setDevice] = useState<DeviceKind>('other')
  const [standalone, setStandalone] = useState(false)
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [installing, setInstalling] = useState(false)
  const [justInstalled, setJustInstalled] = useState(false)

  useEffect(() => {
    startInstallPromptCapture()
    setDevice(detectDevice())
    setStandalone(isStandaloneDisplay())
    return subscribeInstallPrompt(setInstallEvent)
  }, [])

  const installed = standalone || justInstalled
  const showInstallButton = device === 'android' && Boolean(installEvent) && !installed

  const handleInstall = async () => {
    if (installing) return
    setInstalling(true)
    try {
      const outcome = await promptAppInstall()
      if (outcome === 'accepted') setJustInstalled(true)
    } finally {
      setInstalling(false)
    }
  }

  const androidFirst = device !== 'ios'
  const highlightAndroid = device === 'android'
  const highlightIos = device === 'ios'

  return (
    <div className="space-y-6">
      {installed && (
        <div className="rounded-2xl border border-primary/15 bg-primary-light px-5 py-4 text-center">
          <p className="text-lg font-semibold text-gray-900">Aplikaci už máš nainstalovanou 👍</p>
          <p className="mt-1 text-sm text-gray-600">Market otevírej z ikony na ploše. Návod níže se hodí, až budeš radit někomu dalšímu.</p>
        </div>
      )}

      {showInstallButton && (
        <div className="rounded-2xl border border-primary/15 bg-white p-5 text-center shadow-sm sm:p-6">
          <p className="text-sm text-gray-600">Na tomto telefonu můžeš Market nainstalovat jedním klepnutím.</p>
          <button
            type="button"
            onClick={handleInstall}
            disabled={installing}
            className="mt-4 inline-flex w-full items-center justify-center rounded-full bg-primary px-6 py-3.5 text-base font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-60 sm:w-auto"
          >
            {installing ? 'Otevírám instalaci…' : 'Nainstalovat aplikaci'}
          </button>
        </div>
      )}

      {androidFirst ? (
        <>
          <AndroidSection highlighted={highlightAndroid} />
          <IosSection highlighted={highlightIos} />
        </>
      ) : (
        <>
          <IosSection highlighted={highlightIos} />
          <AndroidSection highlighted={highlightAndroid} />
        </>
      )}
    </div>
  )
}
