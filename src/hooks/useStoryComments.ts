import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMatches } from '@tanstack/react-router'

import type { Schema } from 'amplify/data/resource'
import { amplifyClient } from '@/utils/amplifyClient'

type StoryComment = Schema['StoryComment']['type']

interface UseStoryCommentsProps {
    storyId?: string
    enabled?: boolean
}

export function useStoryComments({
    storyId,
    enabled = true,
}: UseStoryCommentsProps) {
    const queryClient = useQueryClient()
    const matches = useMatches()
    const context = matches[0].context

    const queryKey = ['story-comments', storyId]

    const language =
        context.userCountry === 'lv'
            ? 'LV'
            : context.userCountry === 'de'
                ? 'DE'
                : context.userCountry === 'no'
                    ? 'NO'
                    : 'EN'

    const commentsQuery = useQuery({
        queryKey,
        enabled: enabled && !!storyId,
        queryFn: async () => {
            if (!storyId) return []

            const { data, errors } = await amplifyClient.models.StoryComment.list({
                filter: {
                    storyId: { eq: storyId },
                    status: { eq: 'APPROVED' },
                },
            })

            if (errors?.length) {
                throw new Error(errors[0].message)
            }

            return data.sort((a, b) =>
                (a.createdAt || '').localeCompare(b.createdAt || ''),
            )
        },
    })



    const createReaction = useMutation({
        mutationFn: async ({
            reaction,
            parentCommentId,
        }: {
            reaction: 'LIKE' | 'LOVE' | 'INSIGHTFUL' | 'TRIED_IT' | 'THANKS'
            parentCommentId?: string
        }) => {
            if (!storyId) throw new Error('Missing storyId')

            return amplifyClient.models.StoryComment.create({
                storyId,
                userId: context.userId,
                parentCommentId,
                type: 'REACTION',
                reaction,
                language,
                status: 'APPROVED',
                createdAt: new Date().toISOString(),
            })
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey })
        },
    })

    const createGuidedComment = useMutation({
        mutationFn: async ({
            presetKey,
            parentCommentId,
        }: {
            presetKey: string
            parentCommentId?: string
        }) => {
            if (!storyId) throw new Error('Missing storyId')

            return amplifyClient.models.StoryComment.create({
                storyId,
                userId: context.userId,
                parentCommentId,
                type: 'GUIDED',
                presetKey,
                language,
                status: 'APPROVED',
                createdAt: new Date().toISOString(),
            })
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey })
        },
    })

    return {
        ...commentsQuery,
        createReaction: createReaction.mutate,
        createGuidedComment: createGuidedComment.mutate,
        isCreatingReaction: createReaction.isPending,
        isCreatingGuidedComment: createGuidedComment.isPending,
    }
}