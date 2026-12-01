import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

import { Text } from '@/components/atoms/Text'
import { useSmartbinMetrics } from '@/hooks/useSmartbin'

export const Route = createFileRoute('/_authed/smartbin-game')({
    component: RouteComponent,
})

type SmartBinCategory = 'Packaging' | 'Textile' | 'Electronics' | 'Food'

type ProductFact = {
    label: string
    value: string
}

type ProductDefinition = {
    id: string
    name: string

    // ŠO svaru rādām lietotājam.
    // Tas nav SmartBin "atpazīšanas" svars.
    displayWeight: string

    description?: string
    facts?: ProductFact[]

    // Vēlāk vari norādīt, piemēram:
    // imageSrc: '/images/smartbin-game/jeans.png'
    imageSrc?: string

    // Kamēr nav attēla
    emoji?: string

    // Tiek parādīts tikai kartītes otrā pusē
    co2e: string
}

type LatestReading = {
    createdAt: string
    weight: number
}

type AnalysisState =
    | 'idle'
    | 'analyzing'
    | 'result'
    | 'notFound'
    | 'timeout'

/*
 * ============================================================
 * PRODUKTI
 * ============================================================
 *
 * Produktu secība masīvā nosaka svara kodu:
 *
 * 1. produkts: <= 75 g
 * 2. produkts: 76–125 g
 * 3. produkts: 126–175 g
 * 4. produkts: 176–225 g
 * 5. produkts: 226–275 g
 * 6. produkts: 276–325 g
 * utt.
 *
 * SmartBin svars tiek izmantots TIKAI produkta atpazīšanai.
 * displayWeight ir tas svars, ko parādām apmeklētājam.
 */

