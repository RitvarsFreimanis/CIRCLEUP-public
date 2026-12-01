import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'

export const Route = createFileRoute('/public-ile-lv')({
  component: PublicIleLatvianPage,
})

type Domain = 'food' | 'packaging' | 'electronics' | 'textiles'

type Ile = {
  code: string
  title: string
  iframeUrl: string
  image: string
  domain: Domain
}

const domainInfo: Record<
  Domain,
  {
    title: string
    description: string
    color: string
  }
> = {
  food: {
    title: 'Pārtika',
    description:
      'Izpēti, kā samazināt pārtikas atkritumus un labāk izmantot pārtikas pārpalikumus.',
    color: '#F9B000',
  },
  packaging: {
    title: 'Iepakojums',
    description:
      'Izpēti, kā samazināt iepakojuma izmantošanu un izmantot to atkārtoti.',
    color: '#009ED4',
  },
  electronics: {
    title: 'Elektronika',
    description:
      'Izpēti, kā samazināt elektronikas patēriņu un pagarināt ierīču lietošanas laiku.',
    color: '#D51224',
  },
  textiles: {
    title: 'Tekstilizstrādājumi',
    description:
      'Izpēti, kā samazināt apģērba patēriņu un atkārtoti izmantot tekstilizstrādājumus.',
    color: '#EC619F',
  },
}

const domainOrder: Domain[] = [
  'food',
  'packaging',
  'electronics',
  'textiles',
]

const iles: Ile[] = [
  // PĀRTIKA
  {
    code: 'FOOD-F1-LV',
    title: 'Plānot pirkumus, lai izvairītos no pārtikas izšķērdēšanas',
    iframeUrl:
      'https://exchange.iseesystems.com/public/arthur-friedrich/circleup---challenge-1---food---lt',
    image: '/heroes/korals.png',
    domain: 'food',
  },
  {
    code: 'FOOD-F3-LV',
    title: 'Atdot pārtikas pārpalikumus',
    iframeUrl:
      'https://exchange.iseesystems.com/public/arthur-friedrich/circleup---challenge-3---food---lt',
    image: '/heroes/korals.png',
    domain: 'food',
  },

  // IEPAKOJUMS
  {
    code: 'PACKAGING-P1-LV',
    title: 'Izvairīties no iepakojuma',
    iframeUrl:
      'https://exchange.iseesystems.com/public/arthur-friedrich/circleup---challenge-1---packaging---lv',
    image: '/heroes/hermit crab.png',
    domain: 'packaging',
  },
  {
    code: 'PACKAGING-P2-LV',
    title: 'Atkārtoti izmantot iepakojumu',
    iframeUrl:
      'https://exchange.iseesystems.com/public/arthur-friedrich/circleup---challenge-2---packaging---lv',
    image: '/heroes/hermit crab.png',
    domain: 'packaging',
  },
  {
    code: 'PACKAGING-P3-LV',
    title: 'Kopā izvairīties no iepakojuma',
    iframeUrl:
      'https://exchange.iseesystems.com/public/arthur-friedrich/circleup---challenge-3---packaging---lv',
    image: '/heroes/hermit crab.png',
    domain: 'packaging',
  },

  // ELEKTRONIKA
  {
    code: 'ELECTRONICS-E1-LV',
    title: 'Samazināt elektronikas iegādi',
    iframeUrl:
      'https://exchange.iseesystems.com/public/arthur-friedrich/circleup---challenge-1---electronics---lt',
    image: '/heroes/bitit.png',
    domain: 'electronics',
  },
  {
    code: 'ELECTRONICS-E3-LV',
    title: 'Atkārtoti izmantot elektroniku – daloties',
    iframeUrl:
      'https://exchange.iseesystems.com/public/arthur-friedrich/circleup---challenge-3---electronics---lt',
    image: '/heroes/bitit.png',
    domain: 'electronics',
  },

  // TEKSTILIZSTRĀDĀJUMI
  {
    code: 'TEXTILES-C1-LV',
    title: 'Samazināt apģērba iegādi',
    iframeUrl:
      'https://exchange.iseesystems.com/public/arthur-friedrich/circleup---challenge-1---textiles---lv',
    image: '/heroes/spider.png',
    domain: 'textiles',
  },
  {
    code: 'TEXTILES-C3-LV',
    title: 'Atkārtoti izmantot tekstilizstrādājumus',
    iframeUrl:
      'https://exchange.iseesystems.com/public/arthur-friedrich/circleup---challenge-3---textiles---lv',
    image: '/heroes/spider.png',
    domain: 'textiles',
  },
]

