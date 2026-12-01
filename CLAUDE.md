# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Circle Up is a React-based web application for environmental challenges and habit tracking, built with AWS Amplify Gen 2 backend infrastructure.

## Important

- **Do NOT run `npx tsc --noEmit` or full TypeScript type checks** — they take 10+ minutes in this project. Use `npm run build` if you need to verify compilation.

## Development Commands

**Start development server:**

```bash
npm run dev
```

The dev server runs on port 3000.

**Build for production:**

```bash
npm run build
```

**Run tests:**

```bash
npm run test
```

**Linting and formatting:**

```bash
npm run lint           # Check for lint errors
npm run format         # Format code
npm run check          # Format and fix lint errors
```

**Add Shadcn components:**

```bash
pnpx shadcn@latest add <component-name>
```

## Architecture

### Frontend Stack

- **React 19** with TypeScript
- **TanStack Router** for file-based routing
- **TanStack Query** for data fetching and caching
- **TanStack Form** for form management
- **Tailwind CSS v4** for styling
- **Shadcn UI** components built on Radix UI
- **Vite** for build tooling

### Backend Stack

**AWS Amplify Gen 2:**

- Amplify Data (GraphQL with type-safe client)
- Amplify Auth with custom Cognito attributes
- Amplify Storage (S3) for file uploads
- Lambda functions for server-side validation and business logic

**Note:** The migration from REST API to Amplify is complete. Some deprecated code may still exist in `src/api/` but should not be extended or maintained.

### Routing Structure

Routes are file-based in `src/routes/`. The application has four main route groups:

1. **`_auth`** - Unauthenticated routes (login, signup)
2. **`_authed`** - Authenticated routes (requires login and completed onboarding)
3. **`_onboarding`** - Onboarding flow routes (6 steps)
4. **`admin`** - Admin panel (requires admin role)

Route protection happens via `beforeLoad` hooks that check `context.isAuthed`, `context.onboardingCompleted`, and `context.isAdmin`, redirecting users as needed.

### Authentication Flow

1. User signs up/logs in via AWS Cognito (email-based)
2. Post-confirmation Lambda trigger creates a `UserProfile` in Amplify Data (see `amplify/auth/post-confirmation/handler.ts`)
3. Auth session is fetched in `src/main.tsx`, which reads:
   - Access token from Cognito
   - User ID (sub)
   - Custom user attributes: `onboardingCompleted`, `country`, `householdId`, `bio`
   - Admin status (from `cognito:groups`)
4. Auth context is passed to all routes via TanStack Router context
5. Routes and components access context via `useMatches()[0].context`

### Custom User Attributes

Cognito user attributes defined in `amplify/auth/resource.ts`:

- `custom:onboardingCompleted` - Boolean, gates access to main app
- `custom:householdId` - String, links user to household group
- `custom:country` - String, stores user location
- `custom:bio` - String, user biography
- `nickname` - Required, user display name
- `profilePicture` - Optional, profile image URL

### Amplify Backend Structure

Located in `amplify/` directory:

**`amplify/backend.ts`** - Main backend definition

- Defines `auth`, `data`, `storage`, and Lambda functions

**`amplify/auth/resource.ts`** - Auth configuration

- Email-based login via Cognito
- Custom user attributes
- Post-confirmation trigger

**`amplify/data/resource.ts`** - Data schema (GraphQL)

- Uses Amplify Data modeling with `a.schema()`
- Type-safe client generated from schema
- Models include: `UserProfile`, `Challenge`, `ChallengeNode`, `Story`, `Household`, `Group`, `Invite`, `SmartBin`, `Report`, and various content models

**`amplify/storage/resource.ts`** - Storage configuration

- S3 bucket for authenticated file uploads
- Paths:
  - `stories/*` for story images
  - `userdata/*` for profile pictures
  - `content/{contentType}/{contentCode}/{country}/*` for content images (articles, narrative stages, etc.)

**`amplify/functions/`** - Lambda functions

- `start-challenge` - Initializes user challenge progress
- `progress-challenge` - Server-side challenge progression with validation (prevents cheating, validates quiz answers, evaluates transitions)

### Data Fetching Pattern

Custom hooks in `src/hooks/` follow this pattern:

- Use TanStack Query for client-side caching
- Call Amplify Data client (`amplifyClient`) from `src/utils/amplifyClient.ts`
- Handle optimistic updates for mutations where appropriate
- Return query state and mutation functions

**Amplify Data Client:**

```typescript
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'

// List items — always use listAll instead of .list() to handle pagination automatically
const items = await listAll(amplifyClient.models.ModelName.list, { filter: ... })

// For GSI list methods, wrap in a lambda to bind the key argument:
const items = await listAll(
  (opts) => amplifyClient.models.ModelName.listByCategory({ category }, opts as never),
  { filter: ... },
)

// Create item
await amplifyClient.models.ModelName.create({ field: value })

// Update item
await amplifyClient.models.ModelName.update({ id, field: value })

// Custom mutations
await amplifyClient.mutations.customMutation({ arg: value })
```

**TanStack Query Pattern:**

```typescript
export function useExample() {
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: ['example'],
    queryFn: async () => {
      return await listAll(amplifyClient.models.Example.list)
    },
    staleTime: 60 * 1000,
  })

  const mutation = useMutation({
    mutationFn: async (data) => {
      const result = await amplifyClient.models.Example.create(data)
      if (result.errors) throw new Error(result.errors[0].message)
      return result.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['example'] })
    },
  })

  return { ...query, createExample: mutation.mutate }
}
```

