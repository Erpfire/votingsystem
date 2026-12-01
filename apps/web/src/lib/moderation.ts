import { hasRole } from '@voting/database'
import { getCurrentAccount } from './auth'

export async function moderator() {
  const account = await getCurrentAccount()
  return account && hasRole(account, ['SUPER_ADMIN', 'ADMIN', 'MODERATOR']) ? account : null
}
