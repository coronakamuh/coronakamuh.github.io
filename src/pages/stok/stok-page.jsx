import { useEffect, useMemo, useState } from 'react'
import { Download, Package, Plus, Search, TriangleAlert, Boxes, ShoppingCart, Pencil, ArrowLeftRight, Upload, X } from 'lucide-react'
import { PageTitle } from '@/components/layout/page-title'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { NamaBarang } from '@/components/ui/nama-barang'
import { Input } from '@/components/ui/field'
import { ErrorNotice } from '@/components/ui/notice'
import { Pager } from '@/components/ui/pager'
import { Select } from '@/components/ui/select'
import { StatCard } from '@/components/ui/stat-card'
import { toast } from 'sonner'
import { useAsync } from '@/hooks/use-async'
import { useMutation } from '@/hooks/use-mutation'
import { BarangDialog } from '@/features/stok/barang-dialog'
import { Modal } from '@/components/ui/dialog'
import { DetailBarangDialog } from '@/features/stok/detail-barang-dialog'
import { ExportRekapDialog } from '@/features/stok/export-rekap-dialog'
import { ImporDialog } from '@/features/stok/impor-dialog'
import { MutasiDialog } from '@/features/stok/mutasi-dialog'
import { bangunIndeks, cariBarang } from '@/lib/cari-barang'
import { formatAngka } from '@/lib/format'
import { usePencarianAwal } from '@/lib/pencarian-awal'
import { useStokMinusAwal } from '@/lib/stok-minus'
import { usePageSize } from '@/lib/preferences'
import { getStockData } from '@/services/queries'
import { importSegar } from '@/lib/import-segar'

const DEFAULT_PAGE_SIZE = 50

const need = (row) => Math.max(0, -row.stock)

function StokBadge({ row }) {
  return (
    <span className={row.stock < 0
      ? 'badge inline-flex min-w-12 justify-end rounded-md bg-bahaya/10 px-2 py-1 font-semibold text-bahaya'
      : row.stock === 0
        ? 'badge inline-flex min-w-12 justify-end rounded-md bg-peringatan/10 px-2 py-1 font-semibold text-peringatan'
        : 'badge inline-flex min-w-12 justify-end rounded-md bg-sukses/10 px-2 py-1 font-semibold text-sukses'
    }>
      {formatAngka(row.stock)}
    </span>
  )
}

const baseColumns = [
  { key: 'brand', label: 'Brand', className: 'w-[20%]' },
  { key: 'stock', label: 'Stok', className: 'w-[14%]', align: 'right', render: (row) => <StokBadge row={row} /> },
]

