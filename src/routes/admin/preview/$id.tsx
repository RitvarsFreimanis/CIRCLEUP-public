import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { generateHTML } from '@tiptap/html'
import type { JSONContent } from '@tiptap/react'
import type { Schema } from 'amplify/data/resource'
import { getUrl } from 'aws-amplify/storage'
import CommitmentIcon from '@/assets/icons/commitment.svg?react'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'
import { safeJsonParse } from '@/utils/utils'
import { tiptapExtensions } from '@/utils/tiptapConfig'

type Challenge = Schema['Challenge']['type']
type ChallengeNode = Schema['ChallengeNode']['type']
type Habit = Schema['Habit']['type']
type ChallengeHabit = Schema['ChallengeHabit']['type']
type Stakeholder = Schema['Stakeholder']['type']

type NodeTransitions = Array<{
    targetNodeId?: string
    label?: string
    condition?: {
        type?: string
        [key: string]: unknown
    }
    [key: string]: unknown
}>

type ViewMode = 'content' | 'preview'

type TaskStepData = {
    description: string | JSONContent
    submission: {
        type:
        | 'check'
        | 'image_upload'
        | 'text_input'
        | 'options'
        | 'text_and_image'
        buttonText?: string
        button_text?: string
        placeholder?: string
        options?: Array<{
            checkboxText?: string
            checkbox_text?: string
        }>
    }
    videos?: string[]
}

const contentModelMap: Record<string, string | null> = {
    narrative: 'ContentNarrative',
    quiz: 'ContentQuiz',
    task: 'ContentTask',
    article: 'ContentArticle',
    diagnostic_quiz: 'ContentDiagnosticQuiz',
    lca: 'ContentLca',
    dashboard: 'ContentDashboard',
    ile: 'ContentIle',
    map: null,
    smartbin: null,
    habit_selection: null,
    commitment: null,
}

export const Route = createFileRoute('/admin/preview/$id')({
    component: PreviewPage,
})

function extractStableStoragePath(attrs: Record<string, any>): string | null {
    const title = typeof attrs?.title === 'string' ? attrs.title : null
    if (title && title.startsWith('content/')) {
        return title
    }

    const src = typeof attrs?.src === 'string' ? attrs.src : null
    if (!src) return null

    try {
        const url = new URL(src)
        const pathname = decodeURIComponent(url.pathname).replace(/^\/+/, '')
        const contentIndex = pathname.indexOf('content/')
        if (contentIndex >= 0) {
            return pathname.slice(contentIndex)
        }
    } catch {
        return null
    }

    return null
}

async function replaceMediaInRichContent(
    content: JSONContent,
): Promise<JSONContent> {
    const cloned = structuredClone(content)

    async function walk(node: any): Promise<void> {
        if (!node || typeof node !== 'object') return

        if ((node.type === 'image' || node.type === 'video') && node.attrs) {
            const stablePath = extractStableStoragePath(node.attrs)
            if (stablePath) {
                try {
                    const { url } = await getUrl({
                        path: stablePath,
                        options: { validateObjectExistence: false },
                    })
                    node.attrs.src = url.toString()
                } catch (error) {
                    console.error(`Failed to refresh ${node.type} URL for`, stablePath, error)
                }
            }
        }

        if (Array.isArray(node.content)) {
            for (const child of node.content) {
                await walk(child)
            }
        }
    }

    await walk(cloned)
    return cloned
}

async function replaceMediaInTaskDescription(
    content: JSONContent,
): Promise<JSONContent> {
    return replaceMediaInRichContent(content)
}

function collectNodeText(node?: JSONContent): string {
    if (!node) return ''
    if (node.type === 'text') return node.text || ''
    return (node.content || []).map(collectNodeText).join('')
}