const PRODUCTS: Record<SmartBinCategory, ProductDefinition[]> = {
    Packaging: [
        {
            id: 'packaging-1',
            name: 'Piena paka',
            displayWeight: '40 g',
            emoji: '🧃',
            description:
                ' Tas sastāv galvenokārt no kartona, plastmasas slāņiem un plānas alumīnija kārtas.',
            facts: [
                {
                    label: 'Materiāls',
                    value: 'Kartons + LDPE + alumīnijs',
                },
            ],
            co2e: '29 g CO₂e',
        },

        {
            id: 'packaging-2',
            name: 'Salokāmā kartona kastīte',
            displayWeight: '150 g',
            emoji: '📦',
            description:
                'izmanto pārtikas, kosmētikas un citu preču iepakošanai. Kartons tiek drukāts, izgriezts un salocīts gatavajā formā.',
            facts: [
                {
                    label: 'Materiāls',
                    value: 'Kartons',
                },
            ],
            co2e: '85 g CO₂e',
        },

        {
            id: 'packaging-3',
            name: 'Sadzīves ķīmijas iepakojums',
            displayWeight: '150 g',
            emoji: '🧴',
            description:
                'bieži izmanto veļas mazgāšanas līdzekļiem, tīrīšanas līdzekļiem un citai sadzīves ķīmijai.',
            facts: [
                {
                    label: 'Materiāls',
                    value: 'HDPE plastmasa',
                },
            ],
            co2e: '544 g CO₂e',
        },

        {
            id: 'packaging-4',
            name: 'Plastmasas maisiņi',
            displayWeight: '300 g',
            emoji: '🛍️',
            description:
                'izmanto maisiņiem, pārtikas iepakošanai un aizsargplēvēm.',
            facts: [
                {
                    label: 'Materiāls',
                    value: 'LDPE plastmasa',
                },
            ],
            co2e: '995 g CO₂e',
        },

        {
            id: 'packaging-5',
            name: 'Caurspīdīga stikla burka',
            displayWeight: '480 g',
            emoji: '🫙',
            description:
                'Caurspīdīga stikla burka pārtikas un citu produktu iepakošanai.',
            facts: [
                {
                    label: 'Materiāls',
                    value: 'Caurspīdīgs iepakojuma stikls',
                },
            ],
            co2e: '489 g CO₂e',
        },
    ],

    Textile: [
        {
            id: 'textile-1',
            name: 'Virtuves dvielis',
            displayWeight: '65 g',
            emoji: '🧺',
            description:
                'Vienkāršs austs kokvilnas virtuves dvielis.',
            facts: [
                {
                    label: 'Sastāvs',
                    value: 'Kokvilna',
                },
                {
                    label: 'Izcelsmes valsts',
                    value: '—',
                },
            ],
            co2e: '1,5 kg CO₂e',
        },

        {
            id: 'textile-2',
            name: 'Zīda krekls',
            displayWeight: '120 g',
            emoji: '👚',
            description:
                ' Zīda ražošana ir energoietilpīga. ',
            facts: [
                {
                    label: 'Sastāvs',
                    value: '100 % zīds',
                },
                {
                    label: 'Izcelsmes valsts',
                    value: '—',
                },
            ],
            co2e: '25 kg CO₂e',
        },
        {
            id: 'textile-2',
            name: 'Futbola krekls',
            displayWeight: '250 g',
            emoji: '👚',
            description:
                '2 Poliestera krekli ',
            facts: [
                {
                    label: 'Sastāvs',
                    value: '100 % poliesteris',
                },
                {
                    label: 'Izcelsmes valsts',
                    value: '—',
                },
            ],
            co2e: '6 kg CO₂e',
        },

        {
            id: 'textile-3',
            name: 'Vilnas džemperis',
            displayWeight: '250 g',
            emoji: '🧶',
            description:
                'Vilnas ražošanā būtisku klimata ietekmi rada aitu audzēšana un šķiedras apstrāde.',
            facts: [
                {
                    label: 'Sastāvs',
                    value: 'Vilna',
                },
                {
                    label: 'Izcelsmes valsts',
                    value: '—',
                },
            ],
            co2e: '24 kg CO₂e',
        },

        {
            id: 'textile-4',
            name: 'Džinsa bikses',
            displayWeight: '450 g',
            emoji: '👖',
            description:
                ' Ražošanā ietilpst kokvilnas audzēšana, krāsošana, auduma apstrāde un šūšana.',
            facts: [
                {
                    label: 'Sastāvs',
                    value: '98 % kokvilna; 2 % elastāns',
                },
                {
                    label: 'Izcelsmes valsts',
                    value: 'Tunisija',
                },
            ],
            co2e: '13,5 kg CO₂e',
        },
    ],

    Electronics: [
        {
            id: 'electronics-1',
            name: 'Datorpele',
            displayWeight: '80 g',
            emoji: '🖱️',
            description:
                'Optiskā datorpele ar elektroniku, plastmasas korpusu un pieslēguma vadu.',
            co2e: '6,4 kg CO₂e',
        },

        {
            id: 'electronics-2',
            name: 'Viedtālrunis',
            displayWeight: '100 g',
            emoji: '📱',
            description:
                'Viedtālrunis, kura ražošanā nepieciešami metāli, stikls, plastmasa, mikroshēmas un citi elektronikas komponenti.',
            co2e: '39 kg CO₂e',
        },

        {
            id: 'electronics-3',
            name: 'Litija baterija',
            displayWeight: '125 g',
            emoji: '🔋',
            description:
                'Uzlādējama litija jonu baterija, ko izmanto telefonos, datoros un citās elektroniskās ierīcēs.',
            co2e: '2 kg CO₂e',
        },

        {
            id: 'electronics-4',
            name: 'Klaviatūra',
            displayWeight: '450 g',
            emoji: '⌨️',
            description:
                'Datora klaviatūra ar plastmasas korpusu, elektronikas komponentiem un taustiņu mehānismiem.',
            co2e: '12 kg CO₂e',
        },

        {
            id: 'electronics-5',
            name: 'Klēpjdators',
            displayWeight: '1 kg',
            emoji: '💻',
            description:
                'Portatīvais dators ar ekrānu, bateriju, procesoru',
            co2e: '150 kg CO₂e',
        },
    ],

    Food: [
        {
            id: 'food-1',
            name: 'Šokolāde',
            displayWeight: '90 g',
            emoji: '🍫',
            description:
                'Šokolādes tāfelīte, kuras klimata ietekmi būtiski ietekmē kakao audzēšana un pārstrāde.',
            facts: [
                {
                    label: 'Ražots',
                    value: 'Latvijā',
                },
                {
                    label: 'Iepakojums',
                    value: 'Plastmasa',
                },
            ],
            co2e: '4 kg CO₂e',
        },

        {
            id: 'food-2',
            name: 'Saldais krējums',
            displayWeight: '200 ml',
            emoji: '🥛',
            description:
                ' Lielāko daļu klimata ietekmes rada piena lopkopība.',
            facts: [
                {
                    label: 'Ražots',
                    value: 'Latvijā',
                },
                {
                    label: 'Iepakojums',
                    value: 'Dzērienu kartons',
                },
            ],
            co2e: '0,8 kg CO₂e',
        },

        {
            id: 'food-3',
            name: 'Siers',
            displayWeight: '300 g',
            emoji: '🧀',
            description:
                'Piena produkts, kura ražošanai nepieciešams salīdzinoši liels piena daudzums.',
            facts: [
                {
                    label: 'Ražots',
                    value: 'Latvijā',
                },
                {
                    label: 'Iepakojums',
                    value: 'Plastmasas plēve',
                },
            ],
            co2e: '2,5 kg CO₂e',
        },

        {
            id: 'food-4',
            name: 'Vistas fileja',
            displayWeight: '500 g',
            emoji: '🍗',
            description:
                'Klimata ietekmi galvenokārt rada putnu audzēšana, barības ražošana un pārstrāde.',
            facts: [
                {
                    label: 'Ražots',
                    value: 'Latvijā',
                },
                {
                    label: 'Iepakojums',
                    value: 'Plastmasa',
                },
            ],
            co2e: '2 kg CO₂e',
        },

        {
            id: 'food-5',
            name: 'Banāni',
            displayWeight: '600 g',
            emoji: '🍌',
            description:
                ' klimata ietekmi veido audzēšana, transportēšana un uzglabāšana.',
            facts: [
                {
                    label: 'Izcelsmes valsts',
                    value: '—',
                },
                {
                    label: 'Iepakojums',
                    value: 'Bez iepakojuma',
                },
            ],
            co2e: ' 500 g CO₂e',
        },
    ],
}

