import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'

import type { Schema } from '../../data/resource'

// @ts-ignore
import { env } from '$amplify/env/search-users'

const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env)
Amplify.configure(resourceConfig, libraryOptions)

const client = generateClient<Schema>()
const models = client.models as any

const normalize = (value: unknown) =>
    String(value || '').trim().toLowerCase()

const includesQuery = (value: unknown, query: string) =>
    normalize(value).includes(query)

async function listAllUsers() {
    let allUsers: Array<any> = []
    let nextToken: string | null | undefined = null

    do {
        const result: any = await models.UserProfile.list({
            limit: 100,
            nextToken,

        })
        console.log('result', result)
        if (result.errors) {
            throw new Error(JSON.stringify(result.errors))
        }

        allUsers = [...allUsers, ...(result.data || [])]
        nextToken = result.nextToken
    } while (nextToken)

    return allUsers
}

export const handler = async (event: any) => {
    const {
        query = '',
        excludeUserIds = [],
        limit = 20,
    } = event.arguments || {}

    const search = normalize(query)

    try {
        const data = await listAllUsers()


        console.log('SEARCH QUERY:', search)
        console.log('TOTAL USERS:', data.length)
        console.log(
            'FIRST USERS:',
            data.slice(0, 5).map((u: any) => ({ id: u.id, name: u.name })),
        )

        const excluded = new Set(excludeUserIds)

        const users = (data || [])
            .filter((user: any) => {
                if (!user?.id) return false
                if (excluded.has(user.id)) return false


                if (!search) return true

                return (
                    includesQuery(user.name, search) ||
                    includesQuery(user.bio, search) ||
                    includesQuery(user.country, search) ||
                    includesQuery(user.projectId, search) ||
                    (Array.isArray(user.interests) &&
                        user.interests.some((item: string) => includesQuery(item, search))) ||
                    (Array.isArray(user.themes) &&
                        user.themes.some((item: string) => includesQuery(item, search)))
                )
            })
            .slice(0, limit)
            .map((user: any) => ({
                id: user.id,
                name: user.name,
                bio: user.bio,
                country: user.country,
                profilePictureName: user.profilePictureName,
                interests: user.interests || [],
                themes: user.themes || [],
            }))

        return {
            success: true,
            error: null,
            users,
        }
    } catch (error) {
        console.error('Search users error:', error)

        return {
            success: false,
            error: (error as Error).message || 'Unknown error',
            users: [],
        }
    }
}