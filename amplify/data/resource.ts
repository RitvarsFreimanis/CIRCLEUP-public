import { a, defineData } from '@aws-amplify/backend'
import { postConfirmation } from '../auth/post-confirmation/resource'
import { startChallenge } from '../functions/start-challenge/resource'
import { progressChallenge } from '../functions/progress-challenge/resource'
import { checkInHabit } from '../functions/check-in-habit/resource'
import { removeHouseholdMember } from '../functions/remove-household-member/resource'
import { getSmartbinMetrics } from '../functions/get-smartbin-metrics/resource'
import { manageSmartbins } from '../functions/manage-smartbins/resource'
import { manageChallengeParticipant } from '../functions/manage-challenge-participant/resource'
import { getUserData } from '../functions/get-user-data/resource'
import { manageGroupMember } from '../functions/manage-group-member/resource'
import { deleteUserProfile } from '../functions/delete-user-profile/resource'
import { updateBookmarkCount } from '../functions/update-bookmark-count/resource'
import { awardBadges } from '../functions/award-badges/resource'
import { registerFCMToken } from '../functions/register-fcm-token/resource'
import { unregisterFCMToken } from '../functions/unregister-fcm-token/resource'
import { sendNotification } from '../functions/send-notification/resource'
import { sendAnnouncement } from '../functions/send-announcement/resource'
import { scheduledNotifications } from '../functions/scheduled-notifications/resource'
import type { ClientSchema } from '@aws-amplify/backend'
import { searchUsers } from '../functions/search-users/resource'
import { moderateImage } from '../functions/moderate-image/resource'
import { translateText } from '../functions/translate-text/resource'
import { habitSavings } from '../functions/habit-savings/resource'

