import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import type { Schema } from 'amplify/data/resource'

import { Button } from '@/components/atoms/Button'
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogTitle,
} from '@/components/atoms/Dialog'
import { Input } from '@/components/atoms/Input'
import { amplifyClient } from '@/utils/amplifyClient'

type FaqSection = Schema['FaqSection']['type']
type FaqSectionContent = Schema['FaqSectionContent']['type']

const COUNTRIES = ['gb', 'lv', 'de', 'no']

export const Route = createFileRoute('/admin/faq/')({
    component: FaqAdmin,
})

function FaqAdmin() {
    console.log(Object.keys(amplifyClient.models))
    const navigate = Route.useNavigate()

    const [sectionDialogOpen, setSectionDialogOpen] = useState(false)
    const [contentDialogOpen, setContentDialogOpen] = useState(false)
    const [creating, setCreating] = useState(false)

    const [newCode, setNewCode] = useState('')
    const [newParentCode, setNewParentCode] = useState('')
    const [newOrder, setNewOrder] = useState('0')

    const [contentCode, setContentCode] = useState('')
    const [contentCountry, setContentCountry] = useState('gb')
    const [contentTitle, setContentTitle] = useState('')

    const {
        data,
        isLoading,
        refetch,
    } = useQuery({
        queryKey: ['adminFaq'],
        queryFn: async () => {
            const [sectionsResult, contentsResult] = await Promise.all([
                amplifyClient.models.FaqSection.list({ limit: 1000 }),
                amplifyClient.models.FaqSectionContent.list({ limit: 1000 }),
            ])

            if (sectionsResult.errors?.length) {
                throw new Error(sectionsResult.errors.map((e) => e.message).join(', '))
            }

            if (contentsResult.errors?.length) {
                throw new Error(contentsResult.errors.map((e) => e.message).join(', '))
            }

            return {
                sections: (sectionsResult.data || []) as FaqSection[],
                contents: (contentsResult.data || []) as FaqSectionContent[],
            }
        },
    })

    const sections = data?.sections || []
    const contents = data?.contents || []

    const sortedSections = [...sections].sort((a, b) => {
        const parentCompare = (a.parentCode || '').localeCompare(b.parentCode || '')
        if (parentCompare !== 0) return parentCompare
        return (a.order ?? 0) - (b.order ?? 0)
    })

    const sortedContents = [...contents].sort((a, b) => {
        const codeCompare = a.code.localeCompare(b.code)
        if (codeCompare !== 0) return codeCompare
        return a.country.localeCompare(b.country)
    })

    const normalizeCode = (value: string) =>
        value
            .toLowerCase()
            .replace(/\s+/g, '-')
            .replace(/[^a-z0-9-_]/g, '')

    const createSection = async () => {
        if (!newCode) {
            toast.error('Code is required')
            return
        }

        const code = normalizeCode(newCode)
        const parentCode = normalizeCode(newParentCode)

        setCreating(true)

        try {
            const existing = await amplifyClient.models.FaqSection.get({ code })

            if (existing.data) {
                toast.error('Section with this code already exists')
                return
            }

            const result = await amplifyClient.models.FaqSection.create({
                code,
                parentCode: parentCode || undefined,
                order: Number(newOrder) || 0,
                isVisible: true,
            })

            if (result.errors?.length) {
                throw new Error(result.errors.map((e) => e.message).join(', '))
            }

            toast.success('FAQ section created')
            setSectionDialogOpen(false)
            setNewCode('')
            setNewParentCode('')
            setNewOrder('0')
            await refetch()
        } catch (error) {
            console.error(error)
            toast.error(
                error instanceof Error ? error.message : 'Failed to create section',
            )
        } finally {
            setCreating(false)
        }
    }

    const createContent = async () => {
        if (!contentCode || !contentCountry || !contentTitle) {
            toast.error('Code, country and title are required')
            return
        }

        const code = normalizeCode(contentCode)
        const country = contentCountry.toLowerCase()

        setCreating(true)

        try {
            const section = await amplifyClient.models.FaqSection.get({ code })

            if (!section.data) {
                toast.error('Create the section first')
                return
            }

            const existing = await amplifyClient.models.FaqSectionContent.get({
                code,
                country,
            })

            if (existing.data) {
                toast.error('Content for this code and country already exists')
                return
            }

            const result = await amplifyClient.models.FaqSectionContent.create({
                code,
                country,
                title: contentTitle.trim(),
                description: undefined,
                content: null,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            })

            if (result.errors?.length) {
                throw new Error(result.errors.map((e) => e.message).join(', '))
            }

            toast.success('FAQ content created')
            setContentDialogOpen(false)
            setContentCode('')
            setContentCountry('gb')
            setContentTitle('')
            await refetch()

            navigate({
                to: '/admin/faq/$code/$country',
                params: { code, country },
            })
        } catch (error) {
            console.error(error)
            toast.error(
                error instanceof Error ? error.message : 'Failed to create content',
            )
        } finally {
            setCreating(false)
        }
    }

    const deleteSection = async (section: FaqSection) => {
        const hasChildren = sections.some((item) => item.parentCode === section.code)
        const hasContent = contents.some((item) => item.code === section.code)

        if (hasChildren || hasContent) {
            toast.error('Delete child sections and country content first')
            return
        }

        if (!confirm(`Delete section "${section.code}"?`)) return

        try {
            const result = await amplifyClient.models.FaqSection.delete({
                code: section.code,
            })

            if (result.errors?.length) {
                throw new Error(result.errors.map((e) => e.message).join(', '))
            }

            toast.success('Section deleted')
            await refetch()
        } catch (error) {
            console.error(error)
            toast.error(
                error instanceof Error ? error.message : 'Failed to delete section',
            )
        }
    }

    const deleteContent = async (content: FaqSectionContent) => {
        if (
            !confirm(
                `Delete content "${content.title}" for ${content.country.toUpperCase()}?`,
            )
        ) {
            return
        }

        try {
            const result = await amplifyClient.models.FaqSectionContent.delete({
                code: content.code,
                country: content.country,
            })

            if (result.errors?.length) {
                throw new Error(result.errors.map((e) => e.message).join(', '))
            }

            toast.success('Content deleted')
            await refetch()
        } catch (error) {
            console.error(error)
            toast.error(
                error instanceof Error ? error.message : 'Failed to delete content',
            )
        }
    }

    if (isLoading) return <div className="p-8">Loading...</div>

    return (
        <div className="p-8 max-w-7xl mx-auto flex flex-col gap-10">
            <section>
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <h2 className="text-2xl font-bold">FAQ Section Tree</h2>
                        <p className="text-gray-500 text-sm">
                            Create the shared FAQ structure once. No country-specific text
                            here.
                        </p>
                    </div>

                    <Button onClick={() => setSectionDialogOpen(true)} className="w-fit">
                        <Plus className="w-4 h-4 mr-2" />
                        Create Section
                    </Button>
                </div>

                <div className="bg-white rounded-lg shadow border overflow-hidden">
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b">
                            <tr>
                                <th className="px-6 py-3">Order</th>
                                <th className="px-6 py-3">Code</th>
                                <th className="px-6 py-3">Parent</th>
                                <th className="px-6 py-3">Visible</th>
                                <th className="px-6 py-3 text-right">Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {sortedSections.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="px-6 py-4 text-center text-gray-500">
                                        No FAQ sections created yet.
                                    </td>
                                </tr>
                            )}

                            {sortedSections.map((section) => (
                                <tr key={section.code} className="border-b hover:bg-gray-50">
                                    <td className="px-6 py-4">{section.order ?? 0}</td>
                                    <td className="px-6 py-4 font-mono text-xs">
                                        {section.code}
                                    </td>
                                    <td className="px-6 py-4 font-mono text-xs">
                                        {section.parentCode || '-'}
                                    </td>
                                    <td className="px-6 py-4">
                                        {section.isVisible ? 'Yes' : 'No'}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <Button
                                            variant="tertriary"
                                            onClick={() => deleteSection(section)}
                                            className="h-8 w-8 p-0 text-gray-300 hover:text-red-500"
                                            title="Delete section"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>

            <section>
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <h2 className="text-2xl font-bold">FAQ Country Content</h2>
                        <p className="text-gray-500 text-sm">
                            Add title, description and rich content for each country.
                        </p>
                    </div>

                    <Button onClick={() => setContentDialogOpen(true)} className="w-fit">
                        <Plus className="w-4 h-4 mr-2" />
                        Create Country Content
                    </Button>
                </div>

                <div className="bg-white rounded-lg shadow border overflow-hidden">
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b">
                            <tr>
                                <th className="px-6 py-3">Code</th>
                                <th className="px-6 py-3">Country</th>
                                <th className="px-6 py-3">Title</th>
                                <th className="px-6 py-3">Description</th>
                                <th className="px-6 py-3 text-right">Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {sortedContents.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="px-6 py-4 text-center text-gray-500">
                                        No FAQ content created yet.
                                    </td>
                                </tr>
                            )}

                            {sortedContents.map((content) => (
                                <tr
                                    key={`${content.code}-${content.country}`}
                                    className="border-b hover:bg-gray-50"
                                >
                                    <td className="px-6 py-4 font-mono text-xs">
                                        {content.code}
                                    </td>
                                    <td className="px-6 py-4 uppercase font-mono text-xs">
                                        {content.country}
                                    </td>
                                    <td className="px-6 py-4 font-medium">{content.title}</td>
                                    <td className="px-6 py-4 text-gray-500">
                                        {content.description || '-'}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex justify-end gap-2">
                                            <Link
                                                to="/admin/faq/$code/$country"
                                                params={{
                                                    code: content.code,
                                                    country: content.country,
                                                }}
                                                className="font-medium text-blue-600 hover:text-blue-800 hover:underline"
                                            >
                                                Edit
                                            </Link>

                                            <Button
                                                variant="tertriary"
                                                onClick={() => deleteContent(content)}
                                                className="h-8 w-8 p-0 text-gray-300 hover:text-red-500"
                                                title="Delete content"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>

            <Dialog open={sectionDialogOpen} onOpenChange={setSectionDialogOpen}>
                <DialogContent aria-describedby={undefined}>
                    <DialogTitle>New FAQ Section</DialogTitle>

                    <div className="space-y-4">
                        <div className="space-y-1">
                            <label className="text-xs font-bold uppercase text-gray-400">
                                Code
                            </label>
                            <Input
                                value={newCode}
                                onChange={(e) => setNewCode(normalizeCode(e.target.value))}
                                placeholder="smartbin"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-bold uppercase text-gray-400">
                                Parent code optional
                            </label>
                            <Input
                                value={newParentCode}
                                onChange={(e) => setNewParentCode(normalizeCode(e.target.value))}
                                placeholder="leave empty for top-level section"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-bold uppercase text-gray-400">
                                Order
                            </label>
                            <Input
                                value={newOrder}
                                onChange={(e) => setNewOrder(e.target.value)}
                                placeholder="10"
                            />
                        </div>
                    </div>

                    <DialogFooter>
                        <Button
                            onClick={createSection}
                            disabled={creating || !newCode}
                            className="flex-1"
                        >
                            {creating ? 'Creating...' : 'Create Section'}
                        </Button>

                        <Button
                            variant="secondary"
                            onClick={() => setSectionDialogOpen(false)}
                            className="px-6 w-auto"
                        >
                            Cancel
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={contentDialogOpen} onOpenChange={setContentDialogOpen}>
                <DialogContent aria-describedby={undefined}>
                    <DialogTitle>New FAQ Country Content</DialogTitle>

                    <div className="space-y-4">
                        <div className="space-y-1">
                            <label className="text-xs font-bold uppercase text-gray-400">
                                Section code
                            </label>
                            <Input
                                value={contentCode}
                                onChange={(e) => setContentCode(normalizeCode(e.target.value))}
                                placeholder="smartbin"
                            />
                            <p className="text-xs text-gray-400">
                                Section must already exist in the section tree.
                            </p>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-bold uppercase text-gray-400">
                                Country
                            </label>
                            <select
                                value={contentCountry}
                                onChange={(e) => setContentCountry(e.target.value)}
                                className="border rounded-md h-10 px-3 w-full"
                            >
                                {COUNTRIES.map((country) => (
                                    <option key={country} value={country}>
                                        {country.toUpperCase()}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-bold uppercase text-gray-400">
                                Title
                            </label>
                            <Input
                                value={contentTitle}
                                onChange={(e) => setContentTitle(e.target.value)}
                                placeholder="SmartBin"
                            />
                        </div>
                    </div>

                    <DialogFooter>
                        <Button
                            onClick={createContent}
                            disabled={creating || !contentCode || !contentCountry || !contentTitle}
                            className="flex-1"
                        >
                            {creating ? 'Creating...' : 'Create Content'}
                        </Button>

                        <Button
                            variant="secondary"
                            onClick={() => setContentDialogOpen(false)}
                            className="px-6 w-auto"
                        >
                            Cancel
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    )
}