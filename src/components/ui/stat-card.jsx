import { cn } from '@/lib/cn'

/** Kartu angka ringkas. Tanpa nilai, tampil "—" karena belum ada data. */
export function StatCard({ label, value, hint = 'Belum ada data', icon: Icon, tone = 'default', className, onClick }) {
  // Dengan onClick, kartu menjadi tombol (mis. membuka daftar yang dirangkum angkanya).
  const Root = onClick ? 'button' : 'div'
  return (
    <Root {...(onClick ? { type: 'button', onClick } : {})} data-tone={tone} className={cn('dh-card stat-card min-w-0 p-3 sm:p-4', onClick && 'w-full cursor-pointer text-left transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-pena', className)}>
      <div className="flex min-w-0 items-center justify-between gap-2 text-xs font-medium text-tinta-redup">
        <span className="min-w-0">{label}</span>
        {Icon ? (
          <span className={cn('stat-ikon flex size-8 shrink-0 items-center justify-center rounded-lg', tone === 'danger' ? 'bg-bahaya/8 text-bahaya' : 'bg-pena/8 text-pena')}>
            <Icon className="size-4" aria-hidden="true" />
          </span>
        ) : null}
      </div>
      <p className="stat-value mt-2 text-xl leading-tight font-semibold tracking-tight text-tinta tabular-nums break-words sm:text-2xl">
        {value ?? '—'}
      </p>
      <p className="mt-1 text-[11px] leading-snug text-tinta-redup">{hint}</p>
    </Root>
  )
}
