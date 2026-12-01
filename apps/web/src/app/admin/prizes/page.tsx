import Link from 'next/link'
import { redirect } from 'next/navigation'
import { prizePayouts } from '@voting/database'
import { ManagementAction } from '@/components/management-action'
import { batchAdmin } from '@/lib/admin-batches'
import { getCurrentAccount } from '@/lib/auth'
import { getDatabase } from '@/lib/database'

export default async function Prizes({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  if (!await getCurrentAccount()) redirect('/sign-in')
  if (!await batchAdmin()) redirect('/account?admin=denied')
  const status = (await searchParams).status
  const options = ['UNCLAIMED', 'CONTACTED', 'PAID', 'FORFEITED']
  const all = await prizePayouts(getDatabase())
  const prizes = options.includes(status ?? '') ? all.filter((row) => row.payoutStatus === status) : all
  return <section>
    <h1>Prize payouts</h1>
    <nav className="admin-nav" aria-label="Payout status">
      <Link className="button" href="/admin">Admin</Link><Link className="button" href="/admin/prizes">All</Link>
      {options.map((option) => <Link key={option} className="button" href={'?status=' + option}>{option.toLowerCase()}</Link>)}
    </nav>
    {!prizes.length && <p>No payout records in this view.</p>}
    <ul className="context-grid">
      {prizes.map((prize) => <li className="context-card" key={prize.id}>
        <h2>{prize.name}</h2>
        <p>{prize.email}</p><p>Rank {prize.rank} · ₹{prize.prizeAmountInr} · {prize.payoutStatus}</p>
        <p><code>{prize.claimCode}</code></p>
        <ManagementAction endpoint={'/api/v1/admin/prizes/' + prize.id} method="PATCH" field="payoutStatus"
          note="adminNotes" initialNote={prize.adminNotes} labels={prize.payoutStatus === 'PAID'
            ? [['PAID', 'Paid']] : [['CONTACTED', 'Contacted'], ['PAID', 'Paid'], ['FORFEITED', 'Forfeited']]} />
      </li>)}
    </ul>
  </section>
}
