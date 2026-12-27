import { useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { Modal } from '@/components/ui/dialog'
import { FormMessage } from '@/components/ui/form-error'
import { Segmented } from '@/components/ui/segmented'
import { formatDisplay, todayISO } from '@/lib/date'
import { RECAP_DEFAULT_DAYS, RECAP_MAX_DAYS, defaultRange, rangeDays } from '@/lib/rekap-rentang'

const formatOptions = [
  { value: 'pdf', label: 'PDF' },
  { value: 'xlsx', label: 'Excel' },
]

/**
 * Pilih format, (opsional) rentang tanggal rekap stok, dan brand yang ikut. Kosong = default 30 hari terakhir, semua brand.
 * Tiap brand yang ikut boleh diberi rentang tanggal sendiri (di dalam rentang rekap); di luar itu selnya kosong.
 * onExport(format, range | null, plan | null): plan = [{ brand, from, to }] atau null bila semua brand dan tanpa rentang khusus.
 */
export function ExportRekapDialog({ open, onOpenChange, pending, onExport, brandNames = [] }) {
  const [format, setFormat] = useState('pdf')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [error, setError] = useState('')
  const [excluded, setExcluded] = useState(() => new Set()) // brand yang tidak ikut
  const [custom, setCustom] = useState({}) // { [brand]: { from, to } }
  const [expanded, setExpanded] = useState(() => new Set()) // brand yang kotak tanggalnya terbuka
  const today = todayISO()
  const effective = from && to ? { from, to } : defaultRange(today)
  const included = brandNames.filter((name) => !excluded.has(name))
  const allIncluded = brandNames.length > 0 && included.length === brandNames.length
  const toggleBrand = (name) =>
    setExcluded((current) => {
      const next = new Set(current)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  const toggleOpen = (name) =>
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  const setRange = (name, key, value) => setCustom((current) => ({ ...current, [name]: { ...current[name], [key]: value } }))

  const days = from && to ? rangeDays(from, to) : 0
  const hint = from && to ? `Rekap harian ${formatDisplay(from)} – ${formatDisplay(to)} (${days} hari).` : `Kosong = default: rekap harian ${RECAP_DEFAULT_DAYS} hari terakhir.`

  function handleSubmit(event) {
    event.preventDefault()
    if (event.currentTarget.querySelector('[aria-invalid="true"]')) return setError('Perbaiki tanggal yang salah dulu.')
    if (Boolean(from) !== Boolean(to)) return setError('Isi kedua tanggal, atau kosongkan keduanya.')
    if (from && to && from > to) return setError('Tanggal awal tidak boleh setelah tanggal akhir.')
    if (days > RECAP_MAX_DAYS) return setError(`Rentang maksimal ${RECAP_MAX_DAYS} hari agar file tetap terbaca.`)
    if (brandNames.length > 0 && included.length === 0) return setError('Pilih minimal satu brand.')
    for (const name of included) {
      const own = custom[name] ?? {}
      if (Boolean(own.from) !== Boolean(own.to)) return setError(`${name}: isi kedua tanggal, atau kosongkan keduanya.`)
      if (own.from && own.to && own.from > own.to) return setError(`${name}: tanggal awal tidak boleh setelah tanggal akhir.`)
      if (own.from && (own.from < effective.from || own.to > effective.to)) return setError(`${name}: rentang harus berada di dalam rentang rekap.`)
    }
    setError('')
    const hasOwn = included.some((name) => custom[name]?.from && custom[name]?.to)
    const plan = allIncluded && !hasOwn ? null : included.map((name) => ({ brand: name, from: custom[name]?.from ?? '', to: custom[name]?.to ?? '' }))
    onExport(format, from && to ? { from, to } : null, plan)
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Ekspor Rekap Stok" description="Pilih format dan rentang tanggal.">
      <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-4" noValidate>
        <div>
          <p className="mb-1.5 text-[11px] font-bold tracking-wide text-tinta-redup uppercase">Format</p>
          <Segmented label="Format file" value={format} onValueChange={setFormat} options={formatOptions} />
        </div>
        <div>
          <p className="mb-1.5 text-[11px] font-bold tracking-wide text-tinta-redup uppercase">Rentang tanggal (opsional)</p>
          <div className="grid grid-cols-2 gap-2">
            <DatePicker id="export-dari" aria-label="Dari tanggal" placeholder="Dari tanggal" value={from} onChange={setFrom} max={to || today} />
            <DatePicker id="export-sampai" aria-label="Sampai tanggal" placeholder="Sampai tanggal" value={to} onChange={setTo} min={from || undefined} max={today} />
          </div>
          <p className="mt-2 rounded-lg bg-kertas px-2.5 py-2 text-xs leading-snug text-tinta-redup">{hint}</p>
        </div>
        {brandNames.length > 0 ? (
          <div>
            <p className="mb-1.5 text-[11px] font-bold tracking-wide text-tinta-redup uppercase">Brand yang dimasukkan</p>
            <div className="rounded-lg border border-garis">
              <label className="flex cursor-pointer items-center gap-3 border-b border-garis px-3 py-2.5 text-sm font-semibold">
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-tombol"
                  checked={allIncluded}
                  ref={(element) => {
                    if (element) element.indeterminate = included.length > 0 && !allIncluded
                  }}
                  onChange={() => setExcluded(allIncluded ? new Set(brandNames) : new Set())}
                />
                <span className="flex-1">Semua brand</span>
                <span className="text-xs font-normal text-tinta-redup tabular-nums">{included.length} dari {brandNames.length}</span>
              </label>
              <ul className="max-h-56 divide-y divide-garis-halus overflow-y-auto" aria-label="Daftar brand">
                {brandNames.map((name) => {
                  const on = !excluded.has(name)
                  const own = custom[name] ?? {}
                  const open = on && expanded.has(name)
                  return (
                    <li key={name}>
                      <div className="flex items-center gap-3 px-3 py-2 text-sm">
                        <input type="checkbox" id={`brand-${name}`} className="size-4 shrink-0 accent-tombol" checked={on} onChange={() => toggleBrand(name)} />
                        <label htmlFor={`brand-${name}`} className="min-w-0 flex-1 cursor-pointer">
                          <span className="block truncate font-medium">{name}</span>
                          {on && own.from && own.to ? (
                            <span className="block text-xs text-pena tabular-nums">
                              {formatDisplay(own.from)} – {formatDisplay(own.to)}
                            </span>
                          ) : null}
                        </label>
                        {on ? (
                          <button type="button" onClick={() => toggleOpen(name)} aria-expanded={open} className="shrink-0 rounded-md px-2 py-1 text-xs font-semibold text-pena hover:bg-garis-halus">
                            {open ? 'Tutup' : own.from && own.to ? 'Ubah tanggal' : 'Atur tanggal'}
                          </button>
                        ) : null}
                      </div>
                      {open ? (
                        <div className="grid grid-cols-2 gap-2 px-3 pb-3 pl-10">
                          <DatePicker id={`brand-dari-${name}`} aria-label={`${name}: dari tanggal`} placeholder="Dari tanggal" value={own.from ?? ''} onChange={(value) => setRange(name, 'from', value)} min={effective.from} max={own.to || effective.to} />
                          <DatePicker id={`brand-sampai-${name}`} aria-label={`${name}: sampai tanggal`} placeholder="Sampai tanggal" value={own.to ?? ''} onChange={(value) => setRange(name, 'to', value)} min={own.from || effective.from} max={effective.to} />
                          <p className="col-span-2 text-xs text-tinta-redup">Kosong = seluruh rentang rekap. Di luar tanggal ini, selnya dikosongkan.</p>
                        </div>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
        ) : null}
        <FormMessage>{error}</FormMessage>
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)} disabled={pending}>
            Batal
          </Button>
          <Button type="submit" className="flex-1" disabled={pending}>
            <Download />
            {pending ? 'Menyiapkan…' : `Ekspor ${format === 'pdf' ? 'PDF' : 'Excel'}`}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
