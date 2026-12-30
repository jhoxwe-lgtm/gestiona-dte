import { redirect } from 'next/navigation'
import { getCurrentSession } from '@/lib/auth'
import { sanitizeRedirectPath } from '@/modules/auth/domain/session.rules'
import { LoginForm } from './login-form'

export const dynamic = 'force-dynamic'

interface LoginPageProps {
  searchParams: Promise<{ next?: string; reason?: string }>
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await getCurrentSession({ touch: false })
  const params = await searchParams
  const nextPath = sanitizeRedirectPath(params.next)

  if (session) {
    redirect(nextPath)
  }

  return <LoginForm nextPath={nextPath} reason={params.reason} />
}
