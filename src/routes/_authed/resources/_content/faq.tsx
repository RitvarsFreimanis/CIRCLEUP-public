import { createFileRoute, useMatches } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { generateHTML } from '@tiptap/html'
import { ChevronDown } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getUrl } from 'aws-amplify/storage'

import type { Schema } from 'amplify/data/resource'

import { Header } from '@/components/organisms/Header'
import { StageContent } from '@/components/organisms/StageContent'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { amplifyClient } from '@/utils/amplifyClient'
import { safeJsonParse } from '@/utils/utils'
import { tiptapExtensions } from '@/utils/tiptapConfig'
import { cn } from '@/utils/utils'

type FaqSection = Schema['FaqSection']['type']
type FaqSectionContent = Schema['FaqSectionContent']['type']

type FaqSectionWithContent = FaqSection & {
    title?: string
    description?: string | null
    content?: any
}

export const Route = createFileRoute('/_authed/resources/_content/faq')({
    component: FaqPage,
})

const formatCodeTitle = (code: string) =>
    code
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, (char) => char.toUpperCase())

function getHtmlContent(content: unknown) {
    if (!content) return ''

    const parsedContent =
        typeof content === 'string' ? safeJsonParse(content, null) : content

    if (!parsedContent) return ''

    return generateHTML(parsedContent as any, tiptapExtensions)
}

function looksLikeSignedS3Url(value?: string | null) {
    if (!value) return false

    return (
        value.includes('X-Amz-Signature') ||
        value.includes('X-Amz-Expires') ||
        value.includes('x-amz-') ||
        value.includes('X-Amz-')
    )
}

function looksLikeStoragePath(value?: string | null) {
    if (!value) return false

    return (
        value.startsWith('content/') ||
        value.startsWith('public/') ||
        value.startsWith('protected/')
    )
}

function extractStoragePathFromUrl(value?: string | null) {
    if (!value) return null

    try {
        const url = new URL(value)
        const path = decodeURIComponent(url.pathname.replace(/^\/+/, ''))

        if (looksLikeStoragePath(path)) {
            return path
        }

        return null
    } catch {
        return null
    }
}

async function resolveImageSrc(path: string) {
    try {
        const result = await getUrl({
            path,
            options: {
                expiresIn: 60 * 60,
            },
        })

        return result.url.toString()
    } catch (error) {
        console.warn('[FAQ] Failed to resolve image URL:', path, error)
        return null
    }
}

async function resolveTiptapImageUrls(node: any): Promise<any> {
    if (!node || typeof node !== 'object') return node

    if (Array.isArray(node)) {
        return Promise.all(node.map(resolveTiptapImageUrls))
    }

    const nextNode = { ...node }

    if (nextNode.type === 'image' && nextNode.attrs) {
        const src = nextNode.attrs.src as string | undefined
        const title = nextNode.attrs.title as string | undefined

        const storagePath =
            looksLikeStoragePath(title)
                ? title
                : looksLikeStoragePath(src) && !looksLikeSignedS3Url(src)
                    ? src
                    : extractStoragePathFromUrl(src)

        if (storagePath) {
            const freshUrl = await resolveImageSrc(storagePath)

            if (freshUrl) {
                nextNode.attrs = {
                    ...nextNode.attrs,
                    src: freshUrl,
                    title: storagePath,
                }
            }
        }
    }

    if (nextNode.content) {
        nextNode.content = await resolveTiptapImageUrls(nextNode.content)
    }

    return nextNode
}

async function prepareFaqContent(content: unknown) {
    if (!content) return null

    const parsedContent =
        typeof content === 'string' ? safeJsonParse(content, null) : content

    if (!parsedContent) return null

    return resolveTiptapImageUrls(parsedContent)
}

