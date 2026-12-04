import { useMemo, useState } from 'react'
import * as Tabs from '@radix-ui/react-tabs'
import { Download, FileText, ImageDown, Receipt, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { NamaBarang } from '@/components/ui/nama-barang'
import { ErrorNotice } from '@/components/ui/notice'
import { useAsync } from '@/hooks/use-async'
import { cn } from '@/lib/cn'
import { importSegar } from '@/lib/import-segar'
import { formatAngka, formatRupiah } from '@/lib/format'
import { getSalesExport } from '@/services/queries'

const NO_BRAND = 'Tanpa brand'
const nameOf = (brand) => String(brand || '').trim() || NO_BRAND

/** Satu tab per brand (abjad, "Tanpa brand" terakhir). Tiap brand: tanggal terbaru di atas, lalu total harian. */
function groupByBrand(rows) {
  const map = new Map()
  for (const row of rows) {
    const name = nameOf(row.brand)
    const key = name.toLocaleLowerCase('id-ID')
    if (!map.has(key)) map.set(key, { key, name, items: [] })
    map.get(key).items.push(row)
  }
  const brands = [...map.values()].sort((a, b) => {
    if (a.name === NO_BRAND) return 1
    if (b.name === NO_BRAND) return -1
    return a.name.localeCompare(b.name, 'id-ID')
  })
  for (const brand of brands) {
    brand.items.sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.id - a.id)
    brand.days = []
    for (const item of brand.items) {
      const last = brand.days[brand.days.length - 1]
      if (last && last.date === item.date) last.items.push(item)
      else brand.days.push({ date: item.date, items: [item] })
    }
    for (const day of brand.days) day.total = day.items.reduce((sum, item) => sum + item.total, 0)
    brand.units = brand.items.reduce((sum, item) => sum + item.qty, 0)
    brand.revenue = brand.items.reduce((sum, item) => sum + item.total, 0)
  }
  return brands
}

function Figure({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-bold tracking-wide text-tinta-redup uppercase">{label}</p>
      <p className="text-base font-bold tabular-nums sm:text-xl">{value}</p>
    </div>
  )
}

