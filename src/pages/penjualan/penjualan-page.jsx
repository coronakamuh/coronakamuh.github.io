import { useEffect, useState } from 'react'
import { Copy, Download, FileText, Pencil, Receipt, Search, ShoppingCart, TrendingUp, X } from 'lucide-react'
import { toast } from 'sonner'
import { PageTitle } from '@/components/layout/page-title'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { Input } from '@/components/ui/field'
import { NamaBarang } from '@/components/ui/nama-barang'
import { ErrorNotice } from '@/components/ui/notice'
import { Pager } from '@/components/ui/pager'
import { Segmented } from '@/components/ui/segmented'
import { Select } from '@/components/ui/select'
import { EditPenjualanDialog } from '@/features/penjualan/edit-penjualan-dialog'
import { ExportExcelDialog } from '@/features/penjualan/export-excel-dialog'
import { PanelPenjualan } from '@/features/penjualan/panel-penjualan'
import { PenjualanForm } from '@/features/penjualan/penjualan-form'
import { PenjualanPerBrand } from '@/features/penjualan/per-brand'
import { RekapBulanan } from '@/features/penjualan/rekap-bulanan'
import { TabelRingkas } from '@/features/penjualan/tabel-ringkas'
import { useAsync } from '@/hooks/use-async'
import { cn } from '@/lib/cn'
import { importSegar } from '@/lib/import-segar'
import { formatAngka, formatRupiah } from '@/lib/format'
import { addDaysISO, dayMonthLabel as dayLabel, monthNames, monthRange, todayISO } from '@/lib/date'
import { usePencarianAwal } from '@/lib/pencarian-awal'
import { getSalesExport, getSalesDaysPage, getSalesStartMonth, getSalesSummary, getStockData } from '@/services/queries'

// Daftar penjualan dibagi per hari: satu halaman = 4 hari (semua transaksi pada hari-hari itu).
const DAYS_PER_PAGE = 4

