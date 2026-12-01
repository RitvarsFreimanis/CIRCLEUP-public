import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import type { Schema } from 'amplify/data/resource'
import type { JSONContent } from '@tiptap/react'

import { ArticleEditor } from '@/components/organisms/admin/ArticleEditor'
import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { amplifyClient } from '@/utils/amplifyClient'

type FaqSection = Schema['FaqSection']['type']
type FaqSectionContent = Schema['FaqSectionContent']['type']

const emptyDoc: JSONContent = {
    type: 'doc',
    content: [],
}

const parseFaqContent = (value: unknown): JSONContent => {
    if (!value) return emptyDoc

    if (typeof value === 'string') {
        try {
            return JSON.parse(value) as JSONContent
        } catch {
            return emptyDoc
        }
    }

    return value as JSONContent
}

const cleanJson = (value: unknown): JSONContent => {
    if (!value) return emptyDoc
    return JSON.parse(JSON.stringify(value)) as JSONContent
}

export const Route = createFileRoute('/admin/faq/$code/$country')({
    component: FaqSectionEditor,
})

function FaqSectionEditor() {
    const { code, country } = Route.useParams()
    const navigate = Route.useNavigate()

    const [title, setTitle] = useState('')
    const [description, setDescription] = useState('')
    const [parentCode, setParentCode] = useState('')
    const [order, setOrder] = useState('0')
    const [isVisible, setIsVisible] = useState(true)
    const [content, setContent] = useState<JSONContent>(emptyDoc)
    const [saving, setSaving] = useState(false)

    const { data, isLoading, refetch } = useQuery({
        queryKey: ['faqSectionEditor', code, country],
        queryFn: async () => {
            const [sectionResult, contentResult] = await Promise.all([
                amplifyClient.models.FaqSection.get({ code }),
                amplifyClient.models.FaqSectionContent.get({ code, country }),
            ])

            if (sectionResult.errors?.length) {
                throw new Error(sectionResult.errors.map((e) => e.message).join(', '))
            }

            if (contentResult.errors?.length) {
                throw new Error(contentResult.errors.map((e) => e.message).join(', '))
            }

            return {
                section: sectionResult.data as FaqSection | null,
                sectionContent: contentResult.data as FaqSectionContent | null,
            }
        },
    })

    const section = data?.section
    const sectionContent = data?.sectionContent

    useEffect(() => {
        if (!section || !sectionContent) return

        setTitle(sectionContent.title || '')
        setDescription(sectionContent.description || '')
        setParentCode(section.parentCode || '')
        setOrder(String(section.order ?? 0))
        setIsVisible(section.isVisible ?? true)
        setContent(parseFaqContent(sectionContent.content))
    }, [section, sectionContent])

    const handleSave = async () => {
        setSaving(true)

        try {
            const cleanedContent = cleanJson(content)

            console.log('SAVING FAQ CONTENT:', cleanedContent)

            const [sectionResult, contentResult] = await Promise.all([
                amplifyClient.models.FaqSection.update({
                    code,
                    parentCode: parentCode || undefined,
                    order: Number(order) || 0,
                    isVisible,
                }),

                amplifyClient.models.FaqSectionContent.update({
                    code,
                    country,
                    title,
                    description: description || undefined,
                    content: JSON.stringify(cleanedContent),
                    updatedAt: new Date().toISOString(),
                }),
            ])

            if (sectionResult.errors?.length) {
                throw new Error(sectionResult.errors.map((e) => e.message).join(', '))
            }

            if (contentResult.errors?.length) {
                throw new Error(contentResult.errors.map((e) => e.message).join(', '))
            }

            toast.success('FAQ section saved')
            await refetch()
        } catch (error) {
            console.error(error)
            toast.error(
                error instanceof Error ? error.message : 'Failed to save FAQ section',
            )
        } finally {
            setSaving(false)
        }
    }

    const handleDelete = async () => {
        if (
            !confirm(
                `Delete FAQ content "${sectionContent?.title || code}" for ${country.toUpperCase()}?`,
            )
        ) {
            return
        }

        setSaving(true)

        try {
            const result = await amplifyClient.models.FaqSectionContent.delete({
                code,
                country,
            })

            if (result.errors?.length) {
                throw new Error(result.errors.map((e) => e.message).join(', '))
            }

            toast.success('FAQ content deleted')
            navigate({ to: '/admin/faq' })
        } catch (error) {
            console.error(error)
            toast.error(
                error instanceof Error ? error.message : 'Failed to delete FAQ content',
            )
            setSaving(false)
        }
    }

    if (isLoading) return <div className="p-8">Loading...</div>

    if (!section || !sectionContent) {
        return (
            <div className="p-8 max-w-4xl mx-auto">
                <Link
                    to="/admin/faq"
                    className="flex items-center text-sm text-gray-500 hover:text-gray-900 mb-4"
                >
                    <ChevronLeft className="w-4 h-4 mr-1" />
                    Back to FAQ sections
                </Link>

                <div className="bg-red-50 text-red-800 p-6 rounded-xl border border-red-100 text-center">
                    <h2 className="text-xl font-bold">
                        FAQ section or country content not found
                    </h2>
                    <p className="text-sm opacity-90 mt-2">
                        Section <strong>{code}</strong> for{' '}
                        <strong>{country.toUpperCase()}</strong> does not exist.
                    </p>
                </div>
            </div>
        )
    }

    return (
        <div className="p-8 max-w-4xl mx-auto">
            <Link
                to="/admin/faq"
                className="flex items-center text-sm text-gray-500 hover:text-gray-900 mb-4"
            >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Back to FAQ sections
            </Link>

            <div className="flex justify-between items-center mb-6 border-b pb-4">
                <h2 className="text-2xl font-bold">
                    Edit FAQ Content ({country.toUpperCase()})
                </h2>

                <div className="flex gap-2">
                    <Button
                        variant="tertriary"
                        onClick={handleDelete}
                        disabled={saving}
                        className="text-red-500 hover:bg-red-50"
                    >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete Content
                    </Button>

                    <Button onClick={handleSave} disabled={saving}>
                        {saving ? 'Saving...' : 'Save Changes'}
                    </Button>
                </div>
            </div>

            <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="text-sm font-medium text-gray-700">Code</label>
                        <Input value={code} disabled className="bg-gray-50" />
                    </div>

                    <div>
                        <label className="text-sm font-medium text-gray-700">Country</label>
                        <Input
                            value={country.toUpperCase()}
                            disabled
                            className="bg-gray-50"
                        />
                    </div>
                </div>

                <div className="bg-gray-50 border rounded-xl p-4 space-y-4">
                    <h3 className="text-sm font-bold text-gray-700">
                        Shared section structure
                    </h3>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-sm font-medium text-gray-700">Order</label>
                            <Input value={order} onChange={(e) => setOrder(e.target.value)} />
                        </div>

                        <div>
                            <label className="text-sm font-medium text-gray-700">
                                Parent code
                            </label>
                            <Input
                                value={parentCode}
                                onChange={(e) => setParentCode(e.target.value)}
                                placeholder="Leave empty for top-level FAQ section"
                            />
                        </div>
                    </div>

                    <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                        <input
                            type="checkbox"
                            checked={isVisible}
                            onChange={(e) => setIsVisible(e.target.checked)}
                        />
                        Visible
                    </label>
                </div>

                <div className="bg-white border rounded-xl p-4 space-y-4">
                    <h3 className="text-sm font-bold text-gray-700">
                        Country-specific content
                    </h3>

                    <div>
                        <label className="text-sm font-medium text-gray-700">Title</label>
                        <Input value={title} onChange={(e) => setTitle(e.target.value)} />
                    </div>

                    <div>
                        <label className="text-sm font-medium text-gray-700">
                            Description
                        </label>
                        <Input
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Short description shown under the section title"
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-700">Content</label>
                        <ArticleEditor
                            content={content}
                            onChange={setContent}
                            contentStorageKey={`FaqSection/${code}/${country}`}
                        />
                    </div>
                </div>
            </div>
        </div>
    )
}