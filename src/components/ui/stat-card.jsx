import { cn } from '@/lib/cn'

/** Kartu angka ringkas. Tanpa nilai, tampil "—" karena belum ada data. */
export function StatCard({ label, value, hint = 'Belum ada data', icon: Icon, tone = 'default', compact = false, className, onClick }) {
  // Dengan onClick, kartu menjadi tombol (mis. membuka daftar yang dirangkum angkanya).
  const Root = onClick ? 'button' : 'div'
  return (
    <Root {...(onClick ? { type: 'button', onClick } : {})} data-tone={tone} {...(compact ? { 'data-compact': '' } : {})} className={cn('dh-card stat-card min-w-0', compact ? 'p-2.5' : 'p-3 sm:p-4', onClick && 'w-full cursor-pointer text-left transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-pena', className)}>
      <div className="flex min-w-0 items-center justify-between gap-2 text-xs font-medium text-tinta-redup">
        <span className="min-w-0">{label}</span>
        {Icon ? (
          <span className={cn('stat-ikon flex shrink-0 items-center justify-center rounded-lg', compact ? 'size-6' : 'size-8', tone === 'danger' ? 'bg-bahaya/8 text-bahaya' : 'bg-pena/8 text-pena')}>
            <Icon className={compact ? 'size-3.5' : 'size-4'} aria-hidden="true" />
          </span>
        ) : null}
      </div>
      <p style={compact ? { padding: '0.1rem 0.5rem' } : undefined} className={cn('stat-value font-semibold tracking-tight text-tinta tabular-nums break-words', compact ? 'mt-1 text-lg leading-tight' : 'mt-2 text-xl leading-tight sm:text-2xl')}>
        {value ?? '—'}
      </p>
      <p className={cn('text-[11px] leading-snug text-tinta-redup', compact ? 'mt-0.5 truncate' : 'mt-1')}>{hint}</p>
    </Root>
  )
}
