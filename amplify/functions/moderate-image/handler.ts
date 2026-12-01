import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'
import {
    DetectModerationLabelsCommand,
    RekognitionClient,
} from '@aws-sdk/client-rekognition'

import type { Schema } from '../../data/resource'
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3'


const REVIEW_THRESHOLD = 70
const REJECT_THRESHOLD = 90




type ModerationStatus = 'APPROVED' | 'PENDING_REVIEW' | 'AUTO_REJECTED'

type ResourceType =
    | 'Story'
    | 'UserProfile'
    | 'Group'
    | 'ChallengeGroupMessage'
    | 'ChallengeGroupEvent'

const s3 = new S3Client({ region: 'eu-west-3' })
const rekognition = new RekognitionClient({ region: 'eu-west-1' })

const { resourceConfig, libraryOptions } =
    await getAmplifyDataClientConfig(process.env as any)

Amplify.configure(resourceConfig, libraryOptions)

const client = generateClient<Schema>()
const models = client.models as any



function extractImagePathsFromTiptap(value: unknown): string[] {
    if (!value) return []

    let parsed: any = value

    try {
        if (typeof value === 'string') {
            parsed = JSON.parse(value)
        }
    } catch {
        return []
    }

    const paths: string[] = []

    function walk(node: any) {
        if (!node || typeof node !== 'object') return

        const attrs = node.attrs || {}

        const candidates = [
            attrs.src,
            attrs.title,
            attrs['data-path'],
            attrs.path,
        ].filter(Boolean)

        for (const candidate of candidates) {
            if (typeof candidate === 'string' && candidate.startsWith('content/')) {
                paths.push(candidate)
            }
        }

        if (Array.isArray(node.content)) {
            node.content.forEach(walk)
        }
    }

    walk(parsed)

    return [...new Set(paths)]
}

async function streamToUint8Array(stream: any): Promise<Uint8Array> {
    const chunks: Uint8Array[] = []

    for await (const chunk of stream) {
        chunks.push(chunk)
    }

    return Buffer.concat(chunks)
}

async function moderateS3Object(bucket: string, key: string) {
    const object = await s3.send(
        new GetObjectCommand({
            Bucket: bucket,
            Key: key,
        }),
    )

    if (!object.Body) {
        throw new Error(`Empty S3 object body: ${key}`)
    }

    const bytes = await streamToUint8Array(object.Body)

    const result = await rekognition.send(
        new DetectModerationLabelsCommand({
            Image: {
                Bytes: bytes,
            },
            MinConfidence: REVIEW_THRESHOLD,
        }),
    )

    const labels = result.ModerationLabels ?? []

    const highestConfidence = labels.reduce(
        (max, label) => Math.max(max, label.Confidence ?? 0),
        0,
    )

    let status: ModerationStatus = 'APPROVED'

    if (highestConfidence >= REJECT_THRESHOLD) {
        status = 'AUTO_REJECTED'
    } else if (highestConfidence >= REVIEW_THRESHOLD) {
        status = 'PENDING_REVIEW'
    }

    return {
        status,
        labels,
        reason:
            labels.length > 0
                ? labels
                    .map(
                        (label) =>
                            `${label.Name} (${Math.round(label.Confidence ?? 0)}%)`,
                    )
                    .join(', ')
                : null,
    }
}

function getWorstStatus(statuses: ModerationStatus[]): ModerationStatus {
    if (statuses.includes('AUTO_REJECTED')) return 'AUTO_REJECTED'
    if (statuses.includes('PENDING_REVIEW')) return 'PENDING_REVIEW'
    return 'APPROVED'
}

async function getModerationTarget(resourceType: ResourceType, resourceId: string) {
    if (resourceType === 'Story') {
        const { data, errors } = await models.Story.get({ id: resourceId })
        if (errors?.length) throw new Error(errors.map((e: any) => e.message).join(', '))
        if (!data) throw new Error('Story not found')

        const paths = (data.imageNames || [])
            .filter(Boolean)
            .map((imageName: string) => `stories/${data.id}/${imageName}`)

        return { record: data, paths }
    }

    if (resourceType === 'UserProfile') {
        const { data, errors } = await models.UserProfile.get({ id: resourceId })
        if (errors?.length) throw new Error(errors.map((e: any) => e.message).join(', '))
        if (!data) throw new Error('UserProfile not found')

        const imageName = data.profilePictureName

        if (!imageName || imageName.startsWith('content/avatars/')) {
            return { record: data, paths: [] }
        }

        return {
            record: data,
            paths: [`userdata/${data.id}/${imageName}`],
        }
    }

    if (resourceType === 'Group') {
        const { data, errors } = await models.Group.get({ id: resourceId })
        if (errors?.length) throw new Error(errors.map((e: any) => e.message).join(', '))
        if (!data) throw new Error('Group not found')

        const imageName = data.iconFileName

        return {
            record: data,
            paths: imageName ? [`groups/${data.id}/${imageName}`] : [],
        }
    }

    if (resourceType === 'ChallengeGroupMessage') {
        const { data, errors } = await models.ChallengeGroupMessage.get({
            id: resourceId,
        })
        if (errors?.length) throw new Error(errors.map((e: any) => e.message).join(', '))
        if (!data) throw new Error('ChallengeGroupMessage not found')

        return {
            record: data,
            paths: data.imagePath ? [data.imagePath] : [],
        }
    }

    if (resourceType === 'ChallengeGroupEvent') {
        const { data, errors } = await models.ChallengeGroupEvent.get({
            id: resourceId,
        })
        if (errors?.length) throw new Error(errors.map((e: any) => e.message).join(', '))
        if (!data) throw new Error('ChallengeGroupEvent not found')

        return {
            record: data,
            paths: extractImagePathsFromTiptap(data.description),
        }
    }

    throw new Error(`Unsupported resourceType: ${resourceType}`)
}

