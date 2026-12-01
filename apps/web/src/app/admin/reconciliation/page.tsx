import Link from 'next/link'
import { redirect } from 'next/navigation'
import { activeReconciliationAlerts, contentIndex } from '@voting/database'
import { ReconciliationRun } from '@/components/reconciliation-run'
import { batchAdmin } from '@/lib/admin-batches'
import { getCurrentAccount } from '@/lib/auth'
import { getDatabase, getDefaultLocale } from '@/lib/database'

export default async function Reconciliation() {
  if (!await getCurrentAccount()) redirect('/sign-in')
  if (!await batchAdmin()) redirect('/account?admin=denied')
  const db = getDatabase()
  const { id } = await getDefaultLocale()
  const [alerts, content] = await Promise.all([activeReconciliationAlerts(db), contentIndex(db, id)])
  const label = (comparisonId: string, contestantId: string) => {
    const match = content.comparisons.find(({ record }) => record.id === comparisonId)
    const contestant = content.contestants.find(({ record }) => record.id === contestantId)
    return [match?.translation?.title ?? comparisonId, contestant?.translation?.name ?? contestantId].join(' · ')
  }

  return <section>
    <h1>Vote reconciliation</h1>
    <Link className="text-link" href="/admin">Admin</Link>
    <ReconciliationRun />
    {alerts.length === 0 ? <p>No open discrepancies.</p> : <ul className="context-grid">
      {alerts.map((alert) => <li className="context-card" key={alert.id}>
        <h2>{label(alert.comparisonId, alert.contestantId)}</h2>
        <p>Online ledger: {alert.expectedOnline.toLocaleString()} expected, {alert.actualOnline.toLocaleString()} counted</p>
        <p>Collected releases: {alert.expectedOffline.toLocaleString()} expected, {alert.actualOffline.toLocaleString()} counted</p>
      </li>)}
    </ul>}
  </section>
}