function PreviewPage() {
    const { id } = Route.useParams()

    const [challenge, setChallenge] = useState<Challenge | null>(null)
    const [nodes, setNodes] = useState<Array<ChallengeNode>>([])
    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
    const [selectedContent, setSelectedContent] = useState<any>(null)
    const [contentLoading, setContentLoading] = useState(false)
    const [loading, setLoading] = useState(true)
    const [viewMode, setViewMode] = useState<ViewMode>('content')

    const [challengeHabits, setChallengeHabits] = useState<
        Array<ChallengeHabit & { habit?: Habit | null }>
    >([])
    const [stakeholders, setStakeholders] = useState<Array<Stakeholder>>([])

    useEffect(() => {
        const fetchData = async () => {
            try {
                const { data: challengeData } =
                    await amplifyClient.models.Challenge.get({ id })

                setChallenge(challengeData)

                const nodeData = await listAll(amplifyClient.models.ChallengeNode.list, {
                    filter: { challengeId: { eq: id } },
                })

                setNodes(nodeData || [])

                if (challengeData?.startNodeId) {
                    setSelectedNodeId(challengeData.startNodeId)
                }

                const challengeHabitData = await listAll(
                    amplifyClient.models.ChallengeHabit.list,
                    {
                        filter: { challengeId: { eq: id } },
                    },
                )

                const enrichedChallengeHabits = await Promise.all(
                    (challengeHabitData || []).map(async (ch) => {
                        try {
                            const { data: habit } = await amplifyClient.models.Habit.get({
                                id: ch.habitId,
                            })
                            return {
                                ...ch,
                                habit: habit || null,
                            }
                        } catch {
                            return {
                                ...ch,
                                habit: null,
                            }
                        }
                    }),
                )

                setChallengeHabits(enrichedChallengeHabits)

                if (challengeData?.country) {
                    const { data: stakeholderData } =
                        await amplifyClient.models.Stakeholder.list({
                            filter: { country: { eq: challengeData.country } },
                            limit: 1000,
                        })

                    setStakeholders(stakeholderData || [])
                }
            } catch (err) {
                console.error('Preview load error:', err)
            } finally {
                setLoading(false)
            }
        }

        fetchData()
    }, [id])

    const selectedNode = useMemo(
        () => nodes.find((n) => n.id === selectedNodeId) || null,
        [nodes, selectedNodeId],
    )

    useEffect(() => {
        const fetchContent = async () => {
            if (!selectedNode || !challenge?.country) {
                setSelectedContent(null)
                return
            }

            const modelName = contentModelMap[selectedNode.type]

            if (!modelName || !selectedNode.contentCode) {
                setSelectedContent({
                    info: `No separate content model for node type "${selectedNode.type}"`,
                })
                return
            }

            setContentLoading(true)
            try {
                const model = (amplifyClient.models as any)[modelName]

                if (!model?.list) {
                    setSelectedContent({
                        error: `Model ${modelName} is not available on amplifyClient.models`,
                    })
                    return
                }

                const { data, errors } = await model.list({
                    filter: {
                        code: { eq: selectedNode.contentCode },
                        country: { eq: challenge.country },
                    },
                    limit: 1000,
                })

                if (errors?.length) {
                    console.error('Content fetch errors:', errors)
                    setSelectedContent({
                        error: errors.map((e: any) => e.message).join(', '),
                    })
                    return
                }

                setSelectedContent(data?.[0] || null)
            } catch (err) {
                console.error('Selected content fetch error:', err)
                setSelectedContent({
                    error: err instanceof Error ? err.message : String(err),
                })
            } finally {
                setContentLoading(false)
            }
        }

        fetchContent()
    }, [selectedNode, challenge?.country])

    const reachableNodeIds = useMemo(() => {
        if (!challenge?.startNodeId || nodes.length === 0) return new Set<string>()

        const nodeMap = new Map(nodes.map((node) => [node.id, node]))
        const visited = new Set<string>()
        const queue: Array<string> = [challenge.startNodeId]

        while (queue.length > 0) {
            const nodeId = queue.shift()
            if (!nodeId || visited.has(nodeId)) continue

            visited.add(nodeId)

            const node = nodeMap.get(nodeId)
            if (!node) continue

            const transitions = safeJsonParse<NodeTransitions>(node.transitions, [])
            for (const transition of transitions) {
                if (
                    transition?.targetNodeId &&
                    !visited.has(String(transition.targetNodeId))
                ) {
                    queue.push(String(transition.targetNodeId))
                }
            }
        }

        return visited
    }, [challenge?.startNodeId, nodes])

    const missingReferencedNodeIds = useMemo(() => {
        const nodeIds = new Set(nodes.map((n) => n.id))
        const missing = new Set<string>()

        for (const node of nodes) {
            const transitions = safeJsonParse<NodeTransitions>(node.transitions, [])
            for (const transition of transitions) {
                const targetId = transition?.targetNodeId
                if (targetId && !nodeIds.has(String(targetId))) {
                    missing.add(String(targetId))
                }
            }
        }

        return Array.from(missing)
    }, [nodes])

    if (loading) return <div className="p-6">Loading preview...</div>
    if (!challenge) return <div className="p-6">Challenge not found</div>

    return (
        <div className="p-6 max-w-7xl mx-auto">
            <div className="mb-6">
                <h1 className="text-3xl font-bold mb-2">Preview: {challenge.title}</h1>
                <div className="text-sm text-gray-600 space-y-1">
                    <p>
                        <strong>ID:</strong> {challenge.id}
                    </p>
                    <p>
                        <strong>Country:</strong> {challenge.country || 'N/A'}
                    </p>
                    <p>
                        <strong>Category:</strong> {challenge.category || 'N/A'}
                    </p>
                    <p>
                        <strong>StartNodeId:</strong> {challenge.startNodeId || 'None'}
                    </p>
                    <p>
                        <strong>Total nodes loaded:</strong> {nodes.length}
                    </p>
                    <p>
                        <strong>Reachable from start:</strong> {reachableNodeIds.size}
                    </p>
                </div>
            </div>

            {missingReferencedNodeIds.length > 0 && (
                <div className="mb-6 rounded border border-yellow-300 bg-yellow-50 p-4">
                    <h2 className="font-semibold mb-2">Missing referenced node IDs</h2>
                    <ul className="list-disc pl-5 text-sm">
                        {missingReferencedNodeIds.map((missingId) => (
                            <li key={missingId}>{missingId}</li>
                        ))}
                    </ul>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-[420px_1fr] gap-6">
                <div className="border rounded-lg overflow-hidden bg-white">
                    <div className="px-4 py-3 border-b bg-gray-50 font-semibold">
                        Challenge Nodes
                    </div>
                    <div className="max-h-[75vh] overflow-y-auto">
                        {nodes.map((node) => {
                            const isStart = node.id === challenge.startNodeId
                            const isSelected = node.id === selectedNodeId
                            const isReachable = reachableNodeIds.has(node.id)

                            return (
                                <button
                                    key={node.id}
                                    type="button"
                                    onClick={() => setSelectedNodeId(node.id)}
                                    className={`w-full text-left px-4 py-3 border-b hover:bg-gray-50 transition ${isSelected ? 'bg-blue-50' : ''
                                        }`}
                                >
                                    <div className="flex flex-wrap items-center gap-2 mb-1">
                                        <span className="font-semibold">{node.type}</span>
                                        {isStart && (
                                            <span className="text-xs font-bold uppercase bg-purple-100 text-purple-700 px-2 py-0.5 rounded">
                                                Start
                                            </span>
                                        )}
                                        {isReachable && (
                                            <span className="text-xs font-bold uppercase bg-green-100 text-green-700 px-2 py-0.5 rounded">
                                                Reachable
                                            </span>
                                        )}
                                    </div>

                                    <div className="text-xs text-gray-600 break-all">
                                        <div>ID: {node.id}</div>
                                        <div>ContentCode: {node.contentCode || '—'}</div>
                                        <div>PreviousNodeId: {node.previousNodeId || '—'}</div>
                                    </div>
                                </button>
                            )
                        })}
                    </div>
                </div>

                <div className="space-y-6 min-w-0">
                    <div className="border rounded-lg bg-white overflow-hidden">
                        <div className="px-4 py-3 border-b bg-gray-50 font-semibold">
                            Selected Node
                        </div>
                        <div className="p-4 min-w-0">
                            {selectedNode ? (
                                <div className="space-y-3 text-sm min-w-0">
                                    <p>
                                        <strong>Type:</strong> {selectedNode.type}
                                    </p>
                                    <p>
                                        <strong>ID:</strong> {selectedNode.id}
                                    </p>
                                    <p>
                                        <strong>ContentCode:</strong> {selectedNode.contentCode || '—'}
                                    </p>
                                    <p>
                                        <strong>ChallengeId:</strong> {selectedNode.challengeId || '—'}
                                    </p>
                                    <p>
                                        <strong>PreviousNodeId:</strong>{' '}
                                        {selectedNode.previousNodeId || '—'}
                                    </p>

                                    <div className="min-w-0">
                                        <strong>Transitions:</strong>
                                        <pre className="mt-2 max-w-full overflow-auto rounded bg-gray-100 p-3 text-xs whitespace-pre-wrap break-all">
                                            {selectedNode.transitions || '[]'}
                                        </pre>
                                    </div>
                                </div>
                            ) : (
                                <p>No node selected</p>
                            )}
                        </div>
                    </div>

                    <div className="border rounded-lg bg-white overflow-hidden min-w-0">
                        <div className="px-4 py-3 border-b bg-gray-50 flex items-center justify-between gap-4 min-w-0">
                            <div className="font-semibold min-w-0">Selected Node Display</div>
                            <div className="flex gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setViewMode('content')}
                                    className={`px-3 py-1.5 rounded text-sm border ${viewMode === 'content'
                                        ? 'bg-blue-50 border-blue-300 text-blue-700'
                                        : 'bg-white border-gray-300 text-gray-700'
                                        }`}
                                >
                                    Underlying Content
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setViewMode('preview')}
                                    className={`px-3 py-1.5 rounded text-sm border ${viewMode === 'preview'
                                        ? 'bg-blue-50 border-blue-300 text-blue-700'
                                        : 'bg-white border-gray-300 text-gray-700'
                                        }`}
                                >
                                    UI Preview
                                </button>
                            </div>
                        </div>

                        <div className="p-4 min-w-0">
                            {contentLoading ? (
                                <p>Loading content...</p>
                            ) : !selectedNode ? (
                                <p>Select a node to inspect content.</p>
                            ) : viewMode === 'content' ? (
                                selectedContent ? (
                                    <pre className="max-w-full overflow-auto rounded bg-gray-100 p-3 text-xs whitespace-pre-wrap break-all">
                                        {JSON.stringify(selectedContent, null, 2)}
                                    </pre>
                                ) : (
                                    <p>No content found for this node.</p>
                                )
                            ) : (
                                <NodeUiPreview
                                    node={selectedNode}
                                    content={selectedContent}
                                    challenge={challenge}
                                    challengeHabits={challengeHabits}
                                    stakeholders={stakeholders}
                                />
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

function NodeUiPreview({
    node,
    content,
    challenge,
    challengeHabits,
    stakeholders,
}: {
    node: ChallengeNode
    content: any
    challenge: Challenge
    challengeHabits: Array<ChallengeHabit & { habit?: Habit | null }>
    stakeholders: Array<Stakeholder>
}) {
    switch (node.type) {
        case 'article':
            return <ArticlePreview node={node} content={content} />
        case 'commitment':
            return <CommitmentPreview node={node} />
        case 'diagnostic_quiz':
            return <DiagnosticPreview content={content} />
        case 'quiz':
            return <QuizPreview content={content} />
        case 'ile':
            return <IlePreview content={content} />
        case 'map':
            return (
                <MapPreview
                    node={node}
                    challenge={challenge}
                    stakeholders={stakeholders}
                />
            )
        case 'habit_selection':
            return <HabitSelectionPreview challengeHabits={challengeHabits} />
        case 'task':
            return <TaskRealisticPreview node={node} content={content} />
        default:
            return (
                <div className="rounded border border-dashed p-6 text-sm text-gray-600">
                    No UI preview implemented yet for node type: <strong>{node.type}</strong>
                </div>
            )
    }
}

function ArticlePreview({
    node,
    content,
}: {
    node: ChallengeNode
    content: any
}) {
    const transitions = safeJsonParse<NodeTransitions>(node.transitions, [])
    const hasChoices = transitions.some((t) => t.condition?.type === 'equal')

    const parsedArticleContent = useMemo(
        () =>
            typeof content?.content === 'string'
                ? safeJsonParse<JSONContent | string>(content.content, content.content)
                : content?.content ?? null,
        [content?.content],
    )

    const [resolvedArticleContent, setResolvedArticleContent] =
        useState<JSONContent | string | null>(parsedArticleContent)
    const [articleMediaLoading, setArticleMediaLoading] = useState(false)

    useEffect(() => {
        let cancelled = false

        const resolveArticleMedia = async () => {
            if (
                !parsedArticleContent ||
                typeof parsedArticleContent === 'string' ||
                !parsedArticleContent.type
            ) {
                setResolvedArticleContent(parsedArticleContent)
                return
            }

            setArticleMediaLoading(true)
            try {
                const refreshed = await replaceMediaInRichContent(parsedArticleContent)
                if (!cancelled) {
                    setResolvedArticleContent(refreshed)
                }
            } catch (error) {
                console.error('Failed to resolve article media:', error)
                if (!cancelled) {
                    setResolvedArticleContent(parsedArticleContent)
                }
            } finally {
                if (!cancelled) {
                    setArticleMediaLoading(false)
                }
            }
        }

        resolveArticleMedia()

        return () => {
            cancelled = true
        }
    }, [parsedArticleContent])

    const nodeContent = {
        ...content,
        headerTitle: content?.headerTitle || '',
        footerButton: content?.footerButton || 'Continue',
        content: resolvedArticleContent,
    }

    const guidanceInfo = parseArticleGuidance(node.guidance)
    const topContent = guidanceInfo.newFormat?.top?.content ?? null
    const bottomContent = guidanceInfo.newFormat?.bottom?.content ?? null

    const hasBottomGuidance =
        guidanceInfo.newFormat?.bottom?.content ||
        (guidanceInfo.isLegacy && (node.guidancePosition || 'start') === 'end')

    const renderButtons = () => {
        if (hasChoices) {
            return (
                <div className="flex w-full flex-col gap-3 md:w-80">
                    {transitions
                        .filter((t) => t.condition?.type === 'equal')
                        .map((transition, index) => (
                            <Button
                                key={index}
                                type="button"
                                variant={index === 0 ? 'primary' : 'secondary'}
                                className="whitespace-normal"
                            >
                                {transition.label || `Option ${index + 1}`}
                            </Button>
                        ))}
                </div>
            )
        }

        return (
            <Button type="button" className="w-full md:w-80">
                {nodeContent.footerButton || 'Continue'}
            </Button>
        )
    }

    const renderGuidancePanel = (
        guidanceContent: JSONContent | string | null | undefined,
        includeButtons?: boolean,
    ) => {
        if (!guidanceContent || typeof guidanceContent === 'string') return null

        return (
            <div className="my-8 shadow-5 rounded-2xl w-full flex flex-col items-center gap-4 py-8 px-16">
                <div
                    className="tiptap-content"
                    dangerouslySetInnerHTML={{
                        __html: generateHTML(guidanceContent, tiptapExtensions),
                    }}
                />
                {includeButtons && renderButtons()}
            </div>
        )
    }

    const renderGuidance = (position: 'top' | 'bottom') => {
        if (guidanceInfo.isLegacy) {
            const legacyPos = node.guidancePosition || 'start'
            const showHere =
                (position === 'top' && legacyPos === 'start') ||
                (position === 'bottom' && legacyPos === 'end')

            if (!showHere || !guidanceInfo.legacy) return null

            return (
                <div className="my-8 shadow-5 rounded-2xl w-full flex flex-col items-center gap-4 py-8 px-16">
                    {guidanceInfo.legacy.h1 && (
                        <Text variant="h2" className="text-black! text-center">
                            {guidanceInfo.legacy.h1}
                        </Text>
                    )}
                    {guidanceInfo.legacy.p && (
                        <Text className="text-black! text-center">
                            {guidanceInfo.legacy.p}
                        </Text>
                    )}
                    {position === 'bottom' && renderButtons()}
                </div>
            )
        }

        if (!guidanceInfo.newFormat) return null

        if (position === 'top') {
            return renderGuidancePanel(topContent)
        }

        return renderGuidancePanel(bottomContent, true)
    }

    const articleHtml =
        nodeContent.content &&
            typeof nodeContent.content !== 'string' &&
            (nodeContent.content as JSONContent).type
            ? generateHTML(nodeContent.content as JSONContent, tiptapExtensions)
            : '<p>No content</p>'

    return (
        <div className="bg-white border rounded-xl overflow-hidden">
            <div className="border-b px-5 py-4 bg-white font-semibold">
                {nodeContent.headerTitle || ''}
            </div>

            <div className="p-5 md:pt-8">
                {renderGuidance('top')}

                {articleMediaLoading && (
                    <div className="mb-4 rounded-xl border bg-gray-50 p-4 text-sm text-gray-500">
                        Loading article media...
                    </div>
                )}

                <div
                    className="tiptap-content"
                    dangerouslySetInnerHTML={{
                        __html: articleHtml,
                    }}
                />

                {renderGuidance('bottom')}

                <div className="mt-8">
                    {!hasBottomGuidance && renderButtons()}
                </div>
            </div>
        </div>
    )
}

function CommitmentPreview({ node }: { node: ChallengeNode }) {
    const transitions = safeJsonParse<NodeTransitions>(node.transitions, [])
    const hasChoices = transitions.some((t) => t.condition?.type === 'equal')

    const guidance = (() => {
        try {
            const parsed =
                typeof node.guidance === 'string'
                    ? JSON.parse(node.guidance)
                    : node.guidance
            return parsed || {}
        } catch {
            return {}
        }
    })()

    return (
        <div className="bg-white border rounded-xl overflow-hidden">
            <div className="border-b px-5 py-4 bg-white font-semibold">
                Ready For Commitment
            </div>

            <div className="p-6 md:pt-8 max-w-[680px] mx-auto">
                <div className="flex flex-col items-center gap-10 shadow-8 rounded-2xl p-10 py-12">
                    <div className="p-8">
                        <CommitmentIcon className="size-44" />
                    </div>

                    <Text variant="h2" className="text-black! text-center">
                        {guidance.commitmentTitle || 'Commitment title'}
                    </Text>

                    <div className="bg-[#BAE5A826] py-4 px-2.5 rounded-xl">
                        <Text variant="h3-mobile" className="text-primary! text-center">
                            {guidance.commitmentText || 'Commitment text'}
                        </Text>
                    </div>

                    {hasChoices ? (
                        <div className="flex w-full gap-6">
                            {transitions
                                .filter((t) => t.condition?.type === 'equal')
                                .map((transition, index) => (
                                    <Button
                                        key={index}
                                        type="button"
                                        variant={index === 0 ? 'primary' : 'secondary'}
                                        className="whitespace-normal w-full"
                                    >
                                        {transition.label || `Option ${index + 1}`}
                                    </Button>
                                ))}
                        </div>
                    ) : (
                        <Button type="button" className="w-full md:w-80">
                            Continue
                        </Button>
                    )}
                </div>
            </div>
        </div>
    )
}

function DiagnosticPreview({ content }: { content: any }) {
    const questions = safeJsonParse<Array<any>>(content?.questions, [])
    const currentQuestion = questions[0]

    const parsedInfoSteps = safeJsonParse<Array<string>>(content?.infoSteps, [])
    const infoTitle = content?.infoTitle || 'Diagnostic'
    const infoSteps =
        parsedInfoSteps.length > 0
            ? parsedInfoSteps
            : ['Step 1', 'Step 2', 'Step 3', 'Step 4', 'Step 5']

    return (
        <div className="space-y-6 min-w-0">
            <div className="bg-white border rounded-xl overflow-hidden">
                <div className="border-b px-5 py-4 bg-white font-semibold">
                    Info Screen Preview
                </div>
                <div className="p-6">
                    <Text variant="h2" className="mb-6 text-black!">
                        {infoTitle}
                    </Text>
                    <div className="space-y-4">
                        {infoSteps.map((step: string, i: number) => (
                            <div key={i} className="flex items-center gap-4">
                                <div className="w-4 h-4 rounded-full border-2 border-green-600 bg-white" />
                                <Text>{step}</Text>
                            </div>
                        ))}
                    </div>
                    <Button type="button" className="mt-8">
                        {content?.infoStartButtonText || 'Start'}
                    </Button>
                </div>
            </div>

            <div className="bg-white border rounded-xl overflow-hidden">
                <div className="border-b px-5 py-4 bg-white font-semibold">
                    Question Screen Preview
                </div>
                <div className="p-6">
                    {currentQuestion ? (
                        <div className="space-y-5">
                            <Text variant="small" className="text-gray-500!">
                                Question 1 of 1
                            </Text>
                            <Text variant="h3" className="text-black!">
                                {currentQuestion.question}
                            </Text>
                            <div className="flex flex-col gap-3">
                                {(currentQuestion.answers || []).map((answer: any, index: number) => (
                                    <Button
                                        key={index}
                                        type="button"
                                        variant="secondary"
                                        className="justify-start text-left"
                                    >
                                        {answer.checkbox_text || answer.text || `Option ${index + 1}`}
                                    </Button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <Text>No diagnostic questions found.</Text>
                    )}
                </div>
            </div>
        </div>
    )
}

function QuizPreview({ content }: { content: any }) {
    const questions = safeJsonParse<Array<any>>(content?.questions, [])
    const passingScore = content?.passingScore || 100

    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
    const [userAnswers, setUserAnswers] = useState<
        Array<{ questionIndex: number; selectedOptionIndex: number }>
    >([])
    const [quizCompleted, setQuizCompleted] = useState(false)
    const [attempts, setAttempts] = useState<
        Array<{
            score: number
            date: string
            questionResults: Array<{
                question: string
                selectedAnswer: string
                correctAnswer: string
                isCorrect: boolean
            }>
        }>
    >([])

    const totalQuestions = questions.length
    const currentQuestion = questions[currentQuestionIndex]

    const handleSelect = (optionIndex: number) => {
        const newAnswer = {
            questionIndex: currentQuestionIndex,
            selectedOptionIndex: optionIndex,
        }

        const allAnswers = [...userAnswers, newAnswer]
        setUserAnswers(allAnswers)

        if (currentQuestionIndex < totalQuestions - 1) {
            setCurrentQuestionIndex((prev) => prev + 1)
            return
        }

        const questionResults = questions.map((question, index) => {
            const selected = allAnswers.find((a) => a.questionIndex === index)
            const selectedAnswer = question.answers?.[selected?.selectedOptionIndex ?? -1]
            const correctAnswer = question.answers?.find((a: any) => a.correct)

            return {
                question: question.question,
                selectedAnswer: selectedAnswer?.text || '—',
                correctAnswer: correctAnswer?.text || '—',
                isCorrect: !!selectedAnswer?.correct,
            }
        })

        const correctCount = questionResults.filter((r) => r.isCorrect).length
        const score =
            totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0

        setAttempts((prev) => [
            ...prev,
            {
                score,
                date: new Date().toISOString(),
                questionResults,
            },
        ])
        setQuizCompleted(true)
    }

    const handleBack = () => {
        if (currentQuestionIndex > 0) {
            setCurrentQuestionIndex((prev) => prev - 1)
            setUserAnswers((prev) => prev.slice(0, -1))
        }
    }

    const handleRetake = () => {
        setUserAnswers([])
        setCurrentQuestionIndex(0)
        setQuizCompleted(false)
    }

    const hasPassed = attempts.some((a) => a.score >= passingScore)

    const headerText = () => {
        const halfwayIndex = Math.round(totalQuestions * 0.5) - 1
        const almostIndex = Math.round(totalQuestions * 0.8) - 1

        switch (currentQuestionIndex) {
            case 0:
                return 'Good luck'
            case halfwayIndex:
                return 'Halfway there'
            case almostIndex:
                return 'Almost there'
            case totalQuestions - 1:
                return 'Final question'
            default:
                return ''
        }
    }

    if (!quizCompleted && !questions.length) {
        return (
            <div className="rounded-2xl border bg-white p-6">
                <Text>No quiz questions found.</Text>
            </div>
        )
    }

    return (
        <div className="relative overflow-hidden rounded-2xl border min-w-0">
            <div className="absolute inset-0 bg-challenge-gradient" />
            <div className="absolute inset-0 bg-white/20" />
            <div className="absolute top-0 left-0 right-0 h-2 bg-accent z-10" />

            <div className="relative z-20 min-w-0">
                {!quizCompleted ? (
                    <div className="flex items-center justify-center min-h-20 md:h-26 relative px-4">
                        {currentQuestionIndex > 0 && (
                            <button
                                type="button"
                                onClick={handleBack}
                                className="flex gap-2.5 items-center absolute top-1/2 -translate-y-1/2 left-4"
                            >
                                <div className="bg-background rounded-full p-2 shadow-3 border">
                                    <span className="text-black text-sm">←</span>
                                </div>
                            </button>
                        )}

                        <Text
                            variant="h3-mobile"
                            className="text-black! whitespace-nowrap text-center"
                        >
                            {headerText()}
                        </Text>
                    </div>
                ) : (
                    <div className="flex items-center justify-center min-h-20 md:h-26 px-4">
                        <Text
                            variant="h3-mobile"
                            className="text-black! whitespace-nowrap text-center"
                        >
                            Results
                        </Text>
                    </div>
                )}

                {!quizCompleted && (
                    <div className="px-4 md:px-8">
                        <div
                            className="relative bg-black/10 h-2.5 rounded-full overflow-hidden"
                            role="progressbar"
                            aria-valuenow={currentQuestionIndex + 1}
                            aria-valuemin={0}
                            aria-valuemax={totalQuestions}
                        >
                            <div
                                className="absolute left-0.5 top-0.5 h-1.5 bg-blue rounded-full transition-all duration-300 ease-in-out"
                                style={{
                                    width: `calc(${Math.min(
                                        Math.max(((currentQuestionIndex + 1) / totalQuestions) * 100, 0),
                                        100,
                                    )}% - 4px)`,
                                }}
                            />
                        </div>
                    </div>
                )}

                <div className="px-2.5 md:px-6 py-8 flex justify-center min-w-0">
                    {!quizCompleted ? (
                        <ContainedQuizQuestionCard
                            key={currentQuestionIndex}
                            currentQuestion={currentQuestionIndex + 1}
                            totalQuestions={totalQuestions}
                            questionText={currentQuestion.question}
                            options={(currentQuestion.answers || []).map((a: any) => a.text)}
                            onSelect={handleSelect}
                            onBack={handleBack}
                        />
                    ) : (
                        <ContainedQuizResultsCard
                            attempts={attempts}
                            passed={hasPassed}
                            onRetake={handleRetake}
                        />
                    )}
                </div>
            </div>
        </div>
    )
}

function ContainedQuizQuestionCard({
    currentQuestion,
    totalQuestions,
    questionText,
    options,
    onSelect,
    onBack,
}: {
    currentQuestion: number
    totalQuestions: number
    questionText?: string
    options?: Array<string>
    onSelect: (selected: number) => void
    onBack?: () => void
}) {
    const [selectedIndex, setSelectedIndex] = useState<number | null>(null)

    return (
        <div className="relative pt-11 w-full max-w-[720px] min-w-0">
            <div className="w-full absolute top-0 h-full bg-black/10 rounded-2xl pl-9 pt-3 -z-10">
                <Text variant="ui-label" className="text-black!">
                    Question {currentQuestion} of {totalQuestions}
                </Text>
            </div>

            <div className="bg-white rounded-2xl px-6 md:px-9 pt-10 pb-8 shadow-5 min-w-0">
                <Text variant="h4" className="text-black! mb-6">
                    {questionText}
                </Text>

                <div className="flex flex-col gap-3 mb-8">
                    {options?.map((option, i) => (
                        <label
                            key={i}
                            className={`flex items-center justify-between w-full px-4 py-3 border rounded-[10px] cursor-pointer ${selectedIndex === i
                                ? 'border-primary bg-primary/10'
                                : 'bg-white'
                                }`}
                        >
                            <Text variant="ui-label" className="text-black!">
                                {option}
                            </Text>
                            <input
                                type="radio"
                                name={`q${currentQuestion}`}
                                checked={selectedIndex === i}
                                onChange={() => setSelectedIndex(i)}
                                className="ml-4 min-w-5 aspect-square accent-primary"
                            />
                        </label>
                    ))}
                </div>

                <div className="flex gap-4 md:gap-6 flex-wrap">
                    {currentQuestion > 1 && (
                        <Button onClick={onBack} variant="secondary" type="button">
                            Back
                        </Button>
                    )}
                    <Button
                        type="button"
                        onClick={() => selectedIndex !== null && onSelect(selectedIndex)}
                        disabled={selectedIndex === null}
                    >
                        {currentQuestion === totalQuestions ? 'Submit' : 'Next'}
                    </Button>
                </div>
            </div>
        </div>
    )
}

function ContainedQuizResultsCard({
    attempts,
    passed,
    onRetake,
}: {
    attempts: Array<{
        score: number
        date: string
        questionResults: Array<{
            question: string
            selectedAnswer: string
            correctAnswer: string
            isCorrect: boolean
        }>
    }>
    passed: boolean
    onRetake: () => void
}) {
    const latestAttempt = attempts[attempts.length - 1]

    return (
        <div className="py-5 px-4 shadow-5 rounded-[10px] bg-white flex flex-col items-center w-full max-w-[480px]">
            <div className="w-12 h-12 mb-2.5 rounded-full bg-primary/10 flex items-center justify-center">
                <Text className="text-primary! font-bold!">?</Text>
            </div>

            <Text variant="h4" mobileVariant="h3" className="text-black!">
                {passed ? 'Grade A' : 'Try again'}
            </Text>

            <div className="bg-super-light-grey rounded-[10px] px-2 py-3 flex flex-col gap-1 w-full my-6">
                {attempts.map((attempt, index) => (
                    <div
                        key={index}
                        className={`${attempt.score === Math.max(...attempts.map((a) => a.score))
                            ? 'border-orange bg-orange/5'
                            : 'bg-white'
                            } flex flex-col items-center box-border py-3 px-2.5 border rounded-[10px]`}
                    >
                        <div className="flex justify-between items-center w-full">
                            <Text variant="small" className="text-black! flex-1 text-left">
                                Attempt {index + 1}
                            </Text>
                            <Text variant="small" className="text-black! flex-1 text-center">
                                {attempt.score}%
                            </Text>
                            <Text variant="small" className="text-black! flex-1 text-right">
                                {new Date(attempt.date).toLocaleDateString('lv-LV')}
                            </Text>
                        </div>
                    </div>
                ))}
            </div>

            {latestAttempt?.questionResults?.length > 0 && (
                <div className="w-full mb-6 space-y-3">
                    {latestAttempt.questionResults.map((result, index) => (
                        <div key={index} className="rounded-xl border p-3">
                            <Text variant="small" className="text-black! font-bold! mb-1" as="div">
                                {result.question}
                            </Text>
                            <Text variant="small" as="div">
                                Your answer: {result.selectedAnswer}
                            </Text>
                            {!result.isCorrect && (
                                <Text variant="small" className="text-red-600!" as="div">
                                    Correct answer: {result.correctAnswer}
                                </Text>
                            )}
                        </div>
                    ))}
                </div>
            )}

            <div className="flex gap-6 md:gap-8 w-full">
                <Button variant="secondary" onClick={onRetake} type="button">
                    Retake quiz
                </Button>
                <Button type="button" disabled={!passed}>
                    Continue
                </Button>
            </div>
        </div>
    )
}

function IlePreview({ content }: { content: any }) {
    return (
        <div className="bg-white border rounded-xl overflow-hidden">
            <div className="border-b px-5 py-4 bg-white font-semibold">
                {content?.headerTitle || 'Interactive Learning'}
            </div>

            <div className="p-6 space-y-4">
                <div className="w-full aspect-square bg-gray-100 border rounded-lg overflow-hidden">
                    {content?.iframeUrl ? (
                        <iframe
                            className="w-full h-full"
                            src={content.iframeUrl}
                            title="ILE Preview"
                        />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-sm text-gray-500">
                            No iframeUrl found
                        </div>
                    )}
                </div>

                <Button type="button">
                    {content?.footerButton || 'Continue'}
                </Button>
            </div>
        </div>
    )
}

function MapPreview({
    node,
    challenge,
    stakeholders,
}: {
    node: ChallengeNode
    challenge: Challenge
    stakeholders: Array<Stakeholder>
}) {
    const guidance = node.guidance
        ? typeof node.guidance === 'string'
            ? safeJsonParse<Record<string, any>>(node.guidance, {})
            : node.guidance
        : {}

    const categoryStakeholders = stakeholders.filter(
        (st) => st.category === challenge.category,
    )

    return (
        <div className="bg-white border rounded-xl overflow-hidden">
            <div className="border-b px-5 py-4 bg-white font-semibold">Map Preview</div>

            <div className="p-6 space-y-6">
                <div className="w-full aspect-video bg-gray-100 border rounded-lg flex items-center justify-center text-sm text-gray-500">
                    Map placeholder
                </div>

                <div>
                    <Text variant="h4" className="mb-2 text-black!">
                        Points of interest
                    </Text>
                    <div className="space-y-3">
                        {categoryStakeholders.length > 0 ? (
                            categoryStakeholders.slice(0, 6).map((st, index) => (
                                <div key={st.id} className="flex items-start gap-3">
                                    <div className="w-6 h-6 rounded-full bg-primary text-white text-xs flex items-center justify-center mt-0.5">
                                        {index + 1}
                                    </div>
                                    <div>
                                        <Text className="text-black! font-bold!">{st.name}</Text>
                                        <Text variant="secondary-small">{st.description}</Text>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <Text>No stakeholders found for category {challenge.category}.</Text>
                        )}
                    </div>
                </div>

                <div className="rounded-lg bg-gray-50 p-4 border">
                    <Text variant="h4" className="text-black! mb-3">
                        {guidance?.guidanceText || 'Map guidance text'}
                    </Text>
                    <Button type="button">
                        {guidance?.buttonText || 'Continue'}
                    </Button>
                </div>
            </div>
        </div>
    )
}

function HabitSelectionPreview({
    challengeHabits,
}: {
    challengeHabits: Array<ChallengeHabit & { habit?: Habit | null }>
}) {
    return (
        <div className="bg-white border rounded-xl overflow-hidden">
            <div className="border-b px-5 py-4 bg-white font-semibold">
                Habit Selection Preview
            </div>

            <div className="p-6">
                <Text className="mb-6">Select one habit to commit to.</Text>

                <div className="space-y-4">
                    {challengeHabits.length > 0 ? (
                        challengeHabits.map((ch, index) => (
                            <div
                                key={`${ch.challengeId}-${ch.habitId}-${index}`}
                                className={`w-full p-4 rounded-lg border-2 ${index === 0
                                    ? 'border-primary bg-primary/5'
                                    : 'border-gray-200 bg-white'
                                    }`}
                            >
                                <Text className="font-semibold mb-1" as="div">
                                    {ch.habit?.title || ch.habitId}
                                </Text>
                                {ch.habit?.description && (
                                    <Text variant="small" className="mb-3" as="div">
                                        {ch.habit.description}
                                    </Text>
                                )}
                                <Text variant="small" as="div">
                                    Requires {ch.requiredCompletions} completions
                                </Text>
                            </div>
                        ))
                    ) : (
                        <Text>No challenge habits found.</Text>
                    )}
                </div>

                <Button type="button" className="mt-6">
                    Confirm Selection
                </Button>
            </div>
        </div>
    )
}

function TaskRealisticPreview({
    node,
    content,
}: {
    node: ChallengeNode
    content: any
}) {
    const [expandedStepIndex, setExpandedStepIndex] = useState<number | null>(0)
    const [stepAnswers, setStepAnswers] = useState<Record<string, any>>({})
    const [resolvedSteps, setResolvedSteps] = useState<Array<TaskStepData>>([])
    const [mediaLoading, setMediaLoading] = useState(false)

    const parsedSteps = useMemo(
        () => safeJsonParse<Array<TaskStepData>>(content?.steps, []),
        [content?.steps],
    )

    const task = useMemo(
        () => ({
            headerTitle: content?.headerTitle || '',
            taskName: content?.taskName || 'Task name',
            introText: content?.introText || null,
            tutorial: !!content?.tutorial,
            steps: parsedSteps,
        }),
        [
            content?.headerTitle,
            content?.taskName,
            content?.introText,
            content?.tutorial,
            parsedSteps,
        ],
    )

    useEffect(() => {
        let cancelled = false

        const resolveTaskMedia = async () => {
            if (task.steps.length === 0) {
                setResolvedSteps([])
                return
            }

            setMediaLoading(true)
            try {
                const updated = await Promise.all(
                    task.steps.map(async (step) => {
                        const resolvedDescription =
                            typeof step.description === 'string'
                                ? step.description
                                : await replaceMediaInTaskDescription(step.description)

                        return {
                            ...step,
                            description: resolvedDescription,
                        }
                    }),
                )

                if (!cancelled) {
                    setResolvedSteps(updated)
                }
            } catch (error) {
                console.error('Failed to resolve task media:', error)
                if (!cancelled) {
                    setResolvedSteps(task.steps)
                }
            } finally {
                if (!cancelled) {
                    setMediaLoading(false)
                }
            }
        }

        resolveTaskMedia()

        return () => {
            cancelled = true
        }
    }, [task.steps])

    const steps = resolvedSteps.length > 0 ? resolvedSteps : task.steps
    const totalSteps = steps.length
    const answeredStepsCount = Object.keys(stepAnswers).length
    const allStepsAnswered = answeredStepsCount === totalSteps && totalSteps > 0

    const firstUnansweredIndex = steps.findIndex(
        (_, idx) => stepAnswers[idx.toString()] === undefined,
    )
    const currentStepIndex =
        firstUnansweredIndex === -1 ? steps.length : firstUnansweredIndex

    const handleStepAnswer = (stepIndex: number, value: any) => {
        const updated = { ...stepAnswers, [stepIndex.toString()]: value }
        setStepAnswers(updated)
        setExpandedStepIndex(stepIndex + 1)
    }

    return (
        <div className="relative flex flex-col min-w-0">
            <div className="-z-10 absolute inset-0 bg-white/20 border-x max-md:hidden" />

            <div className="border-b bg-white min-h-20 md:h-26 flex items-center justify-center px-4">
                <Text variant="h3-mobile" className="text-black!">
                    {task.headerTitle || ''}
                </Text>
            </div>

            <div className="flex flex-col items-center px-2.5 py-8 md:py-16">
                {task.introText && (
                    <Text className="text-center mb-8">{task.introText}</Text>
                )}

                <div className="rounded-2xl border bg-white p-4 pt-8 shadow-5 w-full max-w-[480px]">
                    <Text
                        variant="h4"
                        mobileVariant="h3"
                        className="mb-6 pb-6 border-b text-center text-black!"
                    >
                        {task.taskName}
                    </Text>

                    {!task.tutorial && (
                        <div>
                            <div className="flex justify-between items-center mb-6">
                                <Text variant="small">Task progress</Text>
                                <Text variant="ui-label" className="text-black!">
                                    {answeredStepsCount}/{totalSteps} steps completed
                                </Text>
                            </div>

                            <div className="flex justify-between gap-6">
                                {steps.map((_, i) => (
                                    <div
                                        key={i}
                                        className={`${stepAnswers[i.toString()] !== undefined
                                            ? 'bg-accent'
                                            : 'bg-border'
                                            } h-1 w-full rounded-full`}
                                    />
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="mt-8 space-y-3">
                        {mediaLoading && (
                            <div className="rounded-xl border bg-gray-50 p-4 text-sm text-gray-500">
                                Loading task media...
                            </div>
                        )}

                        {steps.map((step, i) => {
                            const canExpand = task.tutorial ? true : i <= currentStepIndex
                            const isExpanded = task.tutorial ? true : expandedStepIndex === i

                            return (
                                <TaskPreviewStep
                                    key={i}
                                    step={step}
                                    index={i}
                                    currentAnswer={stepAnswers[i.toString()]}
                                    canExpand={canExpand}
                                    isExpanded={isExpanded}
                                    onToggleExpand={() =>
                                        setExpandedStepIndex(expandedStepIndex === i ? null : i)
                                    }
                                    onAnswer={handleStepAnswer}
                                    isTutorial={task.tutorial}
                                />
                            )
                        })}
                    </div>

                    {((allStepsAnswered && !task.tutorial) || task.tutorial) && (
                        <Button className="w-full mt-6" type="button">
                            {task.tutorial ? 'Check Habit Tracker' : 'Complete Task'}
                        </Button>
                    )}
                </div>
            </div>
        </div>
    )
}

function TaskPreviewStep({
    step,
    index,
    currentAnswer,
    onAnswer,
    canExpand,
    isExpanded,
    onToggleExpand,
    isTutorial,
}: {
    step: TaskStepData
    index: number
    currentAnswer: any
    onAnswer: (stepIndex: number, value: any) => void
    canExpand: boolean
    isExpanded: boolean
    onToggleExpand: () => void
    isTutorial: boolean
}) {
    const hasAnswer = currentAnswer !== undefined
    const [selectedOptionIndex, setSelectedOptionIndex] = useState<number | null>(
        typeof currentAnswer === 'number' ? currentAnswer : null,
    )
    const [textInputValue, setTextInputValue] = useState(
        typeof currentAnswer === 'string' ? currentAnswer : '',
    )
    const showContent = isTutorial ? true : isExpanded

    const handleComplete = () => {
        if (step.submission.type === 'options') {
            onAnswer(index, selectedOptionIndex)
            return
        }
        if (step.submission.type === 'text_input') {
            onAnswer(index, textInputValue)
            return
        }
        if (step.submission.type === 'text_and_image') {
            onAnswer(index, { text: textInputValue, imagePath: 'preview-image' })
            return
        }
        if (step.submission.type === 'image_upload') {
            onAnswer(index, 'preview-image')
            return
        }
        onAnswer(index, true)
    }

    return (
        <div className="flex flex-col p-4 bg-super-light-grey rounded-md">
            {!isTutorial && (
                <div
                    className={`flex items-center justify-between ${canExpand
                        ? 'cursor-pointer'
                        : 'pointer-events-none cursor-not-allowed opacity-60'
                        }`}
                    onClick={onToggleExpand}
                >
                    <Text
                        variant="ui-label"
                        className={hasAnswer ? 'text-grey!' : 'text-primary!'}
                    >
                        Step {index + 1}
                    </Text>
                    <div
                        className={`w-5 h-5 rounded-full border flex items-center justify-center ${hasAnswer ? 'border-secondary bg-secondary/10' : 'border-gray-300'
                            }`}
                    >
                        {hasAnswer ? '✓' : ''}
                    </div>
                </div>
            )}

            {showContent && (
                <>
                    <div className="mt-4">
                        {typeof step.description === 'string' ? (
                            <Text className="text-black! whitespace-pre-line">
                                {step.description}
                            </Text>
                        ) : (
                            <TaskRichContentPreview content={step.description} />
                        )}
                    </div>

                    {step.submission.type === 'text_input' && (
                        <div className="mt-4">
                            <input
                                type="text"
                                placeholder={step.submission.placeholder}
                                className="w-full border rounded p-2"
                                value={textInputValue}
                                onChange={(e) => setTextInputValue(e.target.value)}
                            />
                        </div>
                    )}

                    {step.submission.type === 'options' && (
                        <div className="mt-4 flex flex-col gap-2">
                            {step.submission.options?.map((opt, idx) => (
                                <label
                                    key={idx}
                                    className="flex items-center gap-2 cursor-pointer"
                                >
                                    <input
                                        type="radio"
                                        checked={selectedOptionIndex === idx}
                                        onChange={() => setSelectedOptionIndex(idx)}
                                    />
                                    <Text>{opt.checkboxText ?? opt.checkbox_text}</Text>
                                </label>
                            ))}
                        </div>
                    )}

                    {(step.submission.type === 'image_upload' ||
                        step.submission.type === 'text_and_image') && (
                            <div className="mt-4">
                                <div className="border rounded p-3 text-sm text-gray-500 bg-white">
                                    Image upload placeholder
                                </div>
                            </div>
                        )}

                    {!isTutorial &&
                        (step.submission.type === 'image_upload' ? (
                            <div className="flex gap-2 mt-5">
                                <Button type="button" variant="outline">
                                    {step.submission.buttonText ??
                                        step.submission.button_text ??
                                        'Upload image'}
                                </Button>
                                <Button type="button" onClick={handleComplete}>
                                    Continue
                                </Button>
                            </div>
                        ) : step.submission.type === 'text_and_image' ? (
                            <div className="flex gap-2 mt-5">
                                <Button type="button" variant="outline">
                                    Upload image
                                </Button>
                                <Button type="button" onClick={handleComplete}>
                                    {step.submission.buttonText ??
                                        step.submission.button_text ??
                                        'Submit'}
                                </Button>
                            </div>
                        ) : (
                            <Button
                                type="button"
                                className="w-fit mt-5"
                                onClick={handleComplete}
                            >
                                {step.submission.buttonText ??
                                    step.submission.button_text ??
                                    'Continue'}
                            </Button>
                        ))}
                </>
            )}
        </div>
    )
}

function TaskRichContentPreview({ content }: { content: JSONContent }) {
    return (
        <div className="space-y-4">
            {content.content?.map((node, index) => (
                <TaskRichNode key={index} node={node} />
            ))}
        </div>
    )
}

function TaskRichNode({ node }: { node: JSONContent }) {
    if (node.type === 'paragraph') {
        const text = collectNodeText(node)
        if (!text.trim()) return <div className="h-2" />
        return <Text className="text-black! whitespace-pre-line">{text}</Text>
    }

    if (node.type === 'heading') {
        const text = collectNodeText(node)
        return (
            <Text variant="h4" className="text-black!">
                {text}
            </Text>
        )
    }

    if (node.type === 'image') {
        const src = typeof node.attrs?.src === 'string' ? node.attrs.src : ''
        const alt = typeof node.attrs?.alt === 'string' ? node.attrs.alt : 'Task image'
        return src ? (
            <img
                src={src}
                alt={alt}
                className="w-full rounded-md border"
            />
        ) : null
    }

    if (node.type === 'video') {
        const src = typeof node.attrs?.src === 'string' ? node.attrs.src : ''
        return src ? (
            <video controls className="w-full rounded-md border" src={src}>
                Your browser does not support the video tag.
            </video>
        ) : null
    }

    if (node.type === 'bulletList') {
        return (
            <ul className="list-disc pl-6 space-y-2">
                {node.content?.map((item, index) => (
                    <li key={index}>
                        <Text className="text-black!">{collectNodeText(item)}</Text>
                    </li>
                ))}
            </ul>
        )
    }

    if (node.type === 'orderedList') {
        return (
            <ol className="list-decimal pl-6 space-y-2">
                {node.content?.map((item, index) => (
                    <li key={index}>
                        <Text className="text-black!">{collectNodeText(item)}</Text>
                    </li>
                ))}
            </ol>
        )
    }

    try {
        return (
            <div
                className="tiptap-content"
                dangerouslySetInnerHTML={{
                    __html: generateHTML(
                        { type: 'doc', content: [node] } as JSONContent,
                        tiptapExtensions,
                    ),
                }}
            />
        )
    } catch {
        return null
    }
}

function parseArticleGuidance(raw: unknown): {
    isLegacy: boolean
    legacy?: { h1?: string; p?: string }
    legacyPosition?: string
    newFormat?: {
        top?: { content?: JSONContent | string | null }
        bottom?: { content?: JSONContent | string | null }
    }
} {
    const parsed = safeJsonParse<Record<string, any>>(raw, {})
    if (!parsed || Object.keys(parsed).length === 0) {
        return { isLegacy: false }
    }
    if (parsed.top || parsed.bottom) {
        return { isLegacy: false, newFormat: parsed as any }
    }
    if (parsed.h1 || parsed.p) {
        return { isLegacy: true, legacy: { h1: parsed.h1, p: parsed.p } }
    }
    return { isLegacy: false }
}