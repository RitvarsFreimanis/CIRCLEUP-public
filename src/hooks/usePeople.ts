import { useQuery } from '@tanstack/react-query'

import type { Schema } from 'amplify/data/resource'

import { amplifyClient } from '@/utils/amplifyClient'

type UserProfile = Schema['UserProfile']['type']

interface UsePeopleParams {
    country?: string | null
    currentUserId?: string | null
    interests?: (string | null)[] | null
    themes?: (string | null)[] | null
    limit?: number
}

function countMatches(
    personValues?: (string | null)[] | null,
    currentUserValues?: (string | null)[] | null
) {
    if (!personValues?.length || !currentUserValues?.length) return 0

    const currentUserSet = new Set(
        currentUserValues.filter(Boolean).map((value) => value!.toLowerCase())
    )

    return personValues.filter(
        (value) => value && currentUserSet.has(value.toLowerCase())
    ).length
}

function scorePerson(
    person: UserProfile,
    params: Required<Pick<UsePeopleParams, 'interests' | 'themes'>> & {
        country?: string | null
    }
) {
    const countryScore = person.country === params.country ? 1000 : 0
    const interestScore = countMatches(person.interests, params.interests) * 100
    const themeScore = countMatches(person.themes, params.themes) * 50
    const activityScore = person.totalCo2Avoided || 0

    return countryScore + interestScore + themeScore + activityScore
}

export function usePeople({
    country,
    currentUserId,
    interests = [],
    themes = [],
    limit = 16,
}: UsePeopleParams) {
    return useQuery({
        queryKey: ['people', country, currentUserId, interests, themes, limit],
        enabled: true,
        queryFn: async () => {
            const result = await amplifyClient.models.UserProfile.list({
                limit: 100,
            })

            return (result.data || [])
                .filter((person) => person.id !== currentUserId)
                .sort((a, b) => {
                    return (
                        scorePerson(b, { country, interests, themes }) -
                        scorePerson(a, { country, interests, themes })
                    )
                })
                .slice(0, limit)
        },
    })
}