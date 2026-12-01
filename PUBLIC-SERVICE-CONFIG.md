# Service configuration for the public source copy

This source uses `referenceAuth`, which references existing Cognito resources.
It does not create an independent Cognito user pool automatically.

Before running an AWS sandbox or deploying this source, create/select resources
in YOUR OWN AWS account and replace every `YOUR_...` placeholder you use.
Placeholders deliberately prevent this copy from pointing at CIRCLEUP's services.

## Cognito

Set these five fields in `amplify/auth/resource.ts` to your own resources:

- userPoolId
- identityPoolId
- userPoolClientId (a browser/public app client)
- authRoleArn
- unauthRoleArn

Configure the user attributes used by the app, including nickname,
custom:onboardingCompleted, custom:country, custom:householdId and custom:bio.
Configure the admin group and the appropriate trigger/permissions for
`amplify/auth/post-confirmation/handler.ts` in your own deployment.
Review IAM role trust policies, permissions and Cognito client settings.

An alternative is to implement `defineAuth` and provision a new pool through
Amplify, with the attributes, groups and triggers required by this application.
This publication cleanup does not implement that infrastructure migration.

## Push notifications

Replace YOUR_AWS_ACCOUNT_ID in backend SNS policy ARNs and notification handlers.
Create your own SNS/FCM platform application and replace
YOUR_FCM_PLATFORM_APPLICATION in `amplify/backend.ts`.
Configure any server-side delivery credentials in your own cloud environment.

## Legacy SmartBin integration

Replace YOUR_SMARTBIN_DATA_TABLE with your own existing compatible table in
`amplify/backend.ts`, `get-smartbin-metrics/handler.ts` and
`cleanup-smartbin-data/handler.ts` under `amplify/functions/`.
These are references to an external legacy table, not a table this cleanup creates.

## Other local configuration

Configure your own Firebase values in both browser configuration files and your
own public VAPID key. Generate your own ignored amplify_outputs.json.
The optional package.json output-download scripts require your own app ID.

Source sanitization and a successful secret scan do not establish that IAM,
Cognito, API authorization, storage policies or application logic are secure.
Review those controls for your own deployment. Never commit cloud credentials,
private keys, client secrets or participant data.
