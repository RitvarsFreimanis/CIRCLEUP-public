export interface Invite {
  id: string
  inviteeId?: string
  inviterId: string
  resourceType: ResourceType
  resourceId: string
  inviteData?: InviteData
  accessType: AccessType
  status: 'pending' | 'accepted' | 'rejected'
  createdAt?: string
  respondedAt?: string
}

export interface InviteData {
  message?: string
}

export type ResourceType = 'group' | 'household'

export enum AccessType {
  Member = 'member',
  Admin = 'admin',
}

export interface CreateInvitePayload {
  inviterId: string
  inviteeId?: string
  resourceType: ResourceType
  resourceId: string
  accessType: AccessType
  inviteData?: InviteData
}

export interface UpdateInvitePayload {
  id: string
  status?: 'accepted' | 'rejected'
  inviteeId?: string
  respondedAt?: string
}
