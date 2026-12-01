import { defineBackend } from '@aws-amplify/backend'
import { Effect, PolicyStatement } from 'aws-cdk-lib/aws-iam'
import { Rule, Schedule } from 'aws-cdk-lib/aws-events'
import { LambdaFunction } from 'aws-cdk-lib/aws-events-targets'
import { auth } from './auth/resource'
import { data } from './data/resource'
import { storage } from './storage/resource'
import { postConfirmation } from './auth/post-confirmation/resource'
import { getSmartbinMetrics } from './functions/get-smartbin-metrics/resource'
import { getUserData } from './functions/get-user-data/resource'
import { deleteUserProfile } from './functions/delete-user-profile/resource'
import { awardBadges } from './functions/award-badges/resource'
import { registerFCMToken } from './functions/register-fcm-token/resource'
import { unregisterFCMToken } from './functions/unregister-fcm-token/resource'
import { sendNotification } from './functions/send-notification/resource'
import { sendAnnouncement } from './functions/send-announcement/resource'
import { updateBookmarkCount } from './functions/update-bookmark-count/resource'
import { scheduledNotifications } from './functions/scheduled-notifications/resource'
import { manageSmartbins } from './functions/manage-smartbins/resource'
import { cleanupSmartbinData } from './functions/cleanup-smartbin-data/resource'
import { Queue } from 'aws-cdk-lib/aws-sqs'
import { SqsEventSource } from 'aws-cdk-lib/aws-lambda-event-sources'
import { Duration } from 'aws-cdk-lib'
import { moderateImage } from './functions/moderate-image/resource'
import { translateText } from './functions/translate-text/resource'
import { checkInHabit } from './functions/check-in-habit/resource'
import { habitSavings } from './functions/habit-savings/resource'
import { progressChallenge } from './functions/progress-challenge/resource'

const backend = defineBackend({
  auth,
  data,
  storage,
  postConfirmation,
  getSmartbinMetrics,
  manageSmartbins,
  getUserData,
  deleteUserProfile,
  awardBadges,
  registerFCMToken,
  unregisterFCMToken,
  sendNotification,
  sendAnnouncement,
  updateBookmarkCount,
  scheduledNotifications,
  cleanupSmartbinData,
  moderateImage,
  translateText,
  checkInHabit,
  habitSavings,
  progressChallenge,
})

for (const [model, variable] of [
  ['UserHabitProgress', 'HABIT_PROGRESS_TABLE'],
] as const) {
  const table = backend.data.resources.tables[model]
  table.grantReadWriteData(backend.checkInHabit.resources.lambda)
  backend.checkInHabit.addEnvironment(variable, table.tableName)
}

for (const functionResource of [
  backend.habitSavings,
  backend.progressChallenge,
  backend.checkInHabit,
]) {
  for (const [model, variable] of [
    ['HabitCheckIn', 'HABIT_CHECK_IN_TABLE'],
    ['HabitSavingsLink', 'HABIT_SAVINGS_LINK_TABLE'],
    ['UserChallengeData', 'CHALLENGE_PROGRESS_TABLE'],
    ['UserProfile', 'USER_PROFILE_TABLE'],
  ] as const) {
    if (model === 'UserProfile' && functionResource === backend.checkInHabit)
      continue
    const table = backend.data.resources.tables[model]
    table.grantReadWriteData(functionResource.resources.lambda)
    functionResource.addEnvironment(variable, table.tableName)
  }
}

for (const [model, variable] of [
  ['UserTaskProgress', 'TASK_PROGRESS_TABLE'],
  ['PersonalTaskProgress', 'PERSONAL_TASK_PROGRESS_TABLE'],
] as const) {
  const table = backend.data.resources.tables[model]
  for (const functionResource of [
    backend.habitSavings,
    backend.progressChallenge,
    backend.checkInHabit,
  ]) {
    table.grantReadWriteData(functionResource.resources.lambda)
    functionResource.addEnvironment(variable, table.tableName)
  }
}

backend.storage.resources.bucket.grantRead(
  backend.moderateImage.resources.lambda,
)

backend.moderateImage.addEnvironment(
  'STORAGE_BUCKET_NAME',
  backend.storage.resources.bucket.bucketName,
)

backend.moderateImage.resources.lambda.addToRolePolicy(
  new PolicyStatement({
    actions: ['rekognition:DetectModerationLabels'],
    resources: ['*'],
  }),
)

backend.translateText.resources.lambda.addToRolePolicy(
  new PolicyStatement({
    effect: Effect.ALLOW,
    actions: ['translate:TranslateText', 'comprehend:DetectDominantLanguage'],
    resources: ['*'],
  }),
)

const smartbinCleanupQueue = new Queue(
  backend.cleanupSmartbinData.resources.lambda.stack,
  'SmartbinCleanupQueue',
  {
    visibilityTimeout: Duration.seconds(360),
  },
)

