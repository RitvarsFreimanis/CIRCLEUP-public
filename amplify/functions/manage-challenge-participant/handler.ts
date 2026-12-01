import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'

import type { Schema } from '../../data/resource'

// @ts-ignore
import { env } from '$amplify/env/manage-challenge-participant'

const { resourceConfig, libraryOptions } =
    await getAmplifyDataClientConfig(env)

Amplify.configure(resourceConfig, libraryOptions)

const client = generateClient<Schema>()
const models = client.models as any

export const handler = async (event: any) => {
    const { operation, ownerId, challengeId, participantId } =
        event.arguments

    const currentUserId = event.identity.sub

    try {
        const now = new Date().toISOString()

        const { data: progress } =
            await models.PublicUserChallengeProgress.get({
                userId: ownerId,
                challengeId,
            })

        if (!progress) {
            return {
                success: false,
                error: 'Challenge progress not found',
                data: null,
            }
        }

        const { data: existing } =
            await models.ChallengeParticipant.get({
                userId: ownerId,
                challengeId,
                participantId,
            })

        // --------------------------------------------------
        // REQUEST JOIN
        // --------------------------------------------------

        if (operation === 'REQUEST_JOIN') {
            if (currentUserId !== participantId) {
                return {
                    success: false,
                    error: 'You can only request for yourself',
                    data: null,
                }
            }

            if (ownerId === currentUserId) {
                return {
                    success: false,
                    error: 'Cannot join your own challenge',
                    data: null,
                }
            }

            if (existing) {
                return {
                    success: true,
                    error: null,
                    data: existing,
                }
            }

            const { data, errors } =
                await models.ChallengeParticipant.create({
                    userId: ownerId,
                    challengeId,
                    participantId: currentUserId,
                    direction: 'REQUEST',
                    status: 'pending',
                    createdAt: now,
                })

            if (errors) {
                throw new Error(JSON.stringify(errors))
            }

            return {
                success: true,
                error: null,
                data,
            }
        }

        // --------------------------------------------------
        // INVITE
        // --------------------------------------------------

        if (operation === 'INVITE') {
            if (currentUserId !== ownerId) {
                return {
                    success: false,
                    error: 'Only owner can invite',
                    data: null,
                }
            }

            if (participantId === ownerId) {
                return {
                    success: false,
                    error: 'Cannot invite yourself',
                    data: null,
                }
            }

            if (existing) {
                return {
                    success: true,
                    error: null,
                    data: existing,
                }
            }

            const { data, errors } =
                await models.ChallengeParticipant.create({
                    userId: ownerId,
                    challengeId,
                    participantId,
                    direction: 'INVITE',
                    status: 'pending',
                    createdAt: now,
                })

            if (errors) {
                throw new Error(JSON.stringify(errors))
            }

            return {
                success: true,
                error: null,
                data,
            }
        }

        // --------------------------------------------------
        // ACCEPT / REJECT
        // --------------------------------------------------

        if (!existing) {
            return {
                success: false,
                error: 'Entry not found',
                data: null,
            }
        }

        if (
            operation === 'ACCEPT' ||
            operation === 'REJECT'
        ) {
            const isOwner = currentUserId === ownerId
            const isParticipant =
                currentUserId === participantId

            const canRespondToRequest =
                existing.direction === 'REQUEST' && isOwner

            const canRespondToInvite =
                existing.direction === 'INVITE' &&
                isParticipant

            if (
                !canRespondToRequest &&
                !canRespondToInvite
            ) {
                return {
                    success: false,
                    error: 'Not allowed',
                    data: null,
                }
            }

            const { data, errors } =
                await models.ChallengeParticipant.update({
                    userId: ownerId,
                    challengeId,
                    participantId,
                    status:
                        operation === 'ACCEPT'
                            ? 'accepted'
                            : 'rejected',
                    respondedAt: now,
                })

            if (errors) {
                throw new Error(JSON.stringify(errors))
            }

            return {
                success: true,
                error: null,
                data,
            }
        }

        return {
            success: false,
            error: 'Unknown operation',
            data: null,
        }
    } catch (error) {
        console.error(
            'manageChallengeParticipant error:',
            error,
        )

        return {
            success: false,
            error:
                (error as Error).message ||
                'Unknown error',
            data: null,
        }
    }
}