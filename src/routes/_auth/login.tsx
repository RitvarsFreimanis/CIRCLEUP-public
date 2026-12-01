import { createFileRoute } from '@tanstack/react-router'

import { LoginForm } from '@/components/organisms/LoginForm'

export const Route = createFileRoute('/_auth/login')({
  component: LoginPage,
})

export function LoginPage() {
  return <LoginForm />
}