/*
 * Šeit ir četru fizisko eventa SmartBin ID.
 *
 * Ja to DeviceID tiešām ir:
 * PACKAGING / TEXTILE / ELECTRONICS / FOOD,
 * tad neko nemaini.
 */
const CATEGORY_CONFIG: Array<{
    category: SmartBinCategory
    label: string
    color: string
    binId: string
}> = [
        {
            category: 'Packaging',
            label: 'Iepakojums',
            color: '#009ED4',
            binId: 'PACKAGING',
        },
        {
            category: 'Textile',
            label: 'Tekstils',
            color: '#EC619F',
            binId: 'TEXTILE',
        },
        {
            category: 'Electronics',
            label: 'Elektronika',
            color: '#D51224',
            binId: 'ELECTRONICS',
        },
        {
            category: 'Food',
            label: 'Pārtika',
            color: '#F9B000',
            binId: 'FOOD',
        },
    ]

function RouteComponent() {
    return (
        /*
         * fixed + ļoti augsts z-index:
         * pilnībā pārklāj parasto aplikācijas navigation/header.
         */
        <div className="smartbin-screen fixed inset-0 z-[9999] overflow-y-auto bg-[#F6F8F5] text-[#173630]">
            <style>{`
                /* Full-screen event display; smaller windows keep normal scrolling. */
                @media (min-width: 1600px) and (min-height: 950px) {
                    .smartbin-screen { overflow: hidden; }
                    .smartbin-main {
                        height: 100dvh;
                        grid-template-rows: auto minmax(0, 1fr) auto;
                    }
                    .smartbin-game-grid { min-height: 0; align-items: stretch; }
                    .smartbin-card { height: 100%; min-height: 0; }
                }
            `}</style>
            <main className="smartbin-main mx-auto grid w-full max-w-[1920px] grid-cols-1 gap-4 px-4 py-4 sm:px-6 md:px-8 2xl:px-9 2xl:py-5">
                <section
                    aria-labelledby="game-title"
                    className="relative overflow-hidden rounded-[26px] border border-[#DEE8DF] bg-gradient-to-br from-[#E8F3EA] via-[#F4F8F0] to-[#F8F5E9] px-6 py-6 sm:px-8 2xl:px-9 2xl:py-4"
                >
                    <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-28 size-64 rounded-full border-[38px] border-white/40" />
                    <div className="relative grid gap-6 2xl:grid-cols-[minmax(0,1fr)_440px] 2xl:items-center 2xl:gap-8">
                        <div className="min-w-0">
                            <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#276453]">
                                <span className="size-2 rounded-full bg-[#36A974]" />
                                CircleUp · CO₂ spēle
                            </p>
                            <h1 id="game-title" className="text-[clamp(1.9rem,3vw,2.9rem)] font-extrabold leading-[1.08] tracking-[-0.035em] text-[#163A31]">
                                Vai smagāks produkts atstāj lielāku CO₂ pēdu?
                            </h1>
                            <p className="mt-2 text-base leading-relaxed text-[#37544A]">
                                Nosver produktu atbilstošajā SmartBin, atklāj tā aptuveno
                                CO₂ pēdu un salīdzini ar citiem. Produkta svars vien
                                neatklāj tā ietekmi uz klimatu.
                            </p>
                            <ol className="mt-3 flex flex-wrap gap-x-7 gap-y-2 border-t border-[#B9D2BF] pt-3 text-sm font-medium text-[#29493F]">
                                <li><span className="mr-2 font-bold text-[#318564]">01</span>Izvēlies kategoriju</li>
                                <li><span className="mr-2 font-bold text-[#318564]">02</span>Nosver produktu</li>
                                <li><span className="mr-2 font-bold text-[#318564]">03</span>Atklāj un salīdzini</li>
                            </ol>
                        </div>

                        <aside aria-label="CircleUp izaicinājumi" className="flex flex-col items-start gap-4 rounded-2xl border border-[#D4E6D9] bg-white/80 p-4 shadow-[0_8px_24px_rgba(27,62,48,0.04)] sm:flex-row sm:items-center 2xl:gap-3">
                            <div className="min-w-0 flex-1">
                                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#417762]">Turpini izpētīt</p>
                                <h2 className="mt-2 text-lg font-bold leading-tight text-[#183B31]">Aprites izvēles ikdienā</h2>
                                <p className="mt-2 text-sm leading-snug text-[#51645B]">
                                    Iepazīsti CircleUp izaicinājumus un veidus, kā resursus
                                    izmantot ilgāk un mazināt emisijas.
                                </p>
                                <a
                                    href="https://app.circle-up.eu/public-ile-lv"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#22674E] underline decoration-[#9BC6AA] underline-offset-4 transition-colors hover:text-[#154832] focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#22674E]"
                                >
                                    Atvērt izaicinājumus <span aria-hidden="true">↗</span>
                                </a>
                                <p className="mt-2 text-xs text-[#60786A]">Vai skenē kodu ar telefonu</p>
                            </div>
                            <a
                                href="https://app.circle-up.eu/public-ile-lv"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Atvērt CircleUp interaktīvos izaicinājumus latviešu valodā"
                                className="shrink-0 rounded-xl border border-[#E2EAE3] bg-white p-2 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#22674E]"
                            >
                                <img
                                    src="/circleup_public_ile_lv_qr.png"
                                    alt=""
                                    width="160"
                                    height="160"
                                    className="block size-[160px] object-contain"
                                />
                            </a>
                        </aside>
                    </div>
                </section>

                <section aria-label="CO₂ spēles kategorijas" className="smartbin-game-grid grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-4">
                    {CATEGORY_CONFIG.map((config) => (
                        <EventSmartBin
                            key={config.category}
                            {...config}
                            products={PRODUCTS[config.category]}
                        />
                    ))}
                </section>

                <p className="text-xs leading-relaxed text-[#68786F]">
                    CO₂e ir siltumnīcefekta gāzu emisijas, izteiktas kā CO₂ ekvivalents.
                    Spēlē izmantotie produktu rādītāji ir orientējoši; faktiskā ietekme ir atkarīga no ražošanas un lietošanas apstākļiem.
                </p>
            </main>
        </div>
    )
}