smartbinCleanupQueue.grantSendMessages(backend.manageSmartbins.resources.lambda)

backend.cleanupSmartbinData.resources.lambda.addEventSource(
  new SqsEventSource(smartbinCleanupQueue),
)

backend.manageSmartbins.addEnvironment(
  'SMARTBIN_CLEANUP_QUEUE_URL',
  smartbinCleanupQueue.queueUrl,
)

backend.cleanupSmartbinData.resources.lambda.addToRolePolicy(
  new PolicyStatement({
    effect: Effect.ALLOW,
    actions: [
      'dynamodb:Query',
      'dynamodb:BatchWriteItem',
      'dynamodb:DeleteItem',
    ],
    resources: [
      'arn:aws:dynamodb:*:*:table/YOUR_SMARTBIN_DATA_TABLE',
      'arn:aws:dynamodb:*:*:table/YOUR_SMARTBIN_DATA_TABLE/index/*',
    ],
  }),
)

backend.getSmartbinMetrics.resources.lambda.addToRolePolicy(
  new PolicyStatement({
    effect: Effect.ALLOW,
    actions: ['dynamodb:Query', 'dynamodb:GetItem'],
    resources: [
      'arn:aws:dynamodb:*:*:table/YOUR_SMARTBIN_DATA_TABLE',
      'arn:aws:dynamodb:*:*:table/YOUR_SMARTBIN_DATA_TABLE/index/*',
    ],
  }),
)

backend.manageSmartbins.resources.lambda.addToRolePolicy(
  new PolicyStatement({
    effect: Effect.ALLOW,
    actions: [
      'dynamodb:Query',
      'dynamodb:GetItem',
      'dynamodb:BatchWriteItem',
      'dynamodb:DeleteItem',
    ],
    resources: [
      'arn:aws:dynamodb:*:*:table/YOUR_SMARTBIN_DATA_TABLE',
      'arn:aws:dynamodb:*:*:table/YOUR_SMARTBIN_DATA_TABLE/index/*',
    ],
  }),
)

backend.deleteUserProfile.addEnvironment(
  'AMPLIFY_AUTH_USERPOOL_ID',
  backend.auth.resources.userPool.userPoolId,
)

backend.deleteUserProfile.resources.lambda.addToRolePolicy(
  new PolicyStatement({
    effect: Effect.ALLOW,
    actions: ['cognito-idp:AdminDeleteUser'],
    resources: [backend.auth.resources.userPool.userPoolArn],
  }),
)

// SNS IAM policy for push notification functions
const snsPolicyStatement = new PolicyStatement({
  effect: Effect.ALLOW,
  actions: [
    'sns:CreateTopic',
    'sns:CreatePlatformEndpoint',
    'sns:Subscribe',
    'sns:Unsubscribe',
    'sns:Publish',
    'sns:DeleteEndpoint',
    'sns:DeleteTopic',
    'sns:ListSubscriptionsByTopic',
    'sns:SetEndpointAttributes',
    'sns:GetEndpointAttributes',
  ],
  resources: ['arn:aws:sns:eu-west-3:YOUR_AWS_ACCOUNT_ID:*'],
})

backend.registerFCMToken.addEnvironment(
  'SNS_PLATFORM_APPLICATION_ARN',
  'arn:aws:sns:eu-west-3:YOUR_AWS_ACCOUNT_ID:app/GCM/YOUR_FCM_PLATFORM_APPLICATION',
)

backend.registerFCMToken.resources.lambda.addToRolePolicy(snsPolicyStatement)
backend.unregisterFCMToken.resources.lambda.addToRolePolicy(snsPolicyStatement)
backend.sendNotification.resources.lambda.addToRolePolicy(snsPolicyStatement)
backend.sendAnnouncement.resources.lambda.addToRolePolicy(snsPolicyStatement)
backend.postConfirmation.resources.lambda.addToRolePolicy(snsPolicyStatement)
backend.deleteUserProfile.resources.lambda.addToRolePolicy(snsPolicyStatement)
backend.awardBadges.resources.lambda.addToRolePolicy(snsPolicyStatement)
backend.updateBookmarkCount.resources.lambda.addToRolePolicy(snsPolicyStatement)
backend.scheduledNotifications.resources.lambda.addToRolePolicy(
  snsPolicyStatement,
)

// EventBridge rule to trigger scheduled notifications daily at 8 AM UTC
new Rule(
  backend.scheduledNotifications.resources.lambda.stack,
  'ScheduledNotificationsRule',
  {
    schedule: Schedule.cron({ hour: '8', minute: '0' }),
    description: 'Daily notification reminders',
    targets: [
      new LambdaFunction(backend.scheduledNotifications.resources.lambda),
    ],
  },
)
