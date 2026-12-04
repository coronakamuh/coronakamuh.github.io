import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/dialog'
import { FormMessage } from '@/components/ui/form-error'
import { formatAngka, formatRupiah } from '@/lib/format'

const nameOf = (brand) => String(brand || '').trim() || 'Tanpa brand'
const keyOf = (brand) => nameOf(brand).toLocaleLowerCase('id-ID')

/** Brand yang ada pada baris penjualan (abjad), lengkap dengan jumlah transaksi dan nilainya. */
function groupBrands(rows) {
  const map = new Map()
  for (const row of rows) {
    const key = keyOf(row.brand)
    const entry = map.get(key) ?? { key, name: nameOf(row.brand), count: 0, total: 0 }
    entry.count += 1
    entry.total += row.total
    map.set(key, entry)
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'id-ID'))
}

/** Label brand untuk nama berkas. Kosong = semua brand. */
export function brandLabel(names, totalBrands) {
  if (names.length === totalBrands) return ''
  if (names.length <= 3) return names.join('+')
  return `${names.length}-brand`
}

/**
 * Pilih brand yang dimasukkan ke Excel Penjualan (daftar centang + pilihan "Semua brand").
 * rows: semua penjualan pada periode (semua brand). preselect: nama brand yang sedang difilter di halaman (kosong = semua).
 * onExport(rowsTerpilih, labelBrand) boleh async; bila gagal, pesan tampil di dalam dialog dan pilihan tetap.
 */
export function ExportExcelDialog({ rows, preselect = '', onOpenChange, onExport }) {
  const brands = useMemo(() => groupBrands(rows), [rows])
  const [selected, setSelected] = useState(() => {
    const wanted = preselect ? brands.find((brand) => brand.key === keyOf(preselect)) : null
    return new Set(wanted ? [wanted.key] : brands.map((brand) => brand.key))
  })
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  const all = selected.size === brands.length
  const partial = selected.size > 0 && !all
  const chosen = brands.filter((brand) => selected.has(brand.key))
  const count = chosen.reduce((sum, brand) => sum + brand.count, 0)
  const total = chosen.reduce((sum, brand) => sum + brand.total, 0)

  const toggleAll = () => setSelected(all ? new Set() : new Set(brands.map((brand) => brand.key)))
  const toggle = (key) =>
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  async function handleSubmit(event) {
    event.preventDefault()
    if (pending || selected.size === 0) return
    setPending(true)
    setError('')
    try {
      await onExport(
        rows.filter((row) => selected.has(keyOf(row.brand))),
        brandLabel(chosen.map((brand) => brand.name), brands.length),
      )
      onOpenChange(false)
    } catch (failure) {
      setError(failure?.message || 'Gagal membuat Excel. Coba lagi.')
      setPending(false)
    }
  }

  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!pending) onOpenChange(open)
      }}
      title="Unduh Excel Penjualan"
      description="Pilih brand yang dimasukkan ke laporan."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
        <div className="rounded-lg border border-garis">
          <label className="flex cursor-pointer items-center gap-3 border-b border-garis px-3 py-2.5 text-sm font-semibold">
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-tombol"
              checked={all}
              ref={(element) => {
                if (element) element.indeterminate = partial
              }}
              onChange={toggleAll}
              disabled={pending}
            />
            <span className="flex-1">Semua brand</span>
            <span className="text-xs font-normal text-tinta-redup tabular-nums">{brands.length} brand</span>
          </label>
          <ul className="max-h-64 divide-y divide-garis-halus overflow-y-auto" aria-label="Daftar brand">
            {brands.map((brand) => (
              <li key={brand.key}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-garis-halus/60">
                  <input type="checkbox" className="size-4 shrink-0 accent-tombol" checked={selected.has(brand.key)} onChange={() => toggle(brand.key)} disabled={pending} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{brand.name}</span>
                    <span className="block text-xs text-tinta-redup tabular-nums">
                      {formatAngka(brand.count)} transaksi · {formatRupiah(brand.total)}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>

        <p className="rounded-lg bg-kertas px-2.5 py-2 text-xs leading-snug text-tinta-redup" aria-live="polite">
          {selected.size === 0
            ? 'Pilih minimal satu brand.'
            : `${selected.size} dari ${brands.length} brand · ${formatAngka(count)} transaksi · ${formatRupiah(total)}`}
        </p>
        <FormMessage>{error}</FormMessage>

        <div className="flex gap-2">
          <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)} disabled={pending}>
            Batal
          </Button>
          <Button type="submit" className="flex-1" disabled={pending || selected.size === 0}>
            <Download />
            {pending ? 'Menyiapkan…' : 'Unduh Excel'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
