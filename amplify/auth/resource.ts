// Public template: configure Cognito resources in YOUR OWN AWS account.
import { referenceAuth } from '@aws-amplify/backend'

export const auth = referenceAuth({
  userPoolId: 'YOUR_COGNITO_USER_POOL_ID',
  identityPoolId: 'YOUR_COGNITO_IDENTITY_POOL_ID',
  authRoleArn: 'arn:aws:iam::YOUR_AWS_ACCOUNT_ID:role/YOUR_AUTHENTICATED_ROLE',
  unauthRoleArn: 'arn:aws:iam::YOUR_AWS_ACCOUNT_ID:role/YOUR_UNAUTHENTICATED_ROLE',
  userPoolClientId: 'YOUR_COGNITO_APP_CLIENT_ID',
})