function FaqAccordionItem({
    section,
    childrenByParent,
    level = 0,
}: {
    section: FaqSectionWithContent
    childrenByParent: Map<string, FaqSectionWithContent[]>
    level?: number
}) {
    const [isOpen, setIsOpen] = useState(false)

    const children = childrenByParent.get(section.code) || []
    const hasChildren = children.length > 0
    const htmlContent = getHtmlContent(section.content)
    const hasBody = Boolean(section.description || htmlContent || hasChildren)

    const title = section.title || formatCodeTitle(section.code)

    return (
        <div
            className={cn(
                'bg-white border shadow-5 overflow-hidden',
                level === 0 ? 'rounded-2xl' : 'rounded-xl shadow-none',
            )}
        >
            <button
                type="button"
                onClick={() => setIsOpen((current) => !current)}
                className={cn(
                    'w-full flex items-center justify-between gap-4 text-left',
                    level === 0 ? 'p-5' : 'p-4',
                )}
            >
                <Text
                    variant={level === 0 ? 'h3-mobile' : 'ui-label'}
                    className="text-black!"
                >
                    {title}
                </Text>

                {hasBody && (
                    <ChevronDown
                        className={cn(
                            'w-5 h-5 shrink-0 transition-transform',
                            isOpen && 'rotate-180',
                        )}
                    />
                )}
            </button>

            {isOpen && hasBody && (
                <div className="px-5 pb-5 flex flex-col gap-4">
                    {section.description && (
                        <Text className="text-gray-500">{section.description}</Text>
                    )}

                    {htmlContent && (
                        <div
                            className="tiptap-content prose prose-sm max-w-none"
                            dangerouslySetInnerHTML={{ __html: htmlContent }}
                        />
                    )}

                    {hasChildren && (
                        <div className="flex flex-col gap-3 pt-2">
                            {children.map((child) => (
                                <FaqAccordionItem
                                    key={child.code}
                                    section={child}
                                    childrenByParent={childrenByParent}
                                    level={level + 1}
                                />
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

function FaqPage() {
    const { t } = useTranslation(['resources', 'common'])
    const context = useMatches()[0].context
    const country = String(context.userCountry || 'gb').toLowerCase()

    const { data = [], isLoading } = useQuery({
        queryKey: ['faqSections', country],
        queryFn: async () => {
            const [sectionsResult, contentResult] = await Promise.all([
                amplifyClient.models.FaqSection.list({
                    filter: {
                        isVisible: { eq: true },
                    },
                    limit: 1000,
                }),

                // Fetch all and filter manually to avoid country casing/filter issues.
                amplifyClient.models.FaqSectionContent.list({
                    limit: 1000,
                }),
            ])

            if (sectionsResult.errors?.length) {
                throw new Error(sectionsResult.errors.map((e) => e.message).join(', '))
            }

            if (contentResult.errors?.length) {
                throw new Error(contentResult.errors.map((e) => e.message).join(', '))
            }

            const sections = (sectionsResult.data || []) as FaqSection[]
            const contents = ((contentResult.data || []) as FaqSectionContent[]).filter(
                (item) => item.country?.toLowerCase() === country,
            )

            const contentByCode = new Map(contents.map((item) => [item.code, item]))

            const sectionsWithContent = await Promise.all(
                sections.map(async (section) => {
                    const localizedContent = contentByCode.get(section.code)

                    return {
                        ...section,
                        title: localizedContent?.title,
                        description: localizedContent?.description,
                        content: await prepareFaqContent(localizedContent?.content),
                    }
                }),
            )

            return sectionsWithContent as FaqSectionWithContent[]
        },
        enabled: Boolean(country),
    })

    const sortedSections = useMemo(() => {
        return [...data].sort((a, b) => {
            const parentCompare = (a.parentCode || '').localeCompare(b.parentCode || '')
            if (parentCompare !== 0) return parentCompare
            return (a.order ?? 0) - (b.order ?? 0)
        })
    }, [data])

    const topLevelSections = useMemo(() => {
        return sortedSections.filter(
            (section) => !section.parentCode || section.parentCode === section.code,
        )
    }, [sortedSections])

    const childrenByParent = useMemo(() => {
        const map = new Map<string, FaqSectionWithContent[]>()

        sortedSections.forEach((section) => {
            if (!section.parentCode || section.parentCode === section.code) return

            const current = map.get(section.parentCode) || []
            current.push(section)
            map.set(section.parentCode, current)
        })

        return map
    }, [sortedSections])

    if (isLoading) {
        return (
            <StageContent>
                <Header
                    title={t('resources:frequentlyAskedQuestions')}
                    className="border-x mb-6"
                />

                <div className="flex justify-center py-12">
                    <LoadingSpinner />
                </div>
            </StageContent>
        )
    }

    return (
        <StageContent className="pt-4 md:pt-20 items-start px-4 md:px-12 gap-8">
            <Header
                title={t('resources:frequentlyAskedQuestions')}
                className="border-x mb-6 md:hidden"
            />

            <Text variant="h2" className="text-black! max-md:hidden">
                {t('resources:frequentlyAskedQuestions')}
            </Text>

            {topLevelSections.length === 0 ? (
                <Text className="text-center text-gray-500 w-full">
                    {t('common:noDataFound')}
                </Text>
            ) : (
                <div className="flex flex-col gap-4 w-full">
                    {topLevelSections.map((section) => (
                        <FaqAccordionItem
                            key={section.code}
                            section={section}
                            childrenByParent={childrenByParent}
                        />
                    ))}
                </div>
            )}
        </StageContent>
    )
}