function LanguageSelector() {
  return (
    <nav
      aria-label="Valodas izvēle"
      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-gray-200 bg-white p-1 shadow-sm"
    >
      <a
        href="/public-ile-lv"
        lang="lv"
        aria-current="page"
        className="rounded-lg bg-[#173B32] px-4 py-2 text-sm font-semibold text-white"
      >
        LV
      </a>
      <a
        href="/public-ile-en"
        lang="en"
        aria-label="Switch to English"
        className="rounded-lg px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173B32]"
      >
        EN
      </a>
    </nav>
  )
}

function PublicIleLatvianPage() {
  const [activeIle, setActiveIle] = useState<Ile | null>(null)

  if (activeIle) {
    const domain = domainInfo[activeIle.domain]

    return (
      <div className="min-h-screen bg-white px-4 py-6 md:px-10">
        <div className="mx-auto max-w-[1600px]">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              <button
                type="button"
                onClick={() => setActiveIle(null)}
                className="rounded-xl border border-gray-200 bg-white px-4 py-2 font-medium text-gray-700 shadow-sm transition hover:bg-gray-50"
              >
                ← Atpakaļ
              </button>

              <div className="min-w-0">
                <p
                  className="mb-1 text-sm font-semibold"
                  style={{ color: domain.color }}
                >
                  {domain.title}
                </p>

                <h1 className="text-xl font-semibold text-gray-900 md:text-2xl">
                  {activeIle.title}
                </h1>
              </div>
            </div>

            <LanguageSelector />
          </div>

          <iframe
            src={activeIle.iframeUrl}
            title={activeIle.title}
            className="h-[calc(100vh-110px)] min-h-[650px] w-full rounded-2xl border border-gray-200 bg-white"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-10 md:px-10 md:py-14">
      <div className="mx-auto max-w-7xl">
        <div className="mb-14 flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="mb-3 text-3xl font-bold text-gray-900 md:text-4xl">
              Interaktīvās mācību vides
            </h1>

            <p className="max-w-2xl text-base text-gray-600 md:text-lg">
              Izpēti CircleUp interaktīvās simulācijas un uzzini, kā mūsu
              ikdienas izvēles ietekmē resursu patēriņu un ilgtspēju.
            </p>
          </div>

          <LanguageSelector />
        </div>

        <div className="space-y-16">
          {domainOrder.map((domainKey) => {
            const domain = domainInfo[domainKey]

            const domainIles = iles.filter(
              (ile) => ile.domain === domainKey,
            )

            return (
              <section key={domainKey}>
                <div className="mb-6 flex items-start gap-4">
                  <div
                    className="mt-1 h-12 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: domain.color }}
                  />

                  <div>
                    <h2 className="text-2xl font-bold text-gray-900 md:text-3xl">
                      {domain.title}
                    </h2>

                    <p className="mt-1 max-w-2xl text-gray-600">
                      {domain.description}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {domainIles.map((ile) => (
                    <button
                      key={ile.code}
                      type="button"
                      onClick={() => setActiveIle(ile)}
                      className="group overflow-hidden rounded-2xl border border-gray-200 bg-white text-left shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-lg"
                    >
                      <div className="flex h-48 items-center justify-center overflow-hidden bg-gray-100">
                        <img
                          src={ile.image}
                          alt={ile.title}
                          className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>

                      <div
                        className="h-1"
                        style={{ backgroundColor: domain.color }}
                      />

                      <div className="p-5">
                        <p
                          className="mb-2 text-xs font-semibold uppercase tracking-wide"
                          style={{ color: domain.color }}
                        >
                          {domain.title}
                        </p>

                        <h3 className="mb-4 text-lg font-semibold text-gray-900">
                          {ile.title}
                        </h3>

                        <p className="text-sm font-medium text-gray-500">
                          Atvērt simulāciju →
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}