/** Penjualan satu bulan per brand: tab seperti browser, tiap tab satu tabel berisi semua baris bulan itu tanpa halaman. */
export function PenjualanPerBrand({ from, to, monthLabel }) {
  const data = useAsync(() => getSalesExport({ from, to }), [from, to])
  const brands = useMemo(() => groupByBrand(data.data ?? []), [data.data])
  const [active, setActive] = useState('')
  const [exporting, setExporting] = useState('')
  const current = brands.find((brand) => brand.key === active) ?? brands[0]

  async function handleImage(kind) {
    if (exporting || !current) return
    setExporting(kind)
    try {
      const { renderBrandImage, saveImage, shareImage } = await importSegar(() => import('@/features/penjualan/gambar-brand'))
      const blob = await renderBrandImage(current, monthLabel)
      const fileName = `Penjualan ${current.name} ${monthLabel}.png`
      if (kind === 'png') {
        saveImage(blob, fileName)
        toast.success('Gambar tersimpan', { description: fileName })
      } else {
        const caption = `Penjualan ${current.name} ${monthLabel}\n${formatAngka(current.items.length)} transaksi, ${formatAngka(current.units)} unit, ${formatRupiah(current.revenue)}`
        const result = await shareImage(blob, fileName, caption)
        if (result === 'disimpan') toast.info('Gambar tersimpan, lampirkan di WhatsApp', { description: 'Perangkat ini tidak bisa mengirim gambar langsung.' })
      }
    } catch (failure) {
      toast.error('Gagal membuat gambar', { description: failure.message })
    } finally {
      setExporting('')
    }
  }

  async function handleExport(kind) {
    if (exporting || !current) return
    setExporting(kind)
    try {
      const { exportSalesExcel, exportSalesPdf } = await importSegar(() => import('@/features/penjualan/export-penjualan'))
      const filter = { from, to, brand: current.name }
      if (kind === 'xlsx') exportSalesExcel(current.items, filter)
      else await exportSalesPdf(current.items, filter)
    } catch (failure) {
      toast.error('Ekspor gagal', { description: failure.message })
    } finally {
      setExporting('')
    }
  }

  if (data.error) return <ErrorNotice error={data.error} onRetry={data.reload} />
  if (!data.data) return <p className="p-4 text-sm text-tinta-redup">Memuat data</p>
  if (brands.length === 0) {
    return (
      <div className="dh-card">
        <EmptyState icon={Receipt} title="Belum ada penjualan" description={`Tidak ada penjualan pada ${monthLabel}.`} />
      </div>
    )
  }

  return (
    <Tabs.Root value={current.key} onValueChange={setActive}>
      <Tabs.List aria-label="Brand" className="-mb-px flex items-end gap-0.5 overflow-x-auto px-2 pt-1">
        {brands.map((brand) => (
          <Tabs.Trigger
            key={brand.key}
            value={brand.key}
            className={cn(
              'relative inline-flex min-h-11 shrink-0 items-center gap-2 rounded-t-xl border border-transparent px-3.5 text-sm whitespace-nowrap text-tinta-redup transition-colors hover:text-tinta sm:px-4',
              'data-[state=active]:z-10 data-[state=active]:border-garis data-[state=active]:border-b-lembar data-[state=active]:bg-lembar data-[state=active]:font-bold data-[state=active]:text-pena',
              'data-[state=inactive]:bg-kertas/60',
            )}
          >
            {brand.name}
            <span className="rounded-full bg-garis-halus px-1.5 text-[11px] font-semibold tabular-nums">{formatAngka(brand.items.length)}</span>
          </Tabs.Trigger>
        ))}
      </Tabs.List>

      {brands.map((brand) => (
        <Tabs.Content key={brand.key} value={brand.key} className="dh-card overflow-hidden outline-none">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-garis-halus p-3 sm:px-5 sm:py-4">
            <div className="flex flex-wrap gap-x-7 gap-y-2">
              <Figure label="Transaksi" value={formatAngka(brand.items.length)} />
              <Figure label="Unit" value={formatAngka(brand.units)} />
              <Figure label="Omzet" value={formatRupiah(brand.revenue)} />
            </div>
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
              <Button variant="outline" className="flex-1" onClick={() => handleExport('xlsx')} disabled={Boolean(exporting)}>
                <Download />
                {exporting === 'xlsx' ? 'Menyiapkan…' : 'Excel'}
              </Button>
              <Button variant="outline" className="flex-1" onClick={() => handleExport('pdf')} disabled={Boolean(exporting)}>
                <FileText />
                {exporting === 'pdf' ? 'Menyiapkan…' : 'PDF'}
              </Button>
              <Button variant="outline" className="flex-1" onClick={() => handleImage('png')} disabled={Boolean(exporting)}>
                <ImageDown />
                {exporting === 'png' ? 'Menyiapkan…' : 'Gambar'}
              </Button>
              <Button variant="outline" className="flex-1" onClick={() => handleImage('wa')} disabled={Boolean(exporting)}>
                <Share2 />
                {exporting === 'wa' ? 'Menyiapkan…' : 'WhatsApp'}
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[20rem] border-collapse text-sm">
              <caption className="sr-only">
                Penjualan {brand.name}, {monthLabel}
              </caption>
              <thead>
                <tr className="bg-kertas text-left text-[11px] font-bold tracking-wide text-tinta-redup uppercase">
                  <th scope="col" className="px-3 py-2.5 sm:px-5">Barang</th>
                  <th scope="col" className="px-2 py-2.5 text-right sm:px-3">Qty</th>
                  <th scope="col" className="px-2 py-2.5 text-right sm:px-3">Harga</th>
                  <th scope="col" className="px-3 py-2.5 text-right sm:px-5">Total</th>
                </tr>
              </thead>
              {brand.days.map((day) => (
                <tbody key={day.date} className="border-t border-garis">
                  <tr className="bg-kertas/70 font-bold">
                    <th scope="rowgroup" colSpan={3} className="px-3 py-2 text-left sm:px-5">
                      {`${day.date.slice(8, 10)}/${day.date.slice(5, 7)}/${day.date.slice(0, 4)}`}
                    </th>
                    <td className="px-3 py-2 text-right tabular-nums sm:px-5">{formatRupiah(day.total)}</td>
                  </tr>
                  {day.items.map((item) => (
                    <tr key={item.id} className="border-t border-garis-halus align-top">
                      <td className="px-3 py-2.5 break-words sm:px-5">
                        <NamaBarang name={item.item} />
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums sm:px-3">{formatAngka(item.qty)}</td>
                      <td className="px-2 py-2.5 text-right whitespace-nowrap tabular-nums sm:px-3">{formatRupiah(item.price)}</td>
                      <td className="px-3 py-2.5 text-right font-semibold whitespace-nowrap tabular-nums sm:px-5">{formatRupiah(item.total)}</td>
                    </tr>
                  ))}
                </tbody>
              ))}
              <tfoot>
                <tr className="border-t-2 border-pena bg-kertas font-bold">
                  <td className="px-3 py-3 uppercase sm:px-5">Total {brand.name}</td>
                  <td className="px-2 py-3 text-right tabular-nums sm:px-3">{formatAngka(brand.units)}</td>
                  <td />
                  <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums sm:px-5">{formatRupiah(brand.revenue)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Tabs.Content>
      ))}
    </Tabs.Root>
  )
}
