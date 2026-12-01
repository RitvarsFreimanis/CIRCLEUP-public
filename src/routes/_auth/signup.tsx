import { createFileRoute } from '@tanstack/react-router'

import { SignupForm } from '@/components/organisms/SignupForm'

export const Route = createFileRoute('/_auth/signup')({
  component: SignUpPage,
})

export function SignUpPage() {
  return <SignupForm />
}