async function updateModerationResult({
    resourceType,
    resourceId,
    status,
    labels,
    reason,
    moderatedAt,
}: {
    resourceType: ResourceType
    resourceId: string
    status: ModerationStatus
    labels: unknown
    reason: string | null
    moderatedAt: string
}) {
    if (resourceType === 'Story') {
        const result = await models.Story.update({
            id: resourceId,
            imageModerationStatus: status,
            imageModerationLabels: JSON.stringify(labels),
            imageModerationReason: reason,
            imageModeratedAt: moderatedAt,
        })

        if (result.errors?.length) {
            throw new Error(
                `Story update failed: ${result.errors.map((e: any) => e.message).join(', ')}`,
            )
        }

        return
    }

    if (resourceType === 'UserProfile') {
        await models.UserProfile.update({
            id: resourceId,
            profileImageModerationStatus: status,
            profileImageModerationLabels: JSON.stringify(labels),
            profileImageModerationReason: reason,
            profileImageModeratedAt: moderatedAt,
        })
        return
    }

    if (resourceType === 'Group') {
        await models.Group.update({
            id: resourceId,
            iconModerationStatus: status,
            iconModerationLabels: JSON.stringify(labels),
            iconModerationReason: reason,
            iconModeratedAt: moderatedAt,
        })
        return
    }

    if (resourceType === 'ChallengeGroupMessage') {
        await models.ChallengeGroupMessage.update({
            id: resourceId,
            imageModerationStatus: status,
            imageModerationLabels: JSON.stringify(labels),
            imageModerationReason: reason,
            imageModeratedAt: moderatedAt,
        })
        return
    }

    if (resourceType === 'ChallengeGroupEvent') {
        await models.ChallengeGroupEvent.update({
            id: resourceId,
            imageModerationStatus: status,
            imageModerationLabels: JSON.stringify(labels),
            imageModerationReason: reason,
            imageModeratedAt: moderatedAt,
        })
    }
}

export const handler = async (event: any) => {
    console.log('moderate-image event:', JSON.stringify(event, null, 2))

    try {
        const resourceType = event.arguments?.resourceType as ResourceType | undefined
        const resourceId = event.arguments?.resourceId as string | undefined

        if (!resourceType || !resourceId) {
            return {
                success: false,
                status: null,
                reason: 'Missing resourceType or resourceId',
                labels: null,
            }
        }

        const bucket = process.env.STORAGE_BUCKET_NAME

        if (!bucket) {
            throw new Error('Missing STORAGE_BUCKET_NAME')
        }
        const target = await getModerationTarget(resourceType, resourceId)

        if (target.paths.length === 0) {
            return {
                success: true,
                status: 'APPROVED',
                reason: 'No image paths to moderate',
                labels: [],
            }
        }

        const results = await Promise.all(
            target.paths.map((path: string) => moderateS3Object(bucket, path))
        )

        const status = getWorstStatus(results.map((result) => result.status))
        const labels = results.map((result, index) => ({
            path: target.paths[index],
            labels: result.labels,
        }))

        const reason =
            results
                .map((result, index) =>
                    result.reason ? `${target.paths[index]}: ${result.reason}` : null,
                )
                .filter(Boolean)
                .join(', ') || null

        const moderatedAt = new Date().toISOString()

        await updateModerationResult({
            resourceType,
            resourceId,
            status,
            labels,
            reason,
            moderatedAt,
        })

        return {
            success: true,
            status,
            reason,
            labels,
        }
    } catch (error) {
        console.error('moderate-image failed:', error)

        return {
            success: false,
            status: null,
            reason: (error as Error).message || 'Unknown moderation error',
            labels: null,
        }
    }
}