function EventSmartBin({
    category,
    label,
    color,
    binId,
    products,
}: {
    category: SmartBinCategory
    label: string
    color: string
    binId: string
    products: ProductDefinition[]
}) {
    const {
        data = [],
        isError,
        refetch,
    } = useSmartbinMetrics(binId, 'lastEntry')

    const [analysisState, setAnalysisState] =
        useState<AnalysisState>('idle')

    /*
     * Ieraksts, kas bija jaunākais tieši pirms
     * jauna produkta mērīšanas sākšanas.
     *
     * undefined = baseline vēl tiek sagatavots
     * null = DynamoDB šim binam iepriekš nav ierakstu
     * string = iepriekšējā ieraksta createdAt
     */
    const [baselineCreatedAt, setBaselineCreatedAt] =
        useState<string | null | undefined>(undefined)

    const [recognizedProduct, setRecognizedProduct] =
        useState<ProductDefinition | null>(null)

    const [lastReceivedWeight, setLastReceivedWeight] =
        useState<number | null>(null)

    const [flipped, setFlipped] = useState(false)

    const latest = (
        Array.isArray(data)
            ? data[0]
            : undefined
    ) as LatestReading | undefined

    /*
     * ============================================================
     * JAUNS PRODUKTS
     * ============================================================
     *
     * 1. Nospiež "Jauns produkts"
     * 2. Refetch paņem pašreizējo lastEntry
     * 3. To saglabājam kā baseline
     * 4. Tad sākam gaidīt CITU lastEntry
     */
    const startNewProduct = async () => {
        setRecognizedProduct(null)
        setLastReceivedWeight(null)
        setFlipped(false)

        /*
         * Uzreiz rādām "Analizē produktu..."
         */
        setAnalysisState('analyzing')

        /*
         * undefined nozīmē:
         * vēl nedrīkstam interpretēt nevienu ierakstu kā jaunu.
         */
        setBaselineCreatedAt(undefined)

        try {
            /*
             * Speciāli dabūjam pašu jaunāko ierakstu
             * tieši šajā momentā.
             */
            const result = await refetch()

            const currentData = result.data

            const currentLatest = (
                Array.isArray(currentData)
                    ? currentData[0]
                    : undefined
            ) as LatestReading | undefined

            /*
             * Šis kļūst par mūsu sākuma punktu.
             *
             * Ja ierakstu vēl vispār nav,
             * baseline būs null un pirmais jaunais
             * mērījums tiks pieņemts.
             */
            setBaselineCreatedAt(
                currentLatest?.createdAt ?? null,
            )

            console.log(`[SmartBin ${binId}] baseline`, {
                createdAt: currentLatest?.createdAt,
                weight: currentLatest?.weight,
            })
        } catch (error) {
            console.error(
                `[SmartBin ${binId}] failed to establish baseline`,
                error,
            )
        }
    }

    /*
     * ============================================================
     * POLLING
     * ============================================================
     *
     * Tikai tad, kad baseline jau ir zināms,
     * pārbaudām lastEntry katru sekundi.
     */
    useEffect(() => {
        if (
            analysisState !== 'analyzing' ||
            baselineCreatedAt === undefined
        ) {
            return
        }

        const interval = window.setInterval(() => {
            void refetch()
        }, 1000)

        return () => {
            window.clearInterval(interval)
        }
    }, [
        analysisState,
        baselineCreatedAt,
        refetch,
    ])

    /*
     * ============================================================
     * TIMEOUT — 3 MINŪTES
     * ============================================================
     */
    useEffect(() => {
        if (analysisState !== 'analyzing') {
            return
        }

        const timeout = window.setTimeout(() => {
            setAnalysisState('timeout')
        }, 180_000)

        return () => {
            window.clearTimeout(timeout)
        }
    }, [analysisState])

    /*
     * ============================================================
     * JAUNA IERAKSTA ATPAZĪŠANA
     * ============================================================
     */
    useEffect(() => {
        if (
            analysisState !== 'analyzing' ||
            baselineCreatedAt === undefined ||
            !latest?.createdAt
        ) {
            return
        }

        console.log(`[SmartBin ${binId}] checking`, {
            baselineCreatedAt,
            latestCreatedAt: latest.createdAt,
            latestWeight: latest.weight,
        })

        /*
         * Ja timestamp ir tāds pats kā baseline,
         * tas joprojām ir iepriekšējais mērījums.
         */
        if (
            baselineCreatedAt !== null &&
            latest.createdAt === baselineCreatedAt
        ) {
            return
        }

        /*
         * Ja baseline === null, pirms tam nebija neviena
         * ieraksta. Tātad pirmais saņemtais ieraksts ir jaunais.
         *
         * Ja timestamp atšķiras no baseline,
         * SmartBin ir atsūtījis jaunu mērījumu.
         */

        const receivedWeight =
            Math.round(Number(latest.weight) || 0)

        console.log(`[SmartBin ${binId}] NEW measurement`, {
            createdAt: latest.createdAt,
            weight: receivedWeight,
        })

        setLastReceivedWeight(receivedWeight)

        const productIndex =
            getProductIndexFromWeight(
                category,
                receivedWeight,
            )

        const product = products[productIndex]

        if (!product) {
            setAnalysisState('notFound')
            return
        }

        setRecognizedProduct(product)
        setAnalysisState('result')
    }, [
        latest?.createdAt,
        latest?.weight,
        baselineCreatedAt,
        analysisState,
        products,
        binId,
        category,
    ])

    return (
        <section
            className="smartbin-card flex min-h-[530px] flex-col overflow-hidden rounded-[26px] border border-[#E2E9E4] bg-white shadow-[0_12px_32px_rgba(27,62,48,0.06)]"
            style={{
                borderTop: `8px solid ${color}`,
            }}
        >
            <header className="px-5 pb-3 pt-5">
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#63736B]">
                    <span className="size-2 rounded-full" style={{ backgroundColor: color }} />
                    SmartBin kategorija
                </div>
                <Text
                    variant="h4"
                    className="text-black! font-bold!"
                >
                    {label}
                </Text>
            </header>

            <div className="flex-1 px-5 pb-5 flex flex-col">
                {isError ? (
                    <ErrorState
                        color={color}
                        onRetry={startNewProduct}
                    />
                ) : analysisState === 'idle' ? (
                    <IdleState
                        color={color}
                        onStart={startNewProduct}
                    />
                ) : analysisState === 'analyzing' ? (
                    <AnalyzingState color={color} />
                ) : analysisState === 'result' &&
                    recognizedProduct ? (
                    <>
                        <ProductCard
                            product={recognizedProduct}
                            color={color}
                            flipped={flipped}
                            onFlip={() =>
                                setFlipped(
                                    (current) => !current,
                                )
                            }
                        />

                        <button
                            type="button"
                            onClick={startNewProduct}
                            className="mt-4 w-full rounded-xl px-4 py-3 font-semibold text-white cursor-pointer transition-opacity hover:opacity-90"
                            style={{
                                backgroundColor: color,
                            }}
                        >
                            Jauns produkts
                        </button>
                    </>
                ) : analysisState === 'notFound' ? (
                    <NotFoundState
                        color={color}
                        weight={lastReceivedWeight}
                        onRetry={startNewProduct}
                    />
                ) : (
                    <TimeoutState
                        color={color}
                        onRetry={startNewProduct}
                    />
                )}
            </div>
        </section>
    )
}

