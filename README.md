# CIRCLEUP

Source code for the CIRCLEUP web application, built with React, TypeScript,
Vite and AWS Amplify Gen 2. Features include challenges, habit tracking,
check-in LCA savings, learning resources and administration tools.

## Independent service setup

This public source copy does not include credentials, participant exports,
production backend outputs, operational scripts or private Git history.
Publishing this repository does not deploy an application.

You must configure your own AWS and Firebase resources before running it.
The placeholder configuration is deliberately not a runnable connection to
the CIRCLEUP production services.

1. Install a supported Node.js LTS version and run `npm ci`.
2. Configure AWS credentials locally for your own AWS account. Never commit
   credentials or place server secrets in frontend configuration.
3. Read [Service configuration](PUBLIC-SERVICE-CONFIG.md) first. This source
   uses `referenceAuth` and requires your own existing Cognito resources,
   role configuration and service settings. Replace the documented placeholders
   before running `npx ampx sandbox` or deploying. These commands provision cloud
   resources and may incur costs. Keep generated `amplify_outputs.json` local.
4. Configure your own Firebase web app, Cloud Messaging and, if used, Analytics.
   Replace the `YOUR_FIREBASE_...` placeholders in `src/lib/firebase.ts`
   and `public/firebase-messaging-sw.js` with the same Firebase project settings.
   Replace `YOUR_PUBLIC_VAPID_KEY` in `src/lib/firebase.ts` with your own
   public web-push certificate key. Do not put an Admin SDK private key or
   FCM server credential in either browser file.
5. To use the optional `npm run types` / `types-main` helpers, replace
   `YOUR_AMPLIFY_APP_ID` in `package.json` with your own Amplify Hosting app ID
   and adjust the branch names to your deployment. These helpers download
   backend outputs; they do not deploy the backend.
6. Configure any additional backend secrets, push delivery credentials and
   role assignments required by the features you enable in your own account.
7. Start the frontend with `npm run dev`. It normally uses port 3000.

Tests: `npm test`. Production frontend build: `npm run build`.
A build requires your own generated backend outputs and valid configuration.

AWS identifiers and Firebase web configuration are not substitutes for
authorization. Configure backend authorization, Firebase restrictions and
any service security rules for your deployment.

## Publication checks

Before each public update, review the files and run a secret scanner:

```bash
gitleaks dir --redact .
```

Backups, participant data, credentials, generated outputs and operational
workflows must stay outside this repository. A scanner cannot determine
whether every document or image is appropriate to publish.

## Licence

The application source is licensed under the MIT License; see `LICENSE`.
Existing third-party copyright/licence notices must be retained. Do not assume
that third-party assets or participant contributions can be relicensed by
adding the application licence.

## Required backend service configuration

Read [PUBLIC-SERVICE-CONFIG.md](PUBLIC-SERVICE-CONFIG.md) before any AWS
deployment. Cognito, SNS and the legacy SmartBin integration require your own
resources; this source copy is deliberately not configured for production.
