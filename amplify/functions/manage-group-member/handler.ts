import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'

import type { Schema } from '../../data/resource'

// @ts-ignore
import { env } from '$amplify/env/manage-group-member'

const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env)
Amplify.configure(resourceConfig, libraryOptions)

const client = generateClient<Schema>()
const models = client.models as any

type Operation = 'REMOVE' | 'TRANSFER_ADMIN' | 'LEAVE' | 'DELETE'

export const handler = async (event: any) => {
  const { operation, groupId, targetUserId } = event.arguments as {
    operation: Operation
    groupId: string
    targetUserId?: string
  }
  const requesterId = event.identity.sub

  try {
    const { data: requesterMembership, errors: requesterErrors } =
      await models.GroupMember.get({
        userId: requesterId,
        groupId,
      })

    if (requesterErrors || !requesterMembership) {
      return {
        success: false,
        error: 'You are not a member of this group',
      }
    }

    const isRequesterAdmin = requesterMembership.role === 'admin'

    switch (operation) {
      case 'LEAVE': {
        const { data: allMembers } = await models.GroupMember.list({
          filter: { groupId: { eq: groupId } },
          limit: 10000000,
        })

        const totalMembers = allMembers?.length || 0

        if (totalMembers === 1) {
          const { errors: deleteErrors } =
            await models.GroupMember.delete({
              userId: requesterId,
              groupId,
            })

          if (deleteErrors) {
            return {
              success: false,
              error: 'Failed to leave group',
            }
          }

          const { errors: groupDeleteErrors } =
            await models.Group.delete({
              id: groupId,
            })

          if (groupDeleteErrors) {
            console.error('Failed to delete empty group:', groupDeleteErrors)
          }

          return { success: true, error: null }
        }

        if (isRequesterAdmin) {
          const adminCount =
            (allMembers as any[])?.filter((m: any) => m.role === 'admin').length || 0
          if (adminCount <= 1) {
            return {
              success: false,
              error:
                'You must transfer admin role before leaving. You are the only admin.',
            }
          }
        }

        const { errors: deleteErrors } = await models.GroupMember.delete(
          {
            userId: requesterId,
            groupId,
          },
        )

        if (deleteErrors) {
          return {
            success: false,
            error: 'Failed to leave group',
          }
        }

        return { success: true, error: null }
      }

      case 'REMOVE': {
        if (!isRequesterAdmin) {
          return {
            success: false,
            error: 'Only admins can remove members',
          }
        }

        if (!targetUserId) {
          return {
            success: false,
            error: 'Target user ID is required',
          }
        }

        if (targetUserId === requesterId) {
          return {
            success: false,
            error: 'Cannot remove yourself. Use LEAVE operation instead.',
          }
        }

        const { data: targetMembership } = await models.GroupMember.get({
          userId: targetUserId,
          groupId,
        })

        if (!targetMembership) {
          return {
            success: false,
            error: 'Target user is not a member of this group',
          }
        }

        if (targetMembership.role === 'admin') {
          return {
            success: false,
            error: 'Cannot remove another admin',
          }
        }

        const { errors: deleteErrors } = await models.GroupMember.delete(
          {
            userId: targetUserId,
            groupId,
          },
        )

        if (deleteErrors) {
          return {
            success: false,
            error: 'Failed to remove member',
          }
        }

        return { success: true, error: null }
      }

      case 'TRANSFER_ADMIN': {
        if (!isRequesterAdmin) {
          return {
            success: false,
            error: 'Only admins can transfer admin role',
          }
        }

        if (!targetUserId) {
          return {
            success: false,
            error: 'Target user ID is required',
          }
        }

        if (targetUserId === requesterId) {
          return {
            success: false,
            error: 'Cannot transfer admin role to yourself',
          }
        }

        const { data: targetMembership } = await models.GroupMember.get({
          userId: targetUserId,
          groupId,
        })

        if (!targetMembership) {
          return {
            success: false,
            error: 'Target user is not a member of this group',
          }
        }

        const { errors: promoteErrors } =
          await models.GroupMember.update({
            userId: targetUserId,
            groupId,
            role: 'admin',
          })

        if (promoteErrors) {
          return {
            success: false,
            error: 'Failed to promote target user to admin',
          }
        }

        const { errors: demoteErrors } = await models.GroupMember.update(
          {
            userId: requesterId,
            groupId,
            role: 'member',
          },
        )

        if (demoteErrors) {
          await models.GroupMember.update({
            userId: targetUserId,
            groupId,
            role: 'member',
          })
          return {
            success: false,
            error: 'Failed to transfer admin role',
          }
        }

        return { success: true, error: null }
      }

      case 'DELETE': {
        if (!isRequesterAdmin) {
          return {
            success: false,
            error: 'Only admins can delete groups',
          }
        }

        const { data: allMembers } = await models.GroupMember.list({
          filter: { groupId: { eq: groupId } },
          limit: 10000000,
        })

        for (const member of allMembers || []) {
          const { errors: memberDeleteErrors } =
            await models.GroupMember.delete({
              userId: member.userId,
              groupId,
            })

          if (memberDeleteErrors) {
            console.error('Failed to delete member:', memberDeleteErrors)
          }
        }

        const { data: storyGroups } = await models.StoryGroup.list({
          filter: { groupId: { eq: groupId } },
          limit: 10000000,
        })

        for (const storyGroup of storyGroups || []) {
          const { errors: storyGroupDeleteErrors } =
            await models.StoryGroup.delete({
              storyId: storyGroup.storyId,
              groupId: storyGroup.groupId,
            })

          if (storyGroupDeleteErrors) {
            console.error(
              'Failed to delete story group:',
              storyGroupDeleteErrors,
            )
          }
        }

        const { data: invites } = await models.Invite.list({
          filter: { resourceId: { eq: groupId } },
          limit: 10000000,
        })

        for (const invite of invites || []) {
          const { errors: inviteDeleteErrors } =
            await models.Invite.delete({
              id: invite.id,
            })

          if (inviteDeleteErrors) {
            console.error('Failed to delete invite:', inviteDeleteErrors)
          }
        }

        const { errors: groupDeleteErrors } = await models.Group.delete({
          id: groupId,
        })

        if (groupDeleteErrors) {
          return {
            success: false,
            error: 'Failed to delete group',
          }
        }

        return { success: true, error: null }
      }

      default:
        return {
          success: false,
          error: 'Invalid operation',
        }
    }
  } catch (error) {
    console.error('Manage group member error:', error)
    return {
      success: false,
      error: (error as Error).message || 'Unknown error',
    }
  }
}