const tabOptions = [
  { value: 'transaksi', label: 'Transaksi' },
  { value: 'rekap', label: 'Rekap bulanan' },
  { value: 'brand', label: 'Per brand' },
]
function buildMonthOptions(startMonth, currentMonth) {
  const first = startMonth && startMonth <= currentMonth ? startMonth : currentMonth
  const options = []
  let [year, month] = first.split('-').map(Number)
  const [endYear, endMonth] = currentMonth.split('-').map(Number)

  while (year < endYear || (year === endYear && month <= endMonth)) {
    const value = `${year}-${String(month).padStart(2, '0')}`
    options.push({ value, label: `${monthNames[month - 1]} ${year}` })
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
  return options
}

export function PenjualanPage() {
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState(null)
  const [panelVersion, setPanelVersion] = useState(0)
  const [tab, setTab] = useState('transaksi')
  // Mode tabel transaksi: 1 = daftar biasa, 2 = tabel ringkas. Diingat di perangkat ini.
  const [mode, setMode] = useState(() => {
    try {
      return localStorage.getItem('dh-mode-transaksi') === '2' ? 2 : 1
    } catch {
      return 1
    }
  })
  function gantiMode() {
    const next = mode === 1 ? 2 : 1
    setMode(next)
    try {
      localStorage.setItem('dh-mode-transaksi', String(next))
    } catch {
      // penyimpanan diblokir: mode tetap berganti, hanya tidak diingat
    }
  }
  const currentMonth = todayISO().slice(0, 7)
  const [selectedMonth, setSelectedMonth] = useState(() => todayISO().slice(0, 7))
  const [brand, setBrand] = useState('')
  // Pencarian nama barang: `query` mengikuti ketikan, `search` dipakai untuk mengambil data (jeda 0,3 detik).
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  usePencarianAwal('penjualan', (q) => {
    setTab('transaksi')
    setQuery(q)
  })
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300)
    return () => clearTimeout(timer)
  }, [query])

  const salesStart = useAsync(getSalesStartMonth, [])
  const { start: from, next } = monthRange(`${selectedMonth}-01`)
  const to = addDaysISO(next, -1)
  const filter = { from, to, brand }
  const sales = useAsync(
    // Mode 2 menampilkan seluruh bulan sekaligus (paling banyak 31 hari), tanpa halaman.
    () => getSalesDaysPage({ page: mode === 2 ? 1 : page, days: mode === 2 ? 31 : DAYS_PER_PAGE, ...filter, q: search }),
    [mode, page, filter.from, filter.to, filter.brand, search],
  )
  useEffect(() => setPage(1), [selectedMonth, brand, search])
  const todaySummary = useAsync(() => getSalesSummary({ from: todayISO(), to: todayISO() }), [])

  const [exporting, setExporting] = useState('')
  const [excelPick, setExcelPick] = useState(null) // { rows, filter }: dialog pilih brand untuk Excel
  const [copyingDay, setCopyingDay] = useState('')
  async function handleExport(kind, exportFilter = filter) {
    if (exporting) return
    setExporting(kind)
    try {
      // Excel: ambil semua brand pada periode, lalu brand yang dimasukkan dipilih di dialog.
      const rows = await getSalesExport(kind === 'xlsx' ? { ...exportFilter, brand: '' } : exportFilter) // semua halaman
      if (rows.length === 0) toast.info('Tidak ada penjualan untuk diekspor')
      else if (kind === 'xlsx') setExcelPick({ rows, filter: exportFilter })
      else {
        const { exportSalesPdf } = await importSegar(() => import('@/features/penjualan/export-penjualan'))
        await exportSalesPdf(rows, exportFilter)
      }
    } catch (failure) {
      toast.error('Ekspor gagal', { description: failure.message })
    } finally {
      setExporting('')
    }
  }
  async function confirmExcel(rows, brandName) {
    const { exportSalesExcel } = await importSegar(() => import('@/features/penjualan/export-penjualan'))
    exportSalesExcel(rows, { ...excelPick.filter, brand: brandName })
  }
  async function handleCopyDay(date) {
    if (copyingDay) return
    setCopyingDay(date)
    try {
      const rows = await getSalesExport({ from: date, to: date, brand })
      if (rows.length === 0) {
        toast.info('Tidak ada penjualan pada tanggal ini')
        return
      }
      const dateLabel = `${date.slice(8, 10)}/${date.slice(5, 7)}`
      const lines = rows.map((row) => `*${row.item}* [${formatAngka(row.qty)}] _${formatRupiah(row.price)}_`)
      await navigator.clipboard.writeText([`*${dateLabel}*`, lines.join('\n\n')].join('\n'))
      toast.success('Daftar penjualan berhasil disalin', { description: dateLabel })
    } catch (failure) {
      toast.error('Gagal menyalin daftar penjualan', { description: failure.message || 'Clipboard tidak dapat diakses' })
    } finally {
      setCopyingDay('')
    }
  }

  const stock = useAsync(() => getStockData({ termasukArsip: true }), [])
  const items = stock.data?.items ?? []
  const itemsAktif = items.filter((item) => !item.archived)
  const waiting = sales.loading && !sales.data

  const brandOptions = [{ value: '', label: 'Semua brand' }, ...(stock.data?.brands ?? []).map((entry) => ({ value: entry.name, label: entry.name }))]

  // Rincian qty × harga = total ditempatkan di sisi kanan, tepat di bawah tombol edit.
  const columns = [
    { key: 'date', label: 'Tgl', className: 'w-[8%] whitespace-nowrap', render: (row) => <span className="whitespace-nowrap">{row.date.slice(8, 10)}/{row.date.slice(5, 7)}</span> },
    {
      key: 'item',
      label: 'Barang',
      className: 'w-[57%] min-w-0',
      render: (row) => (
        <span className="block min-w-0 overflow-hidden text-ellipsis whitespace-nowrap @xl:overflow-visible @xl:whitespace-normal @xl:break-words" title={row.item}><NamaBarang name={row.item} /></span>
      ),
    },
    {
      key: 'stock',
      label: 'Sisa',
      align: 'right',
      className: 'w-[8%] whitespace-nowrap hidden sm:table-cell',
      mobileHidden: true,
      render: (row) => <span className={row.stock < 0 ? 'text-bahaya' : undefined}>{formatAngka(row.stock)}</span>,
    },
    {
      key: 'actions',
      label: 'Rincian / Aksi',
      align: 'right',
      className: 'w-[27%]',
      render: (row) => (
        <div className="flex flex-col items-end gap-0.5">
          <Button variant="ghost" size="icon-sm" className="-my-1" onClick={() => setEditing(row)} disabled={items.length === 0} aria-label="Ubah penjualan" title="Ubah penjualan">
            <Pencil size={15} />
          </Button>
          <span className="whitespace-nowrap text-xs font-semibold tabular-nums">{formatAngka(row.qty)} × {formatRupiah(row.price)} = {formatRupiah(row.total)}</span>
        </div>
      ),
    },
  ]

  function refresh() {
    sales.reload()
    stock.reload()
    todaySummary.reload()
    setPanelVersion((value) => value + 1)
  }

  const todayText = todaySummary.error ? '—' : todaySummary.data ? formatRupiah(todaySummary.data.revenue) : '…'
  // Kelompok per tanggal (tampilan HP): jumlah dan total dihitung dari baris yang sedang tampil.
  const saleRows = sales.data ? sales.data.rows : []
  const byDate = {}
  for (const sale of saleRows) {
    const day = (byDate[sale.date] ??= { count: 0, total: 0 })
    day.count += 1
    day.total += sale.total
  }
  const emptyDescription = search ? 'Tidak ada barang yang cocok dengan pencarian pada bulan dan brand yang dipilih.' : 'Belum ada penjualan pada bulan dan brand yang dipilih.'

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_19rem] xl:items-start xl:gap-5">
    <div className="min-w-0 space-y-3">
      {/* Judul + ringkasan hari ini */}
      <PageTitle
        icon={ShoppingCart}
        title="Penjualan"
        description="Pencatatan transaksi dengan stok yang diperbarui otomatis"
        inlineActions
        actions={
          <div className="flex items-center gap-2 rounded-lg border border-garis bg-lembar px-3 py-1.5">
            <TrendingUp className="size-4 text-pena" aria-hidden="true" />
            <div className="leading-tight">
              <div className="text-[11px] text-tinta-redup">Hari ini</div>
              <div className="text-sm font-semibold tabular-nums" aria-live="polite">{todayText}</div>
            </div>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Segmented label="Tampilan halaman" value={tab} onValueChange={setTab} options={tabOptions} />
        {tab === 'rekap' || tab === 'brand' ? (
          // Sejajar dengan tombol switch: tinggi, bingkai, dan latar disamakan.
          <Select
            id="rekap-bulan"
            aria-label="Pilih bulan rekap"
            value={selectedMonth}
            onValueChange={setSelectedMonth}
            options={buildMonthOptions(salesStart.data, currentMonth)}
            disabled={salesStart.loading}
            className="inline-flex h-[2.375rem] w-auto min-w-40 bg-kertas px-3 text-sm font-medium text-tinta"
          />
        ) : null}
      </div>

      {tab === 'brand' ? (
        <PenjualanPerBrand from={from} to={to} monthLabel={`${monthNames[Number(selectedMonth.slice(5, 7)) - 1]} ${selectedMonth.slice(0, 4)}`} />
      ) : tab === 'rekap' ? (
        <RekapBulanan
          month={selectedMonth}
          onMonthChange={setSelectedMonth}
          monthOptions={buildMonthOptions(salesStart.data, currentMonth)}
          startMonth={salesStart.data}
          onExport={(kind) => handleExport(kind, { from, to, brand: '' })}
          exporting={exporting}
        />
      ) : (
        <>
      {/* Form ringkas */}
      <Card className="p-3">
        {stock.error ? (
          <ErrorNotice error={stock.error} onRetry={refresh} />
        ) : (
          <PenjualanForm items={itemsAktif} onSaved={refresh} />
        )}
      </Card>

      {/* Transaksi terbaru */}
      <Card>
        <CardHeader
          title={
            <span className="inline-flex items-center gap-1.5">
              <Receipt className="size-4 text-tinta-redup" aria-hidden="true" />
              Transaksi terbaru
            </span>
          }
          action={
            <span className="inline-flex flex-wrap justify-end gap-2">
              <Button variant="outline" size="sm" onClick={gantiMode} aria-label={`Ubah mode tabel, sekarang mode ${mode}`} title="Ubah mode tabel">
                Mode {mode}
              </Button>
              <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')} disabled={Boolean(exporting) || sales.data?.total === 0}>
                <Download />
                {exporting === 'xlsx' ? 'Menyiapkan…' : 'Excel'}
              </Button>
              <Button variant="outline" size="sm" onClick={() => handleExport('pdf')} disabled={Boolean(exporting) || sales.data?.total === 0}>
                <FileText />
                {exporting === 'pdf' ? 'Menyiapkan…' : 'PDF'}
              </Button>
            </span>
          }
        />
        <div className="filter-bar sales-filter-bar">
          <div className="filter-grow sales-search relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-tinta-redup" aria-hidden="true" />
            <Input
              id="cari-penjualan"
              type="text"
              autoComplete="off"
              aria-label="Cari barang"
              placeholder="Cari barang…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="pl-8 pr-9"
            />
            {query ? (
              <button
                type="button"
                aria-label="Hapus pencarian"
                title="Hapus"
                onClick={() => setQuery('')}
                className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-tinta-redup transition-colors hover:bg-garis-halus hover:text-tinta"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <Select
            id="filter-bulan"
            aria-label="Filter bulan dan tahun"
            value={selectedMonth}
            onValueChange={setSelectedMonth}
            options={buildMonthOptions(salesStart.data, currentMonth)}
            className="sales-month-filter"
            disabled={salesStart.loading}
          />
          <Select id="filter-brand" aria-label="Filter brand" value={brand} onValueChange={setBrand} options={brandOptions} className="sales-brand-filter" />
        </div>
        {salesStart.error ? (
          <div className="px-4 pb-3 sm:px-5">
            <ErrorNotice error={salesStart.error} onRetry={salesStart.reload} />
          </div>
        ) : null}
        {sales.error ? (
          <div className="px-4 pb-4 sm:px-5">
            <ErrorNotice error={sales.error} onRetry={refresh} />
          </div>
        ) : null}
        {mode === 2 && saleRows.length > 0 ? (
          <TabelRingkas rows={saleRows} onEdit={(row) => items.length > 0 && setEditing(row)} />
        ) : (
        <DataTable
          caption="Transaksi terbaru"
          columns={columns}
          rows={saleRows}
          striped
          alwaysList
          busy={sales.loading && Boolean(sales.data)}
          mobileGroup={(row, index) => {
            if (index > 0 && saleRows[index - 1].date === row.date) return null
            const day = byDate[row.date]
            return (
              <div className="flex items-center justify-between gap-3 px-3 py-1.5 text-[11px] font-semibold text-tinta-redup">
                <span className="uppercase">{dayLabel(row.date)}</span>
                <span className="ml-auto tabular-nums">{day.count} transaksi · {formatRupiah(day.total)}</span>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 px-2 text-[11px]"
                  onClick={() => handleCopyDay(row.date)}
                  disabled={Boolean(copyingDay)}
                  aria-label={`Salin penjualan tanggal ${dayLabel(row.date)}`}
                  title="Salin daftar penjualan hari ini"
                >
                  <Copy size={13} />
                  {copyingDay === row.date ? 'Menyalin…' : 'Salin'}
                </Button>
              </div>
            )
          }}
          mobileRow={(row) => (
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-[13px] leading-snug font-semibold break-words">
                  <NamaBarang name={row.item} />
                </div>
                <div className="mt-1 flex items-center gap-2.5">
                  <span className="text-[11px] font-semibold text-tinta-redup tabular-nums" title="Jumlah laku">
                    Laku: {formatAngka(row.qty)}pcs
                  </span>
                  <span
                    className={cn('text-[11px] tabular-nums', row.stock < 0 ? 'text-bahaya' : row.stock === 0 ? 'text-peringatan' : 'text-tinta-redup')}
                    title="Sisa stok"
                  >
                    Sisa: {formatAngka(row.stock)}pcs
                  </span>
                </div>
              </div>
              <span className="shrink-0 text-[13px] font-semibold tabular-nums" title="Harga terjual">
                <span className="sr-only">Harga </span>
                {formatRupiah(row.price)}
              </span>
              <Button variant="ghost" size="icon-sm" className="shrink-0" onClick={() => setEditing(row)} disabled={items.length === 0} aria-label="Ubah penjualan" title="Ubah penjualan">
                <Pencil size={15} />
              </Button>
            </div>
          )}
          empty={{
            icon: Receipt,
            title: waiting ? 'Memuat data' : search ? `“${search}” tidak ditemukan` : brand ? 'Tidak ada transaksi brand ini' : 'Belum ada transaksi',
            description: waiting ? '' : emptyDescription,
            action:
              !waiting && (search || brand) ? (
                <Button variant="outline" size="sm" onClick={() => { setQuery(''); setSearch(''); setBrand('') }}>
                  Hapus filter
                </Button>
              ) : null,
          }}
        />
        )}
        {mode === 1 ? <Pager page={page} pageSize={DAYS_PER_PAGE} total={sales.data?.total ?? 0} onPageChange={setPage} /> : null}
      </Card>
        </>
      )}

      {excelPick ? (
        <ExportExcelDialog rows={excelPick.rows} preselect={excelPick.filter.brand} onOpenChange={(open) => !open && setExcelPick(null)} onExport={confirmExcel} />
      ) : null}
      <EditPenjualanDialog sale={editing} items={items} onOpenChange={(open) => !open && setEditing(null)} onDone={refresh} />
    </div>
    <PanelPenjualan version={panelVersion} />
    </div>
  )
}