const schema = a
  .schema({
    Challenge: a
      .model({
        country: a.string(),
        startTime: a.datetime(),
        endTime: a.datetime(),
        category: a.enum(['Food', 'Electronics', 'Textile', 'Packaging']),
        title: a.string().required(),
        adminTitle: a.string(),
        isVisible: a.boolean().default(true),
        isCommunityChallenge: a.boolean().default(false),

        startNodeId: a.id().required(),
        narrativeStages: a.json(),

        habitId: a.id(),
        habit: a.belongsTo('Habit', 'habitId'),

        habitRequiredCompletions: a.integer(),

        nodes: a.hasMany('ChallengeNode', 'challengeId'),
        challengeHabits: a.hasMany('ChallengeHabit', 'challengeId'),
        userChallengeData: a.hasMany('UserChallengeData', 'challengeId'),
        userTaskProgress: a.hasMany('UserTaskProgress', 'challengeId'),
        publicChallengeProgress: a.hasMany(
          'PublicUserChallengeProgress',
          'challengeId',
        ),
      })
      .secondaryIndexes((index) => [
        index('category'),
        index('country').sortKeys(['startTime']),
      ])
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.group('admin'),
      ]),

    ChallengeHabit: a
      .model({
        challengeId: a.id().required(),
        challenge: a.belongsTo('Challenge', 'challengeId'),

        habitId: a.id().required(),
        habit: a.belongsTo('Habit', 'habitId'),

        requiredCompletions: a.integer().required(),

        createdAt: a.datetime(),
      })
      .identifier(['challengeId', 'habitId'])
      .secondaryIndexes((index) => [index('challengeId'), index('habitId')])
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.group('admin'),
      ]),

    ChallengeNode: a
      .model({
        type: a.enum([
          'task',
          'article',
          'quiz',
          'diagnostic_quiz',
          'ile',
          'map',
          'narrative',
          'habit_selection',
          'commitment',
        ]),
        contentCode: a.string().required(),
        transitions: a.json().required(),
        guidance: a.json(),
        guidancePosition: a.enum(['start', 'end']),
        previousNodeId: a.id(),
        expectedStage: a.integer().default(0),

        challengeId: a.id().required(),
        challenge: a.belongsTo('Challenge', 'challengeId'),

        userChallengeData: a.hasMany('UserChallengeData', 'currentNodeId'),
      })
      .secondaryIndexes((index) => [index('challengeId'), index('contentCode')])
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.group('admin'),
      ]),

    FaqSection: a
      .model({
        code: a.string().required(),
        parentCode: a.string(),
        order: a.integer().default(0),
        isVisible: a.boolean().default(true),
      })
      .identifier(['code'])
      .secondaryIndexes((index) => [index('parentCode').sortKeys(['order'])])
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.group('admin'),
      ]),

    FaqSectionContent: a
      .model({
        code: a.string().required(),
        country: a.string().required(),

        title: a.string().required(),
        description: a.string(),
        content: a.json(),

        createdAt: a.datetime(),
        updatedAt: a.datetime(),
      })
      .identifier(['code', 'country'])
      .secondaryIndexes((index) => [index('country'), index('code')])
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.group('admin'),
      ]),

    // -------- comment section --------

    StoryComment: a
      .model({
        storyId: a.id().required(),
        story: a.belongsTo('Story', 'storyId'),

        userId: a.id().required(),
        user: a.belongsTo('UserProfile', 'userId'),

        parentCommentId: a.id(),
        parentComment: a.belongsTo('StoryComment', 'parentCommentId'),
        replies: a.hasMany('StoryComment', 'parentCommentId'),
        reports: a.hasMany('StoryCommentReport', 'commentId'),

        type: a.enum(['REACTION', 'GUIDED', 'FREE_TEXT']),

        // for guided comments
        presetKey: a.string(),

        // for reactions
        reaction: a.enum(['LIKE', 'LOVE', 'INSIGHTFUL', 'TRIED_IT', 'THANKS']),

        // keep nullable for now; only use later for real free text
        text: a.string(),

        language: a.enum(['LV', 'EN', 'DE', 'NO']),

        status: a.enum([
          'APPROVED',
          'PENDING',
          'HIDDEN',
          'REPORTED',
          'BLOCKED',
        ]),

        reportCount: a.integer().default(0),
        moderationReason: a.string(),

        createdAt: a.datetime(),
        updatedAt: a.datetime(),
      })
      .secondaryIndexes((index) => [
        index('storyId').sortKeys(['createdAt']),
        index('userId').sortKeys(['createdAt']),
        index('parentCommentId').sortKeys(['createdAt']),
        index('status').sortKeys(['createdAt']),
      ])
      .authorization((allow) => [
        allow.authenticated().to(['read', 'create']),
        allow.ownerDefinedIn('userId').to(['update', 'delete']),
        allow.group('admin'),
      ]),

    StoryCommentReport: a
      .model({
        commentId: a.id().required(),
        comment: a.belongsTo('StoryComment', 'commentId'),

        reporterId: a.id().required(),
        reporter: a.belongsTo('UserProfile', 'reporterId'),

        reason: a.enum([
          'SPAM',
          'OFFENSIVE',
          'HARASSMENT',
          'MISINFORMATION',
          'OTHER',
        ]),
        details: a.string(),

        createdAt: a.datetime(),
      })
      .secondaryIndexes((index) => [
        index('commentId'),
        index('reporterId').sortKeys(['createdAt']),
      ])
      .authorization((allow) => [
        allow.authenticated().to(['create']),
        allow.ownerDefinedIn('reporterId').to(['read']),
        allow.group('admin'),
      ]),

    // -------- Node content --------

    ContentArticle: a
      .model({
        code: a.string().required(),
        country: a.string().required(),
        headerTitle: a.string(),
        resourceTitle: a.string(),
        footerButton: a.string(),
        content: a.json(),
        includeInResources: a.boolean(),

        // DEPRECATED
        guidance: a.json(),
        guidancePosition: a.enum(['start', 'end']),
        mediaBlocks: a.json().required(), // OLD - media blocks format, kept for backup, delete in a week
      })
      .identifier(['code', 'country'])
      .secondaryIndexes((index) => [index('code').sortKeys(['country'])])
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.group('admin'),
      ]),

    ContentQuiz: a
      .model({
        code: a.string().required(),
        country: a.string().required(),
        headerTitle: a.string(),
        footerButton: a.string(),
        questions: a.json().required(),
        passingScore: a.integer().required(),
      })
      .identifier(['code', 'country'])
      .secondaryIndexes((index) => [index('code').sortKeys(['country'])])
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.group('admin'),
      ]),

    ContentTask: a
      .model({
        code: a.string().required(),
        country: a.string().required(),
        headerTitle: a.string(),
        footerButton: a.string(),
        taskName: a.string(),
        introText: a.string(),
        lcaDescription: a.string(),
        steps: a.json().required(),
        tutorial: a.boolean().default(false),
        userTaskProgress: a.hasMany('UserTaskProgress', [
          'taskCode',
          'taskCountry',
        ]),
      })
      .identifier(['code', 'country'])
      .secondaryIndexes((index) => [index('code').sortKeys(['country'])])
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.group('admin'),
      ]),

    PersonalTask: a
      .model({
        ownerId: a.id().required(),
        owner: a.belongsTo('UserProfile', 'ownerId'),
        taskName: a.string().required(),
        lcaDescription: a.string(),
        steps: a.json().required(),
        createdAt: a.datetime(),
        startDate: a.datetime(),
        endDate: a.datetime(),
        taskCode: a.string(),
        assignedByAdmin: a.boolean(),
        personalTaskProgress: a.hasMany(
          'PersonalTaskProgress',
          'personalTaskId',
        ),
      })
      .secondaryIndexes((index) => [index('ownerId')])
      .authorization((allow) => [
        allow.ownerDefinedIn('ownerId'),
        allow.group('admin'),
      ]),

    PersonalTaskProgress: a
      .model({
        userId: a.id().required(),
        taskUser: a.belongsTo('UserProfile', 'userId'),

        personalTaskId: a.id().required(),
        personalTask: a.belongsTo('PersonalTask', 'personalTaskId'),

        completedSteps: a.integer().default(0),
        completed: a.boolean().default(false),
        stepSubmissions: a.json(),

        startedAt: a.datetime(),
        completedAt: a.datetime(),
      })
      .identifier(['userId', 'personalTaskId'])
      .secondaryIndexes((index) => [index('userId'), index('personalTaskId')])
      .authorization((allow) => [
        allow.ownerDefinedIn('userId'),
        allow.authenticated().to(['create', 'update']),
        allow.group('admin'),
      ]),

    Note: a
      .model({
        ownerId: a.id().required(),
        owner: a.belongsTo('UserProfile', 'ownerId'),
        title: a.string().required(),
        content: a.string().required(),
        createdAt: a.datetime(),
        updatedAt: a.datetime(),
      })
      .secondaryIndexes((index) => [index('ownerId')])
      .authorization((allow) => [
        allow.ownerDefinedIn('ownerId'),
        allow.group('admin'),
      ]),

    ContentDiagnosticQuiz: a
      .model({
        code: a.string().required(),
        country: a.string().required(),
        questions: a.json().required(),
        infoTitle: a.string(),
        infoSteps: a.json(),
        infoStartButtonText: a.string(),
      })
      .identifier(['code', 'country'])
      .secondaryIndexes((index) => [index('code').sortKeys(['country'])])
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.group('admin'),
      ]),

    ContentLca: a
      .model({
        code: a.string().required(),
        country: a.string().required(),
        headerTitle: a.string(),
        footerButton: a.string(),
        description: a.string(),
        description2: a.string(),
        domain: a.string().required(),
        categoryOptions: a.json().required(),
        products: a.json().required(),
      })
      .identifier(['code', 'country'])
      .secondaryIndexes((index) => [index('code').sortKeys(['country'])])
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.group('admin'),
      ]),

    ContentIle: a
      .model({
        code: a.string().required(),
        country: a.string().required(),
        headerTitle: a.string(),
        footerButton: a.string(),
        iframeUrl: a.string().required(),
        previewImagePath: a.string(),
        includeInResources: a.boolean(),
        domains: a.string().array(),
      })
      .identifier(['code', 'country'])
      .secondaryIndexes((index) => [index('code').sortKeys(['country'])])
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.group('admin'),
      ]),

    Document: a
      .model({
        type: a.string().required(),
        country: a.string().required(),
        content: a.json(),
        updatedAt: a.datetime(),
      })
      .identifier(['type', 'country'])
      .secondaryIndexes((index) => [index('type').sortKeys(['country'])])
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.guest().to(['read']),
        allow.group('admin'),
      ]),

    PublicUserChallengeProgress: a
      .model({
        userId: a.id().required(),
        user: a.belongsTo('UserProfile', 'userId'),

        challengeId: a.id().required(),
        challenge: a.belongsTo('Challenge', 'challengeId'),

        stage: a.integer(),
        active: a.boolean().default(true),

        startedAt: a.datetime(),
        completedAt: a.datetime(),
      })
      .identifier(['userId', 'challengeId'])
      .secondaryIndexes((index) => [index('userId'), index('challengeId')])
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.ownerDefinedIn('userId').to(['create', 'update', 'delete']),
        allow.group('admin'),
      ]),

    ChallengeParticipant: a
      .model({
        userId: a.id().required(),
        user: a.belongsTo('UserProfile', 'userId'),

        challengeId: a.id().required(),

        participantId: a.id().required(),
        participant: a.belongsTo('UserProfile', 'participantId'),

        status: a.enum(['pending', 'accepted', 'rejected']),
        direction: a.enum(['INVITE', 'REQUEST']),

        createdAt: a.datetime(),
        respondedAt: a.datetime(),
      })
      .identifier(['userId', 'challengeId', 'participantId'])
      .secondaryIndexes((index) => [
        index('userId').sortKeys(['challengeId']),
        index('participantId').sortKeys(['createdAt']),
        index('challengeId').sortKeys(['createdAt']),
      ])
      .authorization((allow) => [
        allow.authenticated().to(['read', 'create', 'update']),
        allow.group('admin'),
      ]),

    UserChallengeData: a
      .model({
        userId: a.id().required(),
        challengeUser: a.belongsTo('UserProfile', 'userId'),

        challengeId: a.id().required(),
        challenge: a.belongsTo('Challenge', 'challengeId'),

        currentNodeId: a.id().required(),
        currentNode: a.belongsTo('ChallengeNode', 'currentNodeId'),

        stage: a.integer(),
        active: a.boolean().default(true),

        selectedHabitId: a.id(),
        explicitHabitLinks: a.boolean(),
        habitSelectedAt: a.datetime(),
        habitSlots: a.json(),
        habitSlotsVersion: a.integer(),
        habitExcludedCheckInIds: a.id().array(),
        selectedHabit: a.belongsTo('Habit', 'selectedHabitId'),

        quizAttempts: a.json(),
        lcaResponses: a.json(),
        diagnosticResponses: a.json(),

        pendingLca: a.boolean().default(false),
        pendingLcaContext: a.enum(['task', 'completion']),
        lcaShownForNodes: a.json(),
        lcaFinalizedAt: a.datetime(),

        deferredLcaRequests: a.json(),

        pendingNarrative: a.boolean().default(false),
        pendingNarrativeStage: a.integer(),

        pendingStoryPrompt: a.boolean().default(false),

        waitingForHabitCompletion: a.boolean().default(false),

        startedAt: a.datetime(),
        completedAt: a.datetime(),
      })
      .identifier(['userId', 'challengeId'])
      .secondaryIndexes((index) => [index('userId'), index('challengeId')])
      .authorization((allow) => [
        allow.ownerDefinedIn('userId').to(['read']),
        allow.group('admin'),
      ]),

    UserTaskProgress: a
      .model({
        userId: a.id().required(),
        taskUser: a.belongsTo('UserProfile', 'userId'),

        challengeId: a.string().required(),
        challenge: a.belongsTo('Challenge', 'challengeId'),

        taskCode: a.string().required(),
        taskCountry: a.string().required(),
        contentTask: a.belongsTo('ContentTask', ['taskCode', 'taskCountry']),

        completedSteps: a.integer().default(0),
        completed: a.boolean().default(false),
        stepSubmissions: a.json(),

        startedAt: a.datetime(),
        completedAt: a.datetime(),
      })
      .identifier(['userId', 'taskCode', 'taskCountry', 'challengeId'])
      .authorization((allow) => [
        allow.ownerDefinedIn('userId'),
        allow.authenticated().to(['create', 'update']),
        allow.group('admin'),
      ]),

    HabitCheckIn: a
      .model({
        userId: a.id().required(),
        habitId: a.id().required(),
        occurredAt: a.datetime().required(),
        totalCompletions: a.integer().required(),
        currentStreak: a.integer().required(),
        intervalSeconds: a.integer().required(),
        challengeIds: a.string().array(),
        savingsEntries: a.json(),
        savingsStatus: a.enum(['UNREPORTED', 'REPORTED', 'NONE']),
        savingsDomain: a.string(),
        savingsVersion: a.integer(),
        savingsUpdatedAt: a.datetime(),
        savingsChallengeIds: a.string().array(),
      })
      .secondaryIndexes((index) => [
        index('userId').sortKeys(['occurredAt']),
        index('habitId').sortKeys(['occurredAt']),
      ])
      .authorization((allow) => [
        allow.ownerDefinedIn('userId').to(['read']),
        allow.group('admin'),
      ]),

    HabitSavingsLink: a
      .model({
        userId: a.id().required(),
        challengeId: a.id().required(),
        requestId: a.string().required(),
        checkInId: a.id().required(),
        confirmedByUser: a.boolean(),
      })
      .secondaryIndexes((index) => [
        index('userId'),
        index('checkInId'),
        index('challengeId'),
      ])
      .authorization((allow) => [
        allow.ownerDefinedIn('userId').to(['read']),
        allow.group('admin'),
      ]),

    UserHabitProgress: a
      .model({
        userId: a.id().required(),
        user: a.belongsTo('UserProfile', 'userId'),

        habitId: a.id().required(),
        habit: a.belongsTo('Habit', 'habitId'),

        totalCompletions: a.integer().required().default(0),
        currentStreak: a.integer().required().default(0),

        lastCheckInAt: a.datetime(),
        customSecondsBetweenCheckIn: a.integer(),

        createdAt: a.datetime(),
        updatedAt: a.datetime(),
      })
      .identifier(['userId', 'habitId'])
      .secondaryIndexes((index) => [index('userId'), index('habitId')])
      .authorization((allow) => [
        allow.ownerDefinedIn('userId'),
        allow.authenticated().to(['create', 'update']),
        allow.group('admin'),
      ]),

    UserProfile: a
      .model({
        name: a.string().required(),
        bio: a.string(),

        profilePictureName: a.string(),

        profileImageModerationStatus: a.enum([
          'PENDING',
          'APPROVED',
          'PENDING_REVIEW',
          'AUTO_REJECTED',
          'ADMIN_APPROVED',
          'ADMIN_REJECTED',
        ]),
        profileImageModerationLabels: a.json(),
        profileImageModerationReason: a.string(),
        profileImageModeratedAt: a.datetime(),

        country: a.string(),

        totalCo2Avoided: a.float().default(0),
        impactVersion: a.integer(),
        co2AvoidedFood: a.float().default(0),
        co2AvoidedPackaging: a.float().default(0),
        co2AvoidedTextile: a.float().default(0),
        co2AvoidedElectronics: a.float().default(0),

        householdId: a.id(),
        household: a.belongsTo('Household', 'householdId'),
        createdHouseholds: a.hasMany('Household', 'ownerId'),
        comments: a.hasMany('StoryComment', 'userId'),
        commentReports: a.hasMany('StoryCommentReport', 'reporterId'),

        taskProgress: a.hasMany('UserTaskProgress', 'userId'),
        challengeData: a.hasMany('UserChallengeData', 'userId'),
        habitProgress: a.hasMany('UserHabitProgress', 'userId'),
        personalTasks: a.hasMany('PersonalTask', 'ownerId'),
        personalTaskProgress: a.hasMany('PersonalTaskProgress', 'userId'),
        notes: a.hasMany('Note', 'ownerId'),
        badges: a.hasMany('UserBadges', 'userId'),

        groupId: a.id(),
        group: a.belongsTo('Group', 'groupId'),
        groupMemberships: a.hasMany('GroupMember', 'userId'),
        createdGroups: a.hasMany('Group', 'creatorId'),

        interests: a.string().array(),
        themes: a.string().array(),
        savedPosts: a.string().array(),
        reports: a.hasMany('Report', 'reporterId'),

        stories: a.hasMany('Story', 'owner'),
        sentInvites: a.hasMany('Invite', 'inviterId'),
        receivedInvites: a.hasMany('Invite', 'inviteeId'),
        fcmTokens: a.hasMany('FCMToken', 'userId'),
        ownedChallengeParticipants: a.hasMany('ChallengeParticipant', 'userId'),
        challengeParticipations: a.hasMany(
          'ChallengeParticipant',
          'participantId',
        ),
        publicChallengeProgress: a.hasMany(
          'PublicUserChallengeProgress',
          'userId',
        ),

        projectId: a
          .string()
          .authorization((allow) => [
            allow.ownerDefinedIn('id'),
            allow.authenticated().to(['read']),
            allow.group('admin'),
          ]),

        lastActivityAt: a.datetime(),
      })
      .secondaryIndexes((index) => [index('projectId')])
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.ownerDefinedIn('id').to(['create', 'update']),
        allow.group('admin'),
      ]),

    Household: a
      .model({
        name: a.string().required(),

        ownerId: a.id().required(),
        owner: a.belongsTo('UserProfile', 'ownerId'),

        members: a.hasMany('UserProfile', 'householdId'),
        smartBins: a.hasMany('SmartBin', 'householdId'),

        createdAt: a.datetime(),
      })
      .secondaryIndexes((index) => [index('ownerId')])
      .authorization((allow) => [
        allow.authenticated().to(['create', 'read']),
        allow.ownerDefinedIn('ownerId').to(['update', 'delete']),
        allow.group('admin'),
      ]),

    Group: a
      .model({
        name: a.string().required(),
        description: a.string(),

        iconFileName: a.string(),

        iconModerationStatus: a.enum([
          'PENDING',
          'APPROVED',
          'PENDING_REVIEW',
          'AUTO_REJECTED',
          'ADMIN_APPROVED',
          'ADMIN_REJECTED',
        ]),
        iconModerationLabels: a.json(),
        iconModerationReason: a.string(),
        iconModeratedAt: a.datetime(),

        country: a.string(),

        creatorId: a.id().required(),
        creator: a.belongsTo('UserProfile', 'creatorId'),

        members: a.hasMany('UserProfile', 'groupId'),
        groupMembers: a.hasMany('GroupMember', 'groupId'),
        stories: a.hasMany('Story', 'groupId'),
        storyGroups: a.hasMany('StoryGroup', 'groupId'),

        createdAt: a.datetime(),
      })
      .secondaryIndexes((index) => [index('creatorId'), index('country')])
      .authorization((allow) => [
        allow.authenticated().to(['read', 'create']),
        allow.ownerDefinedIn('creatorId').to(['update', 'delete']),
        allow.group('admin'),
      ]),

    GroupMember: a
      .model({
        userId: a.id().required(),
        user: a.belongsTo('UserProfile', 'userId'),
        groupId: a.id().required(),
        group: a.belongsTo('Group', 'groupId'),
        role: a.enum(['member', 'admin']),
        joinedAt: a.datetime(),
      })
      .identifier(['userId', 'groupId'])
      .secondaryIndexes((index) => [index('userId'), index('groupId')])
      .authorization((allow) => [
        allow.authenticated().to(['read', 'create']),
        allow.ownerDefinedIn('userId').to(['delete']),
        allow.group('admin'),
      ]),

    ChallengeGroupMessage: a
      .model({
        ownerId: a.id().required(),
        challengeId: a.id().required(),
        userId: a.id().required(),

        text: a.string(),

        imagePath: a.string(),

        imageModerationStatus: a.enum([
          'PENDING',
          'APPROVED',
          'PENDING_REVIEW',
          'AUTO_REJECTED',
          'ADMIN_APPROVED',
          'ADMIN_REJECTED',
        ]),

        imageModerationLabels: a.json(),
        imageModerationReason: a.string(),
        imageModeratedAt: a.datetime(),

        createdAt: a.datetime(),
      })
      .secondaryIndexes((index) => [
        index('ownerId').sortKeys(['challengeId']),
        index('challengeId').sortKeys(['createdAt']),
      ])
      .authorization((allow) => [
        allow.authenticated().to(['read', 'create', 'delete']),
        allow.group('admin'),
      ]),

    ChallengeGroupTodo: a.model({
      ownerId: a.id().required(),
      challengeId: a.id().required(),

      title: a.string().required(),

      sourceType: a.enum(['CUSTOM_GROUP_TASK', 'CHALLENGE_TASK']),
      sourceTaskCode: a.string(),
      sourceTaskCountry: a.string(),

      createdById: a.id().required(),

      locationType: a.enum(['MAP_POINT', 'ONLINE']),
      stakeholderId: a.id(),
      lat: a.float(),
      lon: a.float(),

      createdAt: a.datetime(),
    }),

    ChallengeGroupTodoAssignment: a
      .model({
        todoId: a.id().required(),
        userId: a.id().required(),

        personalTaskId: a.id(),
        sourceType: a.enum(['PERSONAL_TASK', 'CHALLENGE_TASK']),
        sourceTaskCode: a.string(),
        sourceTaskCountry: a.string(),

        createdAt: a.datetime(),
      })
      .identifier(['todoId', 'userId'])
      .secondaryIndexes((index) => [
        index('todoId'),
        index('userId'),
        index('personalTaskId'),
      ])
      .authorization((allow) => [allow.authenticated(), allow.group('admin')]),

    ChallengeGroupEvent: a
      .model({
        ownerId: a.id().required(),
        challengeId: a.id().required(),

        title: a.string().required(),

        description: a.json(),

        imageModerationStatus: a.enum([
          'PENDING',
          'APPROVED',
          'PENDING_REVIEW',
          'AUTO_REJECTED',
          'ADMIN_APPROVED',
          'ADMIN_REJECTED',
        ]),
        imageModerationLabels: a.json(),
        imageModerationReason: a.string(),
        imageModeratedAt: a.datetime(),

        eventDateTime: a.datetime().required(),

        createdBy: a.id().required(),

        visibility: a.enum(['CHALLENGE_GROUP', 'PUBLIC', 'COMMUNITY_GROUP']),
        communityGroupId: a.id(),

        locationType: a.enum(['MAP_POINT', 'ONLINE']),

        stakeholderId: a.id(),
        lat: a.float(),
        lon: a.float(),

        createdAt: a.datetime(),
      })
      .secondaryIndexes((index) => [
        index('visibility').sortKeys(['eventDateTime']),
        index('communityGroupId').sortKeys(['eventDateTime']),
      ])
      .authorization((allow) => [
        allow.authenticated().to(['read', 'create', 'update', 'delete']),
        allow.group('admin'),
      ]),

    ChallengeGroupEventAttendee: a
      .model({
        eventId: a.id().required(),
        userId: a.id().required(),
        attending: a.boolean().required(),
        respondedAt: a.datetime(),
      })
      .identifier(['eventId', 'userId'])
      .secondaryIndexes((index) => [index('userId')])
      .authorization((allow) => [
        allow.authenticated().to(['read', 'create', 'update', 'delete']),
        allow.group('admin'),
      ]),

    StoryGroup: a
      .model({
        storyId: a.id().required(),
        story: a.belongsTo('Story', 'storyId'),
        groupId: a.id().required(),
        group: a.belongsTo('Group', 'groupId'),
      })
      .identifier(['storyId', 'groupId'])
      .secondaryIndexes((index) => [index('storyId'), index('groupId')])
      .authorization((allow) => [
        allow.authenticated().to(['read', 'create']),
        allow.group('admin'),
      ]),

    Story: a
      .model({
        owner: a.id().required(),
        storyOwner: a.belongsTo('UserProfile', 'owner'),
        title: a.string().required(),
        category: a.enum([
          'General',
          'Food',
          'Electronics',
          'Textile',
          'Packaging',
        ]),
        country: a.string(),

        imageNames: a.string().array(),

        imageModerationStatus: a.enum([
          'PENDING',
          'APPROVED',
          'PENDING_REVIEW',
          'AUTO_REJECTED',
          'ADMIN_APPROVED',
          'ADMIN_REJECTED',
        ]),
        imageModerationLabels: a.json(),
        imageModerationReason: a.string(),
        imageModeratedAt: a.datetime(),

        challengeId: a.string(),

        groupId: a.id(),
        group: a.belongsTo('Group', 'groupId'),
        storyGroups: a.hasMany('StoryGroup', 'storyId'),
        comments: a.hasMany('StoryComment', 'storyId'),
        isGlobal: a.boolean().default(true),

        emoji: a.string(),
        answer1: a.string(),
        answer2: a.string(),
        answer3: a.string(),
        bookmarkCount: a.integer().default(0),

        createdAt: a.datetime().required(),
        isFeatured: a.boolean().default(false),
      })
      .secondaryIndexes((index) => [
        index('category').sortKeys(['createdAt']),
        index('groupId').sortKeys(['createdAt']),
        index('country').sortKeys(['createdAt']),
      ])
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.owner(),
        allow.group('admin'),
      ]),

    SmartBin: a
      .model({
        householdId: a.id().required(),
        household: a.belongsTo('Household', 'householdId'),

        category: a.enum([
          'General',
          'Food',
          'Electronics',
          'Textile',
          'Packaging',
        ]),
        name: a.string().required(),

        createdAt: a.datetime(),
        updatedAt: a.datetime(),
      })
      .secondaryIndexes((index) => [index('householdId')])
      .authorization((allow) => [allow.group('admin')]),

    Invite: a
      .model({
        inviteeId: a.id(),
        invitee: a.belongsTo('UserProfile', 'inviteeId'),

        inviterId: a.id().required(),
        inviter: a.belongsTo('UserProfile', 'inviterId'),

        resourceType: a.enum(['household', 'group']),
        resourceId: a.id().required(),

        accessType: a.enum(['member', 'admin']),
        inviteData: a.json(),
        status: a.enum(['pending', 'accepted', 'rejected']),

        createdAt: a.datetime(),
        respondedAt: a.datetime(),
      })
      .secondaryIndexes((index) => [
        index('inviteeId'),
        index('inviterId'),
        index('resourceId'),
      ])
      .authorization((allow) => [
        allow.authenticated().to(['read', 'create', 'update']),
        allow
          .ownerDefinedIn('inviterId')
          .to(['read', 'create', 'update', 'delete']),
        allow.group('admin'),
      ]),

    Stakeholder: a
      .model({
        country: a.string().required(),

        // keep temporarily for backwards compatibility
        category: a.enum(['Food', 'Electronics', 'Textile', 'Packaging']),

        materialStreams: a.string().array(),
        activityTypes: a.string().array(),

        name: a.string().required(),
        description: a.string(),
        geoJson: a.json().required(),

        createdAt: a.datetime(),
      })
      .secondaryIndexes((index) => [
        index('category'),
        index('country').sortKeys(['category']),
      ])
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.group('admin'),
      ]),

    MapSettings: a
      .model({
        country: a.string().required(),
        startLat: a.float().required(),
        startLon: a.float().required(),
        startZoom: a.integer().default(13),
      })
      .identifier(['country'])
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.group('admin'),
      ]),

    Report: a
      .model({
        content: a.string().required(),
        resourceType: a.string().required(),
        resourceId: a.id(),
        country: a.string(),

        reporterId: a.id().required(),
        reporter: a.belongsTo('UserProfile', 'reporterId'),

        createdAt: a.datetime(),
      })
      .secondaryIndexes((index) => [
        index('resourceType').sortKeys(['resourceId']),
        index('reporterId'),
        index('country').sortKeys(['createdAt']),
      ])
      .authorization((allow) => [
        allow.authenticated().to(['create']),
        allow.group('admin'),
      ]),

    Habit: a
      .model({
        title: a.string().required(),
        description: a.json(),
        country: a.string().required(),
        timesToCheckIn: a.integer().default(30),
        secondsBetweenCheckIn: a.integer().default(86400),

        challenges: a.hasMany('Challenge', 'habitId'),
        challengeHabits: a.hasMany('ChallengeHabit', 'habitId'),
        userHabitProgress: a.hasMany('UserHabitProgress', 'habitId'),
        userChallengeData: a.hasMany('UserChallengeData', 'selectedHabitId'),
      })
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.group('admin'),
      ]),

    UserBadges: a
      .model({
        userId: a.id().required(),
        user: a.belongsTo('UserProfile', 'userId'),

        badgeCode: a.string().required(),
        dateEarned: a.datetime(),
      })
      .authorization((allow) => [
        allow.authenticated().to(['read']),
        allow.group('admin'),
      ]),

    FCMToken: a
      .model({
        token: a.string().required(),
        snsEndpointArn: a.string(),
        snsTopicArn: a.string(),
        userId: a.id().required(),
        user: a.belongsTo('UserProfile', 'userId'),
        createdAt: a.datetime(),
        updatedAt: a.datetime(),
      })
      .secondaryIndexes((index) => [index('userId'), index('token')])
      .authorization((allow) => [
        allow.ownerDefinedIn('userId'),
        allow.group('admin'),
      ]),

    NotificationLog: a
      .model({
        oduserId: a.id().required(),
        notificationType: a.string().required(),
        sentAt: a.datetime().required(),
        resourceId: a.string(),
      })
      .identifier(['oduserId', 'notificationType'])
      .secondaryIndexes((index) => [index('oduserId')])
      .authorization((allow) => [allow.group('admin')]),

    startChallenge: a
      .mutation()
      .arguments({
        challengeId: a.id().required(),
        country: a.string().required(),
        fromArchive: a.boolean(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          nodeData: a.json(),
          contentData: a.json(),
          stage: a.integer(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(startChallenge)),

    progressChallenge: a
      .mutation()
      .arguments({
        challengeId: a.id().required(),
        actionType: a.enum([
          'CONTINUE',
          'QUIZ_SUBMIT',
          'LCA_SUBMIT',
          'DIAGNOSTIC_CHOICE',
          'ARTICLE_CHOICE',
          'GO_BACK',
          'CLEAR_PENDING_LCA',
          'DEFER_PENDING_LCA',
          'RESOLVE_LCA_NO_SAVINGS',
          'CLEAR_PENDING_NARRATIVE',
          'SKIP_STORY_PROMPT',
          'HABIT_SELECT',
          'HABIT_CHOICE',
          'COMMITMENT_CHOICE',
          'JUMP_TO_NODE',
        ]),
        actionData: a.json(),
        country: a.string().required(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          completed: a.boolean(),
          validationResult: a.json(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(progressChallenge)),

    habitSavingsContext: a
      .query()
      .arguments({
        checkInId: a.id(),
        habitId: a.id(),
        challengeId: a.id(),
        lcaRequestId: a.string(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          context: a.json(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(habitSavings)),

    selectTutorialCheckIn: a
      .mutation()
      .arguments({
        challengeId: a.id().required(),
        requestId: a.string().required(),
        checkInId: a.id().required(),
        expectedVersion: a.integer().required(),
        expectedCheckInId: a.id(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          selection: a.json(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(habitSavings)),

    syncHabitChallenge: a
      .mutation()
      .arguments({ challengeId: a.id().required() })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          context: a.json(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(habitSavings)),

    updateHabitChallengeSlot: a
      .mutation()
      .arguments({
        challengeId: a.id().required(),
        slotIndex: a.integer().required(),
        checkInId: a.id(),
        expectedVersion: a.integer().required(),
        expectedReportVersion: a.integer(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          context: a.json(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(habitSavings)),

    saveHabitSavings: a
      .mutation()
      .arguments({
        checkInId: a.id().required(),
        domain: a.string().required(),
        status: a.string().required(),
        entries: a.json().required(),
        expectedVersion: a.integer().required(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          report: a.json(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(habitSavings)),

    checkInHabit: a
      .mutation()
      .arguments({
        habitId: a.id().required(),
        requestId: a.string(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          progress: a.json(),
          canCheckIn: a.boolean(),
          nextCheckInAt: a.datetime(),
          checkInId: a.id(),
          newBadges: a.json(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(checkInHabit)),

    removeHouseholdMember: a
      .mutation()
      .arguments({
        memberId: a.id().required(),
        householdId: a.id().required(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(removeHouseholdMember)),

    getSmartbinMetrics: a
      .query()
      .arguments({
        binId: a.id().required(),
        timeRange: a.enum(['daily', 'weekly', 'monthly', 'all', 'lastEntry']),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          data: a.json(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(getSmartbinMetrics)),

    manageSmartbins: a
      .mutation()
      .arguments({
        operation: a.enum([
          'LIST',
          'CREATE',
          'UPDATE',
          'DELETE',
          'CLEANUP_DATA',
        ]),
        input: a.json(),
        id: a.id(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          data: a.json(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(manageSmartbins)),

    getUserData: a
      .mutation()
      .arguments({
        projectId: a.string().required(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          data: a.json(),
        }),
      )
      .authorization((allow) => [allow.group('admin')])
      .handler(a.handler.function(getUserData)),

    manageChallengeParticipant: a
      .mutation()
      .arguments({
        operation: a.enum(['REQUEST_JOIN', 'INVITE', 'ACCEPT', 'REJECT']),
        ownerId: a.id().required(),
        challengeId: a.id().required(),
        participantId: a.id().required(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          data: a.json(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(manageChallengeParticipant)),

    manageGroupMember: a
      .mutation()
      .arguments({
        operation: a.enum(['REMOVE', 'TRANSFER_ADMIN', 'LEAVE', 'DELETE']),
        groupId: a.id().required(),
        targetUserId: a.id(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(manageGroupMember)),

    deleteMyAccount: a
      .mutation()
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          totalDeleted: a.integer(),
          results: a.json(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(deleteUserProfile)),

    searchUsers: a
      .query()
      .arguments({
        query: a.string(),
        country: a.string(),
        excludeUserIds: a.string().array(),
        limit: a.integer(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          users: a.json(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(searchUsers)),

    updateBookmarkCount: a
      .mutation()
      .arguments({
        storyId: a.id().required(),
        action: a.enum(['bookmark', 'unbookmark']),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          newCount: a.integer(),
          storyOwnerId: a.string(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(updateBookmarkCount)),

    moderateImage: a
      .mutation()
      .arguments({
        resourceType: a.string().required(),
        resourceId: a.id().required(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          status: a.string(),
          reason: a.string(),
          labels: a.json(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(moderateImage)),

    translateText: a
      .query()
      .arguments({
        text: a.string().required(),
        targetLanguage: a.string().required(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          translatedText: a.string(),
          sourceLanguage: a.string(),
          targetLanguage: a.string(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(translateText)),

    awardBadges: a
      .mutation()
      .arguments({
        userId: a.id().required(),
        context: a.string(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          newBadges: a.json(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(awardBadges)),

    registerFCMToken: a
      .mutation()
      .arguments({
        token: a.string().required(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(registerFCMToken)),

    unregisterFCMToken: a
      .mutation()
      .arguments({
        token: a.string().required(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(unregisterFCMToken)),

    sendNotification: a
      .mutation()
      .arguments({
        userId: a.id().required(),
        title: a.string().required(),
        body: a.string().required(),
        data: a.string(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
        }),
      )
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(sendNotification)),

    sendAnnouncement: a
      .mutation()
      .arguments({
        title: a.string().required(),
        body: a.string().required(),
        country: a.string(),
      })
      .returns(
        a.customType({
          success: a.boolean().required(),
          error: a.string(),
          sentCount: a.integer(),
        }),
      )
      .authorization((allow) => [allow.group('admin')])
      .handler(a.handler.function(sendAnnouncement)),
  })
  .authorization((allow) => [
    allow.group('admin').to(['create', 'read', 'update', 'delete']),
    allow.resource(postConfirmation),
    allow.resource(progressChallenge),
    allow.resource(startChallenge),
    allow.resource(removeHouseholdMember),
    allow.resource(getSmartbinMetrics),
    allow.resource(manageSmartbins),
    allow.resource(getUserData),
    allow.resource(manageGroupMember),
    allow.resource(deleteUserProfile),
    allow.resource(updateBookmarkCount),
    allow.resource(checkInHabit),
    allow.resource(awardBadges),
    allow.resource(registerFCMToken),
    allow.resource(unregisterFCMToken),
    allow.resource(sendAnnouncement),
    allow.resource(scheduledNotifications),
    allow.resource(manageChallengeParticipant),
    allow.resource(searchUsers),
    allow.resource(moderateImage),
    allow.resource(translateText),
    allow.resource(habitSavings),
  ])

export type Schema = ClientSchema<typeof schema>

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
})
