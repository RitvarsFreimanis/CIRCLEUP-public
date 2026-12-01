import { Link, createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { JSONContent } from '@tiptap/react'

import { Button } from '@/components/atoms/Button'
import { ArticleEditor } from '@/components/organisms/admin/ArticleEditor'
import {
  useCreateDocument,
  useDocument,
  useUpdateDocument,
} from '@/hooks/useDocument'
import { getLanguageFromCountry } from '@/i18n/config'
import { parseIleIntro } from '@/utils/ileResources'
import { getErrorMessage } from '@/utils/amplifyUtils'

export const Route = createFileRoute('/admin/ile-page')({
  component: IlePageAdmin,
})

const countries = [
  ['gb', 'United Kingdom'],
  ['lv', 'Latvia'],
  ['de', 'Germany'],
  ['no', 'Norway'],
] as const

function IlePageAdmin() {
  const [country, setCountry] = useState('gb')
  const [drafts, setDrafts] = useState<Partial<Record<string, JSONContent>>>({})

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-4 md:p-8">
      <div>
        <h2 className="text-2xl font-bold">ILE Page</h2>
        <p className="mt-1 text-sm text-gray-600">
          Edit the introduction shown above the simulations for each country.
        </p>
        <p className="mt-2 text-sm text-gray-600">
          Edit individual simulations and their domains under{' '}
          <Link to="/admin/content" className="font-semibold text-primary underline">
            Content
          </Link>{' '}
          by selecting ContentIle.
        </p>
      </div>
      <label className="flex flex-col gap-2 text-sm font-medium">
        Country
        <select
          className="w-full max-w-xs rounded-lg border bg-white p-2"
          value={country}
          onChange={(event) => setCountry(event.target.value)}
        >
          {countries.map(([code, label]) => (
            <option key={code} value={code}>{label}</option>
          ))}
        </select>
      </label>
      <IleIntroEditor
        key={country}
        country={country}
        draft={drafts[country]}
        onChange={(content) => setDrafts((previous) => ({ ...previous, [country]: content }))}
      />
    </main>
  )
}

function IleIntroEditor({ country, draft, onChange }: {
  country: string
  draft?: JSONContent
  onChange: (content: JSONContent) => void
}) {
  const type = 'ile-page-intro'
  const { t } = useTranslation('resources', { lng: getLanguageFromCountry(country) })
  const document = useDocument(type, country)
  const create = useCreateDocument()
  const update = useUpdateDocument()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const content = draft ?? parseIleIntro(document.data?.content) ?? {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: t('ileFullName') }] },
      { type: 'paragraph', content: [{ type: 'text', text: t('ileDescription') }] },
    ],
  }

  async function save() {
    if (saving || document.isPending || document.isError) return
    setSaving(true)
    setSaveError('')
    try {
      const input = { type, country, content } as const
      if (document.data) await update.mutateAsync(input)
      else await create.mutateAsync(input)
      await document.refetch()
      toast.success('ILE introduction saved')
    } catch (error) {
      console.error('Failed to save ILE introduction', error)
      const message = getErrorMessage(error)
      setSaveError(message)
      void document.refetch()
      toast.error('Could not save the ILE introduction', {
        description: message,
      })
    } finally {
      setSaving(false)
    }
  }

  if (document.isPending) return <p role="status">Loading introduction…</p>
  if (document.isError) {
    return (
      <div role="alert" className="space-y-2">
        <p>Could not load the ILE introduction.</p>
        <Button type="button" className="w-auto" onClick={() => void document.refetch()}>
          Retry
        </Button>
      </div>
    )
  }

  return (
    <section aria-labelledby="ile-intro-heading" className="space-y-3">
      <h3 id="ile-intro-heading" className="font-semibold">Introduction</h3>
      <ArticleEditor
        content={content}
        onChange={onChange}
        contentStorageKey={`Document/${type}/${country}`}
      />
      <Button type="button" className="w-auto" disabled={saving} onClick={() => void save()}>
        {saving ? 'Saving…' : 'Save introduction'}
      </Button>
      {saveError && <p role="alert" className="text-sm text-red-700">{saveError}</p>}
    </section>
  )
}
