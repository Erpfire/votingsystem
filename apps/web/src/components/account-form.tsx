'use client'

import { useActionState, type ReactNode } from 'react'

type ActionState = { error?: string; success?: string }

export function AccountForm({ action, label, children }: {
  action: (state: ActionState, data: FormData) => Promise<ActionState>
  label: string
  children: ReactNode
}) {
  const [state, submit, pending] = useActionState(action, {})
  return (
    <form action={submit} className="account-form">
      {children}
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {state.success && <p className="form-success" role="status">{state.success}</p>}
      <button className="button button-primary" type="submit" disabled={pending}>
        {pending ? 'Please wait…' : label}
      </button>
    </form>
  )
}
