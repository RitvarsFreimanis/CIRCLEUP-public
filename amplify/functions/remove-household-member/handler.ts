import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'

import type { Schema } from '../../data/resource'

// @ts-ignore
import { env } from '$amplify/env/remove-household-member'

const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env)
Amplify.configure(resourceConfig, libraryOptions)

const client = generateClient<Schema>()
const models = client.models as any

export const handler = async (event: any) => {
  const { memberId, householdId } = event.arguments
  const requesterId = event.identity.sub

  try {
    // Get the requester's profile
    const { data: requester, errors: requesterErrors } =
      await models.UserProfile.get({ id: requesterId })

    if (requesterErrors || !requester) {
      return {
        success: false,
        error: 'Requester profile not found',
      }
    }

    // Get the member to be removed
    const { data: member, errors: memberErrors } =
      await models.UserProfile.get({ id: memberId })

    if (memberErrors || !member) {
      return {
        success: false,
        error: 'Member not found',
      }
    }

    // Verify member is in the specified household
    if (member.householdId !== householdId) {
      return {
        success: false,
        error: 'Member is not in the specified household',
      }
    }

    // Authorization check:
    // - User can always remove themselves
    // - User can remove others only if they're in the same household
    if (memberId !== requesterId && requester.householdId !== householdId) {
      return {
        success: false,
        error: 'Not authorized to remove this member',
      }
    }

    // Check if this is the last member in the household
    const { data: household, errors: householdErrors } =
      await models.Household.get({ id: householdId })

    if (householdErrors || !household) {
      return {
        success: false,
        error: 'Household not found',
      }
    }

    const { data: householdMembers } = await household.members()
    const isLastMember = householdMembers.length === 1

    // Remove the member from the household
    const updateData: { id: string; householdId: null } = {
      id: memberId,
      householdId: null,
    }

    const { errors: updateErrors } = await models.UserProfile.update(
      updateData as any,
    )

    if (updateErrors) {
      console.error('Failed to remove member:', updateErrors)
      return {
        success: false,
        error: 'Failed to remove member from household',
      }
    }

    // If this was the last member, delete the household and all related data
    if (isLastMember) {
      // Delete all smartbins associated with the household
      const { data: smartBins } = await household.smartBins()
      if (smartBins && smartBins.length > 0) {
        await Promise.all(
          (smartBins as any[]).map((bin: any) => models.SmartBin.delete({ id: bin.id })),
        )
      }

      // Delete the household
      const { errors: deleteErrors } = await models.Household.delete({
        id: householdId,
      })

      if (deleteErrors) {
        console.error('Failed to delete household:', deleteErrors)
      }
    }

    return {
      success: true,
      error: null,
    }
  } catch (error) {
    console.error('Remove household member error:', error)
    return {
      success: false,
      error: (error as Error).message || 'Unknown error',
    }
  }
}