/*
 * ============================================================
 * PRODUKTA ATPAZĪŠANA PĒC SMARTBIN SVARA
 * ============================================================
 *
 * <= 75 g       → index 0
 * 76–125 g      → index 1
 * 126–175 g     → index 2
 * 176–225 g     → index 3
 * 226–275 g     → index 4
 * 276–325 g     → index 5
 * ...
 */
type ProductWeightRange = {
    min: number
    max: number
}

const PRODUCT_WEIGHT_RANGES: Record<
    SmartBinCategory,
    ProductWeightRange[]
> = {
    Packaging: [
        { min: 0, max: 90 },        // Piena paka ~40 g
        { min: 100, max: 190 },     // Kartona kastīte
        { min: 191, max: 249 },     // HDPE iepakojums
        { min: 250, max: 350 },     // Plastmasas maisiņi
        { min: 430, max: 530 },     // Stikla burka ~480 g
    ],

    Textile: [
        { min: 20, max: 100 },        // Virtuves dvielis
        { min: 101, max: 200 },     // Zīda krekls
        { min: 201, max: 309 },     // poliestera krekls
        { min: 310, max: 350 },     // Vilnas džemperis
        { min: 400, max: 600 },     // Džinsa bikses
    ],

    Electronics: [
        { min: 0, max: 67 },        // Datorpele
        { min: 67, max: 90 },     // Viedtālrunis
        { min: 91, max: 150 },     // Litija baterija
        { min: 350, max: 600 },     // Klaviatūra
        { min: 950, max: 1100 },    // Klēpjdators
    ],

    Food: [
        { min: 40, max: 110 },      // Šokolāde ~90 g
        { min: 140, max: 190 },     // Saldais krējums ~200 g
        { min: 191, max: 354 },     // Siers ~300 g
        { min: 355, max: 550 },     // Vistas fileja ~500 g
        { min: 560, max: 800 },    // Banāni ~1 kg
    ],
}