export function StokPage() {
  const PAGE_SIZE = usePageSize(DEFAULT_PAGE_SIZE)
  const { data, error, loading, reload } = useAsync(getStockData, [])
  const [dialog, setDialog] = useState(null) // { kind: 'tambah' | 'ubah' | 'mutasi' | 'detail', item? }
  const [query, setQuery] = useState('')
  usePencarianAwal('stok', setQuery)
  const [brand, setBrand] = useState('')
  const [onlyMinus, setOnlyMinus] = useState(false)
  useStokMinusAwal(() => setOnlyMinus(true))
  const [page, setPage] = useState(1)
  const waiting = loading && !data

  useEffect(() => setPage(1), [query, brand, onlyMinus, PAGE_SIZE])

  const items = data?.items ?? []
  // Pencarian nama: tanda baca diabaikan ("02 60" = "02-60"), diurutkan dari awal nama dulu (lihat lib/cari-barang.js).
  const indeks = useMemo(() => bangunIndeks(items, (item) => item.name), [items])
  const filtered = useMemo(() => {
    const cocokNama = query.trim() ? cariBarang(indeks, query, Infinity) : items
    return cocokNama.filter((item) => (!brand || item.brand === brand) && (!onlyMinus || item.stock < 0))
  }, [items, indeks, query, brand, onlyMinus])
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const totalStock = items.reduce((total, item) => total + Math.max(item.stock, 0), 0)
  const minusCount = items.filter((item) => item.stock < 0).length
  const poTotal = items.reduce((total, item) => total + need(item), 0)
  const brandOptions = [{ value: '', label: 'Semua brand' }, ...(data?.brandNames ?? []).map((name) => ({ value: name, label: name }))]

  const actionButtons = (row) => (
    <Button variant="outline" size="icon-sm" onClick={() => setDialog({ kind: 'kelola', item: row })} aria-label={`Ubah atau mutasi ${row.name}`} title="Ubah barang / mutasi stok">
      <Pencil />
    </Button>
  )

  const columns = [
    {
      key: 'name',
      label: 'Barang',
      className: 'w-[46%]',
      render: (row) => (
        <button type="button" className="text-left font-medium underline-offset-2 hover:underline" onClick={() => setDialog({ kind: 'detail', item: row })}>
          <NamaBarang name={row.name} />
        </button>
      ),
    },
    ...baseColumns,
    {
      key: 'actions',
      label: 'Aksi',
      className: 'w-[20%]',
      align: 'right',
      render: (row) => <span className="inline-flex items-center justify-end">{actionButtons(row)}</span>,
    },
  ]

  const [exportOpen, setExportOpen] = useState(false)
  const [imporOpen, setImporOpen] = useState(false)
  const { run: runRecap, pending: recapPending } = useMutation(async (format, range) => {
    try {
      const { loadRecap, exportRecapPdf, exportRecapExcel } = await importSegar(() => import('@/features/stok/export-rekap'))
      const recap = await loadRecap(range)
      if (!recap) {
        toast.info('Tidak ada barang dengan stok pada periode ini')
        return
      }
      if (format === 'pdf') await exportRecapPdf(recap)
      else exportRecapExcel(recap)
      setExportOpen(false)
    } catch (failure) {
      toast.error('Rekap stok gagal dibuat', { description: failure.message })
    }
  })

  return (
    <div className="space-y-3">
      <PageTitle
        icon={Boxes}
        title="Produk & Stok"
        description="Kelola barang, merek, dan jumlah stok."
        actions={
          <Button onClick={() => setDialog({ kind: 'tambah' })} className="w-full sm:w-auto">
            <Plus />
            Tambah Barang
          </Button>
        }
      />

      {error ? <ErrorNotice error={error} onRetry={reload} /> : null}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <StatCard label="Total Barang" icon={Package} value={waiting ? '…' : data ? formatAngka(items.length) : undefined} hint="Barang terdaftar" />
        <StatCard label="Total Stok" icon={Boxes} value={waiting ? '…' : data ? formatAngka(totalStock) : undefined} hint="Unit, tanpa stok minus" />
        <StatCard
          label="Barang Minus"
          icon={TriangleAlert}
          tone="danger"
          value={waiting ? '…' : data ? formatAngka(minusCount) : undefined}
          hint="Stok di bawah nol"
        />
        <StatCard label="Kebutuhan PO" icon={ShoppingCart} value={waiting ? '…' : data ? formatAngka(poTotal) : undefined} hint="Unit untuk menutup stok minus" />
      </div>

      <Card className="min-w-0">
        <CardHeader
          title="Daftar Produk"
          description={data ? `${formatAngka(filtered.length)} dari ${formatAngka(items.length)} barang.` : 'Cari barang dan kelola stok.'}
          action={
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setImporOpen(true)} title="Impor barang dari Excel">
                <Upload />
                Impor
              </Button>
              <Button variant="outline" size="sm" onClick={() => setExportOpen(true)} disabled={recapPending} title="Ekspor rekap stok (PDF atau Excel)">
                <Download />
                Ekspor
              </Button>
            </div>
          }
        />
        <div className="grid grid-cols-[minmax(0,1fr)_8.5rem] gap-2 px-4 pb-4 sm:grid-cols-[minmax(0,1fr)_13rem] sm:px-5">
          <div className="relative min-w-0">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-tinta-redup" aria-hidden="true" />
            <Input type="text" autoComplete="off" aria-label="Cari barang" placeholder="Cari nama barang…" className="h-11 pr-10 pl-9" value={query} onChange={(event) => setQuery(event.target.value)} />
            {query ? (
              <button
                type="button"
                aria-label="Hapus pencarian"
                title="Hapus"
                onClick={() => setQuery('')}
                className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-tinta-redup transition-colors hover:bg-garis-halus hover:text-tinta"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <Select aria-label="Filter brand" value={brand} onValueChange={setBrand} options={brandOptions} className="h-11 w-full sm:w-52" />
        </div>
        <div className="px-4 pb-3 sm:px-5">
          <button
            type="button"
            aria-pressed={onlyMinus}
            onClick={() => setOnlyMinus((value) => !value)}
            className={`h-8 rounded-full border px-3.5 text-xs font-semibold transition-colors ${onlyMinus ? 'border-tombol bg-tombol text-white' : 'border-garis bg-lembar text-tinta-redup hover:bg-garis-halus hover:text-tinta'}`}
          >
            Hanya stok minus{data ? ` (${formatAngka(minusCount)})` : ''}
          </button>
        </div>
        <DataTable
          caption="Daftar produk dan stok"
          columns={columns}
          rows={pageRows}
          striped
          mobileRow={(row) => (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <button type="button" className="block max-w-full text-left text-[13px] leading-snug font-medium break-words" onClick={() => setDialog({ kind: 'detail', item: row })}>
                  <NamaBarang name={row.name} />
                </button>
                <p className="mt-0.5 truncate text-xs text-tinta-redup">{row.brand}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1 text-sm">
                <StokBadge row={row} />
                {actionButtons(row)}
              </div>
            </div>
          )}
          empty={{
            icon: Package,
            title: waiting ? 'Memuat data' : items.length === 0 ? 'Belum ada barang' : 'Barang tidak ditemukan',
            description: waiting ? '' : items.length === 0 ? 'Belum ada barang di database.' : 'Coba kata kunci atau brand yang lain.',
          }}
        />
        <Pager page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
      </Card>

      <Modal
        open={dialog?.kind === 'kelola'}
        onOpenChange={(open) => !open && setDialog(null)}
        title={dialog?.item?.name ?? 'Kelola barang'}
        description="Pilih tindakan untuk barang ini."
      >
        <div className="grid gap-2">
          <Button variant="outline" className="h-auto justify-start gap-3 px-4 py-3 text-left whitespace-normal" onClick={() => setDialog({ kind: 'ubah', item: dialog.item })}>
            <Pencil />
            <span>
              <span className="block">Ubah barang</span>
              <span className="block text-xs font-normal text-tinta-redup">Ganti nama atau brand</span>
            </span>
          </Button>
          <Button variant="outline" className="h-auto justify-start gap-3 px-4 py-3 text-left whitespace-normal" onClick={() => setDialog({ kind: 'mutasi', item: dialog.item })}>
            <ArrowLeftRight />
            <span>
              <span className="block">Mutasi stok</span>
              <span className="block text-xs font-normal text-tinta-redup">Barang masuk, keluar, atau adjust</span>
            </span>
          </Button>
        </div>
      </Modal>
      <BarangDialog
        open={dialog?.kind === 'tambah' || dialog?.kind === 'ubah'}
        item={dialog?.kind === 'ubah' ? dialog.item : null}
        brands={data?.brands ?? []}
        existingNames={items.map((item) => item.name)}
        onOpenChange={(open) => !open && setDialog(null)}
        onDone={reload}
      />
      <DetailBarangDialog
        item={dialog?.kind === 'detail' ? dialog.item : null}
        onOpenChange={(open) => !open && setDialog(null)}
        onMutasi={(item) => setDialog({ kind: 'mutasi', item })}
        onUbah={(item) => setDialog({ kind: 'ubah', item })}
      />
      <ExportRekapDialog open={exportOpen} onOpenChange={setExportOpen} pending={recapPending} onExport={runRecap} />
      <ImporDialog open={imporOpen} onOpenChange={setImporOpen} brands={data?.brands ?? []} onDone={reload} />
      <MutasiDialog item={dialog?.kind === 'mutasi' ? dialog.item : null} onOpenChange={(open) => !open && setDialog(null)} onDone={reload} />
    </div>
  )
}
