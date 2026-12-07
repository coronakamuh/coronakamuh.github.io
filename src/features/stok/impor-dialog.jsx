import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/dialog'
import { FormMessage } from '@/components/ui/form-error'
import { bacaXlsx } from '@/lib/baca-xlsx'
import { formatAngka } from '@/lib/format'
import { bacaTabelBarang, getSemuaNamaBarang, jalankanImpor, rencanaImpor } from '@/services/impor'

/** Impor barang dari Excel (kolom Name, Brand, Sales Price). Menampilkan ringkasan dulu; baru menulis setelah dikonfirmasi. */
export function ImporDialog({ open, onOpenChange, brands, onDone }) {
  const [rencana, setRencana] = useState(null)
  const [namaBerkas, setNamaBerkas] = useState('')
  const [error, setError] = useState('')
  const [membaca, setMembaca] = useState(false)
  const [kemajuan, setKemajuan] = useState(null) // { selesai, total } saat menyimpan

  useEffect(() => {
    if (open) {
      setRencana(null)
      setNamaBerkas('')
      setError('')
      setMembaca(false)
      setKemajuan(null)
    }
  }, [open])

  async function pilihBerkas(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    setRencana(null)
    setNamaBerkas(file.name)
    setMembaca(true)
    try {
      const baris = bacaTabelBarang(await bacaXlsx(file))
      if (baris.length === 0) throw new Error('Tidak ada baris barang di berkas ini.')
      const namaAda = await getSemuaNamaBarang()
      setRencana({ ...rencanaImpor({ baris, brands, namaAda }), total: baris.length })
    } catch (failure) {
      setError(failure.message || 'Berkas tidak bisa dibaca.')
    } finally {
      setMembaca(false)
    }
  }

  async function mulai() {
    if (!rencana || rencana.baru.length === 0) return
    setError('')
    setKemajuan({ selesai: 0, total: rencana.baru.length })
    try {
      const hasil = await jalankanImpor(rencana, (selesai, total) => setKemajuan({ selesai, total }))
      toast.success(`${formatAngka(hasil.barang)} barang ditambahkan`, { description: hasil.brand > 0 ? `${formatAngka(hasil.brand)} brand baru dibuat (nonaktif)` : undefined })
      onOpenChange(false)
      onDone()
    } catch (failure) {
      setError(`${failure.message} Sebagian mungkin sudah masuk; pilih berkas yang sama lagi, barang yang sudah ada dilewati.`)
      setKemajuan(null)
      onDone()
    }
  }

  const menyimpan = kemajuan !== null

  return (
    <Modal open={open} onOpenChange={(value) => !menyimpan && onOpenChange(value)} title="Impor Barang dari Excel" description="Berkas .xlsx dengan kolom Name, Brand, dan Sales Price. Hanya menambah barang baru.">
      <div className="flex flex-col gap-3">
        <input
          type="file"
          accept=".xlsx"
          onChange={pilihBerkas}
          disabled={membaca || menyimpan}
          aria-label="Pilih berkas Excel"
          className="block w-full text-sm file:mr-3 file:h-10 file:rounded-lg file:border file:border-garis file:bg-lembar file:px-3 file:text-sm file:font-medium"
        />
        {membaca ? <p className="text-sm text-tinta-redup">Membaca {namaBerkas}…</p> : null}
        {rencana ? (
          <ul className="space-y-1 rounded-xl border border-garis p-3 text-sm">
            <li>Baris di berkas: <strong>{formatAngka(rencana.total)}</strong></li>
            <li>Barang baru yang akan ditambahkan: <strong>{formatAngka(rencana.baru.length)}</strong></li>
            <li>Sudah ada di database (dilewati): <strong>{formatAngka(rencana.sudahAda)}</strong></li>
            <li>Brand baru (dibuat nonaktif): <strong>{formatAngka(rencana.brandBaru.length)}</strong></li>
            <li>Tanpa brand: <strong>{formatAngka(rencana.tanpaBrand)}</strong></li>
            <li className="text-xs text-tinta-redup">Stok awal semua barang baru 0; Sales Price disimpan sebagai harga awal.</li>
          </ul>
        ) : null}
        <FormMessage>{error}</FormMessage>
        <Button type="button" className="h-11 w-full" onClick={mulai} disabled={!rencana || rencana.baru.length === 0 || menyimpan}>
          {menyimpan
            ? `Menyimpan ${formatAngka(kemajuan.selesai)} / ${formatAngka(kemajuan.total)}…`
            : rencana
              ? rencana.baru.length === 0
                ? 'Tidak ada barang baru'
                : `Impor ${formatAngka(rencana.baru.length)} barang`
              : 'Pilih berkas dulu'}
        </Button>
      </div>
    </Modal>
  )
}