function getProductIndexFromWeight(
    category: SmartBinCategory,
    weight: number,
) {
    const ranges = PRODUCT_WEIGHT_RANGES[category]

    return ranges.findIndex(
        (range) =>
            weight >= range.min &&
            weight <= range.max,
    )
}

function IdleState({
    color,
    onStart,
}: {
    color: string
    onStart: () => void
}) {
    return (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-3">
            <div
                className="size-24 rounded-full flex items-center justify-center text-4xl mb-6"
                style={{
                    backgroundColor: `${color}18`,
                }}
            >
                ⚖️
            </div>

            <Text
                variant="h4"
                className="text-black! font-bold!"
            >
                Gatavs jaunam produktam
            </Text>

            <Text className="text-grey mt-3">
                Nospied pogu zemāk un pēc tam nosver
                produktu SmartBin.
            </Text>

            <button
                type="button"
                onClick={onStart}
                className="mt-6 w-full rounded-xl px-5 py-3 font-semibold text-white cursor-pointer transition-opacity hover:opacity-90"
                style={{
                    backgroundColor: color,
                }}
            >
                Jauns produkts
            </button>
        </div>
    )
}

function AnalyzingState({
    color,
}: {
    color: string
}) {
    return (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
            <div className="relative size-28 mb-7">
                <div
                    className="absolute inset-0 rounded-full border-[7px] opacity-20"
                    style={{
                        borderColor: color,
                    }}
                />

                <div
                    className="absolute inset-0 rounded-full border-[7px] border-transparent animate-spin"
                    style={{
                        borderTopColor: color,
                    }}
                />

                <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-4xl">
                        ⚖️
                    </span>
                </div>
            </div>

            <Text
                variant="h4"
                className="text-black! font-bold!"
            >
                Analizē produktu…
            </Text>

            <Text className="text-grey mt-3">
                Novieto produktu uz SmartBin un nospied
                mērīšanas pogu.
            </Text>

            <Text
                variant="small"
                className="text-grey mt-2"
            >
                Gaidām jaunu mērījumu
            </Text>
        </div>
    )
}