### Component Organization

Components follow atomic design principles:

- **`atoms/`** - Basic UI components (Button, Input, Text)
- **`organisms/`** - Complex, feature-specific components (LoginForm, HabitCard, FeedPost)
- **`ui/`** - Shadcn UI components

**IMPORTANT - Text Rendering:**

Always use the `Text` atom component from `@/components/atoms/Text` for rendering text content instead of plain HTML elements like `<span>`, `<p>`, or `<div>`. The Text component provides:

- Consistent typography variants (h1, h2, h3, h4, body, small, ui-label)
- Mobile-responsive text sizing
- Semantic HTML rendering via the `as` prop

```typescript
import { Text } from '@/components/atoms/Text'

// For labels
<Text as="label" variant="small" className="font-bold text-gray-500">
  Label Text
</Text>

// For body text
<Text variant="body">Regular content</Text>

// For small text
<Text variant="small" className="text-gray-500">
  Helper text
</Text>
```

Never use raw `<span>`, `<p>`, or `<label>` elements with inline text styling. Always prefer the Text atom for consistency.

### Image Storage and Fetching

Always use the `useImages` hook from `@/hooks/useImages` for fetching images from S3 storage. The hook provides:

- Automatic caching via TanStack Query
- Support for multiple resource types: 'story', 'userdata', 'content'
- Batch fetching of multiple images

**Storage paths:**

- Stories: `stories/{storyId}/{fileName}`
- User data: `userdata/{userId}/{fileName}`
- Content: `content/{contentType}/{contentCode}/{country}/{fileName}`
  - contentType is the model name (e.g., ContentNarrative, ContentArticle, ContentTask)

**Example usage:**

```typescript
import { useImages } from '@/hooks/useImages'

// Fetch single image
const { data: imageUrls } = useImages({
  params: {
    resourceType: 'content',
    resourceId: `${contentType}/${contentCode}/${country}`,
    fileName: 'image.png',
  },
  enabled: !!contentType && !!contentCode && !!country,
})

// Fetch multiple images
const { data: imageUrls } = useImages({
  params: {
    resourceType: 'content',
    resourceId: `${contentType}/${contentCode}/${country}`,
    fileNames: ['image1.png', 'image2.png'],
  },
  enabled: fileNames.length > 0,
})
```

**For uploads:** Use `uploadData` from `aws-amplify/storage` directly, but ensure paths match the patterns above.

### SVG Icon Pattern

Import SVGs as React components using `?react` suffix:

```typescript
import IconName from '@/assets/icons/icon.svg?react'
```

Use without suffix for URL imports:

```typescript
import iconUrl from '@/assets/icons/icon.svg'
```

### Path Aliases

TypeScript and Vite are configured with path alias:

- `@/*` maps to `src/*`

Always use `@/` imports for src files rather than relative paths.

## Route Context

Router context is defined in `src/routes/__root.tsx` as `AppContext`:

```typescript
interface AppContext {
  isAuthed: boolean
  onboardingCompleted: boolean
  token: string
  userId: string
  householdId?: string
  userCountry?: string
  userData?: UserProfile
  isAdmin: boolean
}
```

Access it via `useMatches()[0].context` in hooks or components.

## Challenge System

**Architecture:**

1. **Challenge Definition** - `Challenge` model defines metadata, start/end times, category
2. **Challenge Nodes** - `ChallengeNode` defines individual steps with type (narrative, quiz, task, etc.)
3. **Node Transitions** - JSON-defined transitions determine progression logic
4. **User Progress** - `UserChallengeData` tracks current node, stage, attempts
5. **Content** - Nodes reference content by `contentCode`, stored in type-specific models (ContentArticle, ContentQuiz, ContentTask, etc.)

**Server-Side Validation:**

Challenge progression uses the `progressChallenge` Lambda function to:

- Validate quiz answers server-side (prevents cheating)
- Evaluate transition conditions
- Update user progress atomically
- Return next node information

**Dynamic Routing:**

The `/challenges/$id` route automatically redirects to the correct node type:

- `/challenges/$id/nodes/narrative`
- `/challenges/$id/nodes/quiz`
- `/challenges/$id/nodes/task`

## Testing Setup

Tests use Vitest with:

- `@testing-library/react` for component testing
- `jsdom` for DOM environment
- Test files should be colocated with source files

## Common Patterns & Gotchas

1. **Always fetch auth session on app load** - `src/main.tsx` fetches session before rendering router
2. **Router invalidation after auth changes** - Call `router.invalidate()` then `window.location.reload()` after login/logout
3. **Onboarding flow must complete** - Users can't access `_authed` routes until `custom:onboardingCompleted` is true
4. **TanStack Router auto-generates route tree** - Don't manually edit `src/routeTree.gen.ts`
5. **Demo files can be deleted** - Files prefixed with `demo` are examples
6. **Deprecated REST API code** - Some old code may exist in `src/api/`, do not extend it
7. **Type-safe Amplify types** - Use `Schema['ModelName']['type']` for model types

## Backend Features

All features use Amplify Gen 2 backend:

- User profiles and authentication
- Challenges and habit tracking with server-side validation
- Households and groups
- Invites system
- Stories (social feed) with image uploads
- SmartBin recycling tracking
- Content management (articles, quizzes, tasks, etc.)
- Image storage via S3
- Content moderation reports
- Admin panel for content management