function ProductCard({
    product,
    color,
    flipped,
    onFlip,
}: {
    product: ProductDefinition
    color: string
    flipped: boolean
    onFlip: () => void
}) {
    return (
        <button
            type="button"
            onClick={onFlip}
            className="relative w-full flex-1 min-h-[395px] cursor-pointer text-left"
            style={{
                perspective: '1200px',
            }}
        >
            <div
                className="absolute inset-0 transition-transform duration-700"
                style={{
                    transformStyle: 'preserve-3d',
                    WebkitTransformStyle: 'preserve-3d',
                    willChange: 'transform',
                    transform: flipped
                        ? 'rotateY(180deg)'
                        : 'rotateY(0deg)',
                }}
            >
                {/* FRONT */}
                <div
                    className="absolute inset-0 rounded-2xl border bg-white p-5 flex flex-col"
                    style={{
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                        transform: 'rotateY(0deg) translateZ(1px)',
                        opacity: flipped ? 0 : 1,
                        transition: 'opacity 150ms ease',
                    }}
                >
                    <ProductVisual
                        product={product}
                        color={color}
                    />

                    <Text
                        variant="h4"
                        className="text-black! font-bold! mt-4"
                    >
                        {product.name}
                    </Text>

                    <div className="mt-2">
                        <div className="text-xs text-grey">
                            Svars
                        </div>

                        <div
                            className="font-bold text-2xl"
                            style={{
                                color,
                            }}
                        >
                            {product.displayWeight}
                        </div>
                    </div>

                    {product.description && (
                        <Text className="text-grey mt-3">
                            {product.description}
                        </Text>
                    )}

                    {product.facts &&
                        product.facts.length > 0 && (
                            <div className="mt-4 flex flex-col gap-2">
                                {product.facts.map((fact) => (
                                    <div key={fact.label}>
                                        <div className="text-xs text-grey">
                                            {fact.label}
                                        </div>

                                        <div className="font-semibold text-black">
                                            {fact.value}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                    <div
                        className="mt-auto pt-4 text-center text-sm font-medium"
                        style={{
                            color,
                        }}
                    >
                        Pieskaries kartītei, lai atklātu CO₂ pēdu
                    </div>
                </div>

                {/* BACK */}
                <div
                    className="absolute inset-0 rounded-2xl p-6 flex flex-col items-center justify-center text-center"
                    style={{
                        backgroundColor: `${color}12`,
                        border: `2px solid ${color}`,
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                        transform: 'rotateY(180deg) translateZ(1px)',
                        opacity: flipped ? 1 : 0,
                        transition: 'opacity 150ms ease',
                    }}
                >
                    <div
                        className="size-16 rounded-full flex items-center justify-center mb-5"
                        style={{
                            backgroundColor: `${color}20`,
                        }}
                    >
                        <span className="text-3xl">
                            CO₂
                        </span>
                    </div>

                    <Text className="text-grey">
                        {product.name}
                    </Text>

                    <Text
                        variant="h4"
                        className="text-black! font-bold! mt-2"
                    >
                        CO₂ pēda
                    </Text>

                    <div
                        className="font-bold text-4xl md:text-5xl mt-5"
                        style={{
                            color,
                        }}
                    >
                        {product.co2e}
                    </div>

                    <Text className="text-grey mt-7">
                        Pieskaries vēlreiz, lai apskatītu
                        produkta informāciju.
                    </Text>
                </div>
            </div>
        </button>
    )
}

function ProductVisual({
    product,
    color,
}: {
    product: ProductDefinition
    color: string
}) {
    if (product.imageSrc) {
        return (
            <div className="h-32 rounded-xl overflow-hidden bg-gray-50">
                <img
                    src={product.imageSrc}
                    alt={product.name}
                    className="w-full h-full object-contain"
                />
            </div>
        )
    }

    return (
        <div
            className="h-28 rounded-xl flex items-center justify-center text-6xl"
            style={{
                backgroundColor: `${color}12`,
            }}
        >
            {product.emoji ?? '📦'}
        </div>
    )
}

function NotFoundState({
    color,
    weight,
    onRetry,
}: {
    color: string
    weight: number | null
    onRetry: () => void
}) {
    return (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-3">
            <div
                className="size-20 rounded-full flex items-center justify-center text-4xl mb-5"
                style={{
                    backgroundColor: `${color}15`,
                }}
            >
                ?
            </div>

            <Text
                variant="h4"
                className="text-black! font-bold!"
            >
                Produkts nav atpazīts
            </Text>

            {weight !== null && (
                <Text className="text-grey mt-3">
                    Saņemtais SmartBin svars:{' '}
                    <strong>{weight} g</strong>
                </Text>
            )}

            <Text className="text-grey mt-2">
                Pārbaudi produktu un mēģini vēlreiz.
            </Text>

            <button
                type="button"
                onClick={onRetry}
                className="mt-6 w-full rounded-xl px-5 py-3 font-semibold text-white cursor-pointer"
                style={{
                    backgroundColor: color,
                }}
            >
                Mēģināt vēlreiz
            </button>
        </div>
    )
}

function TimeoutState({
    color,
    onRetry,
}: {
    color: string
    onRetry: () => void
}) {
    return (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-3">
            <div className="text-5xl mb-5">
                ⏱️
            </div>

            <Text
                variant="h4"
                className="text-black! font-bold!"
            >
                Mērījums netika saņemts
            </Text>

            <Text className="text-grey mt-3">
                Pārbaudi SmartBin savienojumu un mēģini
                vēlreiz.
            </Text>

            <button
                type="button"
                onClick={onRetry}
                className="mt-6 w-full rounded-xl px-5 py-3 font-semibold text-white cursor-pointer"
                style={{
                    backgroundColor: color,
                }}
            >
                Mēģināt vēlreiz
            </button>
        </div>
    )
}

function ErrorState({
    color,
    onRetry,
}: {
    color: string
    onRetry: () => void
}) {
    return (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-3">
            <Text
                variant="h4"
                className="text-red-600! font-bold!"
            >
                Neizdevās saņemt SmartBin datus
            </Text>

            <button
                type="button"
                onClick={onRetry}
                className="mt-6 w-full rounded-xl px-5 py-3 font-semibold text-white cursor-pointer"
                style={{
                    backgroundColor: color,
                }}
            >
                Mēģināt vēlreiz
            </button>
        </div>
    )
}
