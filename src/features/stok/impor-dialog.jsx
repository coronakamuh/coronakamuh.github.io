import { useMemo, useRef, useState } from 'react'
import { FileSpreadsheet, Save, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/dialog'
import { FormMessage } from '@/components/ui/form-error'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/cn'
import { formatDisplay, todayISO } from '@/lib/date'
import { formatAngka } from '@/lib/format'
import { importSegar } from '@/lib/import-segar'
import { kemiripanNama, norm } from '@/lib/impor-stok'
import { jalankanImpor } from '@/services/impor'

const MAKS_BYTE = 5 * 1024 * 1024
const label = 'text-[11px] font-bold tracking-wide text-tinta-redup uppercase'

/** Unduh contoh berkas dengan judul kolom yang benar. */
async function unduhContoh() {
  const { buildReportXlsx } = await importSegar(() => import('@/lib/export-laporan'))
  const { downloadFile } = await importSegar(() => import('@/lib/download'))
  const head = { b: true, fill: 'E5E7EB', border: true, h: 'left' }
  const sel = { border: true, h: 'left' }
  const rows = [
    { cells: [{ v: 'Nama Barang', s: head }, { v: 'Brand', s: head }, { v: 'Stok', s: head }] },
    { cells: [{ v: 'Contoh Barang 1', s: sel }, { v: 'Brand A', s: sel }, { v: 12, s: sel }] },
    { cells: [{ v: 'Contoh Barang 2', s: sel }, { v: 'Brand B', s: sel }, { v: 40, s: sel }] },
  ]
  const bytes = buildReportXlsx({ sheetName: 'Stok', widths: [34, 20, 12], rows })
  downloadFile('Contoh-Impor-Stok.xlsx', bytes, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
}

/**
 * Impor stok dari Excel: pilih berkas, pratinjau (barang baru harus dicentang satu per satu), simpan.
 * items: [{ id, name, brand, stock }]; brands: [{ id, name, active }]; onDone dipanggil setelah ada yang tersimpan.
 */
export function ImporDialog({ open, onOpenChange, items, brands, onDone }) {
  const [step, setStep] = useState('pilih') // pilih | pratinjau | simpan
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const [plan, setPlan] = useState(null)
  const [fileName, setFileName] = useState('')
  const [tab, setTab] = useState('baru')
  const [chosen, setChosen] = useState(() => new Set()) // baris Excel barang baru yang dicentang
  const [brandOf, setBrandOf] = useState({}) // { [baris]: brandId } pilihan brand barang baru
  const [modeOf, setModeOf] = useState({}) // { [baris]: 'baru' | 'ganti' } (bawaan 'baru')
  const [targetOf, setTargetOf] = useState({}) // { [baris]: id barang lama yang diganti namanya }
  const [cariOf, setCariOf] = useState({}) // { [baris]: teks pencarian barang lama }
  const [progress, setProgress] = useState([0, 0])
  const [result, setResult] = useState(null)
  const input = useRef(null)
  const today = todayISO()

  const reset = () => {
    setStep('pilih')
    setError('')
    setPlan(null)
    setFileName('')
    setChosen(new Set())
    setBrandOf({})
    setModeOf({})
    setTargetOf({})
    setCariOf({})
    setResult(null)
    setTab('baru')
  }
  const handleOpenChange = (next) => {
    if (!next && step === 'simpan') return // tidak bisa ditutup saat menyimpan
    if (!next) reset()
    onOpenChange(next)
  }

  async function handleFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    if (!/\.xlsx$/i.test(file.name)) return setError('File harus .xlsx. Simpan ulang dari Excel sebagai Excel Workbook (.xlsx).')
    if (file.size > MAKS_BYTE) return setError('File terlalu besar (maksimal 5 MB).')
    setReading(true)
    try {
      const { bacaXlsx } = await importSegar(() => import('@/lib/baca-xlsx'))
      const { susunRencana } = await importSegar(() => import('@/lib/impor-stok'))
      let baris
      try {
        baris = await bacaXlsx(file)
      } catch (failure) {
        throw new Error(`File tidak bisa dibaca: ${failure.message}. Pastikan file .xlsx asli dan tidak berpassword.`)
      }
      if (!baris.some((row) => row?.some((cell) => cell !== undefined && cell !== ''))) throw new Error('Tidak ada data di sheet pertama.')
      const rencana = susunRencana({ baris, barang: items, brands })
      if (rencana.galat) {
        const { hilang, ditemukan } = rencana.galat
        throw new Error(`Kolom ${hilang.map((nama) => `"${nama}"`).join(' dan ')} tidak ditemukan. Judul di file: ${ditemukan.join(', ') || '(kosong)'}.`)
      }
      if (rencana.totalBaris === 0) throw new Error('Tidak ada baris data di bawah judul kolom.')
      setPlan(rencana)
      setFileName(file.name)
      setChosen(new Set()) // kosong di awal; "Pilih semua" mati
      setBrandOf(Object.fromEntries(rencana.baru.filter((item) => item.brandId).map((item) => [item.baris, item.brandId])))
      setModeOf({})
      setTargetOf({})
      setCariOf({})
      setTab(rencana.baru.length ? 'baru' : rencana.ubah.length ? 'ubah' : 'lewati')
      setStep('pratinjau')
    } catch (failure) {
      setError(failure.message)
    } finally {
      setReading(false)
    }
  }

  const brandAktif = useMemo(() => brands.filter((brand) => brand.active), [brands])
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items])
  const dipilih = useMemo(() => (plan ? plan.baru.filter((item) => chosen.has(item.baris)) : []), [plan, chosen])
  const baruDipilih = useMemo(
    () => dipilih.filter((item) => (modeOf[item.baris] ?? 'baru') === 'baru').map((item) => ({ ...item, brandId: brandOf[item.baris] ?? null })),
    [dipilih, modeOf, brandOf],
  )
  const gantiDipilih = useMemo(
    () =>
      dipilih
        .filter((item) => modeOf[item.baris] === 'ganti')
        .map((item) => {
          const lama = itemById.get(targetOf[item.baris])
          return { baris: item.baris, id: lama?.id ?? null, namaLama: lama?.name ?? '', namaBaru: item.nama, brandId: lama?.brandId ?? null, sekarang: lama?.stock ?? 0, baru: item.stok }
        }),
    [dipilih, modeOf, targetOf, itemById],
  )
  const tanpaBrand = baruDipilih.filter((item) => !item.brandId).length
  const tanpaTarget = gantiDipilih.filter((item) => !item.id).length
  const jumlahUbah = plan?.ubah.length ?? 0
  const tidakAda = dipilih.length + jumlahUbah === 0
  const belumLengkap = tanpaBrand + tanpaTarget > 0
  // Barang lama yang boleh jadi target ganti nama: namanya tidak ada di file, dan belum dipilih di baris lain.
  const targetTerpakai = new Set(Object.entries(targetOf).filter(([baris]) => modeOf[baris] === 'ganti').map(([, id]) => id))
  const kandidat = (item) => {
    const cari = norm(cariOf[item.baris] ?? '')
    const terpilih = targetOf[item.baris]
    const bebas = items.filter((lama) => !plan.cocokIds.includes(lama.id) && (lama.id === terpilih || !targetTerpakai.has(lama.id)))
    const kunci = norm(item.nama)
    const daftar = cari
      ? bebas.filter((lama) => norm(lama.name).includes(cari)).slice(0, 50)
      : bebas
          .map((lama) => ({ lama, skor: kemiripanNama(kunci, norm(lama.name)) }))
          .filter((entri) => entri.skor >= 0.3)
          .sort((a, b) => b.skor - a.skor)
          .slice(0, 3) // rekomendasi maksimal 3; selebihnya lewat kolom cari
          .map((entri) => entri.lama)
    if (terpilih && !daftar.some((lama) => lama.id === terpilih)) {
      const lama = itemById.get(terpilih)
      if (lama) daftar.unshift(lama)
    }
    return daftar
  }
  const banyakBermasalah = plan ? plan.lewati.length * 2 > plan.totalBaris : false

  const toggleBaru = (baris) =>
    setChosen((current) => {
      const next = new Set(current)
      if (next.has(baris)) next.delete(baris)
      else next.add(baris)
      return next
    })
  const pasangBrand = (brandId) => {
    if (!brandId) return
    setBrandOf((current) => ({ ...current, ...Object.fromEntries([...chosen].map((baris) => [baris, Number(brandId)])) }))
  }
  const toggleSemua = () => setChosen(chosen.size === plan.baru.length ? new Set() : new Set(plan.baru.map((item) => item.baris)))

  async function handleSimpan() {
    if (belumLengkap) return
    setStep('simpan')
    setProgress([0, baruDipilih.length + gantiDipilih.length + jumlahUbah])
    const hasil = await jalankanImpor({ baru: baruDipilih, ubah: plan.ubah, ganti: gantiDipilih, tanggal: today }, (selesai, total) => setProgress([selesai, total]))
    // Dialog tidak ditutup: pratinjau tetap tampil, yang sudah tersimpan dikeluarkan dari daftar, sisanya (gagal, tidak dicentang) tetap ada.
    const selesaiBaris = new Set(hasil.selesai.baris)
    const selesaiUbah = new Set(hasil.selesai.ubah)
    setPlan((current) => ({
      ...current,
      baru: current.baru.filter((item) => !selesaiBaris.has(item.baris)),
      ubah: current.ubah.filter((item) => !selesaiUbah.has(item.id)),
      sama: current.sama + selesaiUbah.size,
      cocokIds: [...current.cocokIds, ...selesaiUbah],
    }))
    setChosen((current) => new Set([...current].filter((baris) => !selesaiBaris.has(baris))))
    setResult(hasil)
    setTab('baru')
    setStep('pratinjau')
    if (hasil.dibuat + hasil.diganti + hasil.disesuaikan > 0) onDone?.()
  }

  const tabOptions = plan
    ? [
        { value: 'baru', label: `Baru (${plan.baru.length})` },
        { value: 'ubah', label: `Stok berubah (${plan.ubah.length})` },
        { value: 'lewati', label: `Dilewati (${plan.lewati.length})` },
      ]
    : []

  const description =
    step === 'pilih'
      ? 'Perbarui stok dan tambah barang dari file Excel.'
      : step === 'pratinjau'
        ? result
          ? `Dari ${fileName}. Yang sudah tersimpan dikeluarkan dari daftar.`
          : `Pratinjau dari ${fileName}. Belum ada yang tersimpan.`
        : 'Menyimpan, jangan tutup jendela ini.'

  return (
    <Modal open={open} onOpenChange={handleOpenChange} title="Impor Excel" description={description} wide extraWide dirty={step === 'pratinjau' || step === 'simpan'}>
      <div className="mt-3 flex flex-col gap-3">
        {step === 'pilih' ? (
          <>
            <div className="rounded-lg bg-kertas px-3 py-2.5 text-xs leading-relaxed text-tinta-redup">
              <p className="mb-1 font-semibold text-tinta">Format file (.xlsx, sheet pertama, judul di baris 1)</p>
              <p>
                Kolom <b>Nama Barang</b> dan <b>Stok</b> (kolom Brand boleh ada, boleh tidak). Barang yang sudah ada: stoknya disesuaikan menjadi angka di file (dicatat sebagai adjust). Nama yang belum ada: dibuat sebagai
                barang baru dengan stok awal sesuai file. Di pratinjau kamu memilih brand-nya (wajib), atau menandainya sebagai ganti nama barang lama (stok dan riwayat ikut barang itu), dan boleh membatalkan centang nama yang salah.
              </p>
            </div>
            <input ref={input} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={handleFile} tabIndex={-1} aria-hidden="true" />
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="button" className="flex-1" onClick={() => input.current?.click()} disabled={reading}>
                <Upload />
                {reading ? 'Membaca file…' : 'Pilih file Excel'}
              </Button>
              <Button type="button" variant="outline" className="flex-1" onClick={unduhContoh} disabled={reading}>
                <FileSpreadsheet />
                Unduh contoh file
              </Button>
            </div>
            <FormMessage>{error}</FormMessage>
            <Button type="button" variant="ghost" onClick={() => handleOpenChange(false)}>
              Batal
            </Button>
          </>
        ) : null}

        {step === 'pratinjau' && plan ? (
          <>
            {result ? (
              <div role="status" className="rounded-lg border border-pena/40 bg-pena/8 px-3 py-2 text-sm">
                <p>
                  Tersimpan: <b>{formatAngka(result.dibuat)}</b> barang baru, <b>{formatAngka(result.diganti)}</b> diganti nama, <b>{formatAngka(result.disesuaikan)}</b> stok disesuaikan.
                  {result.gagal.length ? <b className="text-bahaya"> {formatAngka(result.gagal.length)} gagal.</b> : ''}
                </p>
                {result.gagal.length ? (
                  <ul className="mt-1.5 max-h-32 space-y-1 overflow-y-auto text-xs">
                    {result.gagal.map((item, i) => (
                      <li key={`${item.nama}-${i}`}>
                        <span className="font-semibold break-words">{item.nama}</span>: <span className="text-bahaya">{item.alasan}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
            <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
              {[
                ['Barang baru', plan.baru.length],
                ['Stok berubah', plan.ubah.length],
                ['Tidak berubah', plan.sama],
                ['Dilewati', plan.lewati.length],
              ].map(([nama, jumlah]) => (
                <div key={nama} className="rounded-lg border border-garis-halus px-2 py-2">
                  <p className="text-lg font-bold tabular-nums">{formatAngka(jumlah)}</p>
                  <p className="text-[11px] text-tinta-redup">{nama}</p>
                </div>
              ))}
            </div>
            {plan.catatan ? (
              <p role="status" className="rounded-lg border border-garis bg-kertas px-3 py-2 text-xs text-tinta-redup">
                {plan.catatan}
              </p>
            ) : null}
            {banyakBermasalah ? (
              <p role="alert" className="rounded-lg border border-bahaya/40 bg-bahaya/8 px-3 py-2 text-xs font-semibold text-bahaya">
                Lebih dari separuh baris bermasalah. Pastikan ini file yang benar dan kolomnya tidak bergeser.
              </p>
            ) : null}
            <Segmented label="Isi pratinjau" size="sm" value={tab} onValueChange={setTab} options={tabOptions} />

            <div className="max-h-[max(20rem,calc(100svh-17rem))] overflow-y-auto rounded-lg border border-garis">
              {tab === 'baru' ? (
                plan.baru.length === 0 ? (
                  <p className="p-4 text-sm text-tinta-redup">Tidak ada nama baru.</p>
                ) : (
                  <>
                    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-garis bg-lembar px-3 py-2.5 text-sm">
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 font-semibold">
                        <input
                          type="checkbox"
                          className="size-4 shrink-0 accent-tombol"
                          checked={chosen.size === plan.baru.length}
                          ref={(element) => {
                            if (element) element.indeterminate = chosen.size > 0 && chosen.size < plan.baru.length
                          }}
                          onChange={toggleSemua}
                        />
                        <span>Pilih semua</span>
                        <span className="text-xs font-normal text-tinta-redup tabular-nums">
                          {chosen.size} dari {plan.baru.length} akan dibuat
                        </span>
                      </label>
                      <select
                        aria-label="Pasang brand ke semua yang dicentang"
                        className="ctl h-9 max-w-full rounded-lg border border-garis bg-lembar px-2 text-xs"
                        value=""
                        onChange={(event) => pasangBrand(event.target.value)}
                        disabled={chosen.size === 0}
                      >
                        <option value="">Pasang brand ke semua yang dicentang…</option>
                        {brandAktif.map((brand) => (
                          <option key={brand.id} value={brand.id}>
                            {brand.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <ul className="divide-y divide-garis-halus">
                      {plan.baru.map((item) => {
                        const on = chosen.has(item.baris)
                        const kosong = on && !brandOf[item.baris]
                        return (
                          <li key={item.baris} className="flex items-start gap-3 px-3 py-2 text-sm">
                            <input
                              type="checkbox"
                              aria-label={`Buat barang ${item.nama}`}
                              className="mt-2.5 size-4 shrink-0 accent-tombol"
                              checked={on}
                              onChange={() => toggleBaru(item.baris)}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="font-medium break-words">{item.nama}</p>
                              <p className="text-xs text-tinta-redup">
                                stok awal {formatAngka(item.stok)} · baris {item.baris}
                              </p>
                              {item.mirip ? <p className="mt-0.5 text-xs font-semibold text-bahaya">Mirip barang yang sudah ada: {item.mirip}</p> : null}
                              {item.tebakan && brandOf[item.baris] === item.brandId ? <p className="mt-0.5 text-xs text-tinta-redup">Brand disarankan dari awalan nama. Ganti kalau salah.</p> : null}
                              {item.brandAsal ? (
                                <p className="mt-0.5 text-xs text-tinta-redup">
                                  Brand di file: "{item.brandAsal}" tidak dikenali{item.saran ? `, mungkin ${item.saran}` : ''}.
                                </p>
                              ) : null}
                              <div role="radiogroup" aria-label={`Cara memasukkan ${item.nama}`} className="mt-1.5 inline-flex rounded-lg border border-garis p-0.5 text-xs font-semibold">
                                {[
                                  ['baru', 'Barang baru'],
                                  ['ganti', 'Ganti nama barang lama'],
                                ].map(([mode, teksMode]) => (
                                  <button
                                    key={mode}
                                    type="button"
                                    role="radio"
                                    aria-checked={(modeOf[item.baris] ?? 'baru') === mode}
                                    disabled={!on}
                                    onClick={() => setModeOf((current) => ({ ...current, [item.baris]: mode }))}
                                    className={cn('rounded-md px-2.5 py-1.5 transition-colors', (modeOf[item.baris] ?? 'baru') === mode ? 'bg-tombol text-white' : 'text-tinta-redup hover:text-tinta')}
                                  >
                                    {teksMode}
                                  </button>
                                ))}
                              </div>
                              {(modeOf[item.baris] ?? 'baru') === 'baru' ? (
                                <select
                                  aria-label={`Brand untuk ${item.nama}`}
                                  aria-invalid={kosong || undefined}
                                  className={cn('ctl mt-1.5 h-9 w-full rounded-lg border bg-lembar px-2 text-sm', kosong ? 'border-bahaya' : 'border-garis')}
                                  value={brandOf[item.baris] ?? ''}
                                  onChange={(event) => setBrandOf((current) => ({ ...current, [item.baris]: event.target.value ? Number(event.target.value) : undefined }))}
                                  disabled={!on}
                                >
                                  <option value="">Pilih brand…</option>
                                  {brandAktif.map((brand) => (
                                    <option key={brand.id} value={brand.id}>
                                      {brand.name}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <div className="mt-1.5 space-y-1.5">
                                  <input
                                    type="search"
                                    aria-label={`Cari barang lama untuk ${item.nama}`}
                                    placeholder="Cari barang lama…"
                                    className="ctl h-9 w-full rounded-lg border border-garis bg-lembar px-2 text-sm"
                                    value={cariOf[item.baris] ?? ''}
                                    onChange={(event) => setCariOf((current) => ({ ...current, [item.baris]: event.target.value }))}
                                    disabled={!on}
                                  />
                                  <select
                                    aria-label={`Barang lama yang diganti namanya menjadi ${item.nama}`}
                                    aria-invalid={(on && !targetOf[item.baris]) || undefined}
                                    className={cn('ctl h-9 w-full rounded-lg border bg-lembar px-2 text-sm', on && !targetOf[item.baris] ? 'border-bahaya' : 'border-garis')}
                                    value={targetOf[item.baris] ?? ''}
                                    onChange={(event) => setTargetOf((current) => ({ ...current, [item.baris]: event.target.value ? Number(event.target.value) : undefined }))}
                                    disabled={!on}
                                  >
                                    <option value="">{cariOf[item.baris] ? 'Pilih dari hasil pencarian…' : 'Rekomendasi barang lama (maks. 3) atau cari…'}</option>
                                    {kandidat(item).map((lama) => (
                                      <option key={lama.id} value={lama.id}>
                                        {lama.name} · {lama.brand} · stok {lama.stock}
                                      </option>
                                    ))}
                                  </select>
                                  {item.miripId && targetOf[item.baris] !== item.miripId && !plan.cocokIds.includes(item.miripId) ? (
                                    <button type="button" className="text-xs font-semibold text-pena" disabled={!on} onClick={() => setTargetOf((current) => ({ ...current, [item.baris]: item.miripId }))}>
                                      Pilih yang mirip: {item.mirip}
                                    </button>
                                  ) : null}
                                  {targetOf[item.baris] && itemById.get(targetOf[item.baris]) ? (
                                    <p className="text-xs text-tinta-redup">
                                      {itemById.get(targetOf[item.baris]).name} → <b>{item.nama}</b>. Brand tetap {itemById.get(targetOf[item.baris]).brand}. Stok{' '}
                                      {itemById.get(targetOf[item.baris]).stock === item.stok ? `tetap ${formatAngka(item.stok)}` : `${formatAngka(itemById.get(targetOf[item.baris]).stock)} → ${formatAngka(item.stok)}`}.
                                    </p>
                                  ) : null}
                                </div>
                              )}
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  </>
                )
              ) : null}

              {tab === 'ubah' ? (
                plan.ubah.length === 0 ? (
                  <p className="p-4 text-sm text-tinta-redup">Tidak ada stok yang berubah.</p>
                ) : (
                  <ul className="divide-y divide-garis-halus">
                    {plan.ubah.map((item) => (
                      <li key={item.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium break-words">{item.nama}</span>
                          <span className="block text-xs text-tinta-redup">{item.brand}</span>
                        </span>
                        <span className="shrink-0 text-right tabular-nums">
                          {formatAngka(item.sekarang)} → <b>{formatAngka(item.baru)}</b>
                          <span className={cn('ml-1.5 text-xs font-semibold', item.selisih > 0 ? 'text-pena' : 'text-bahaya')}>
                            ({item.selisih > 0 ? '+' : ''}
                            {formatAngka(item.selisih)})
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )
              ) : null}

              {tab === 'lewati' ? (
                plan.lewati.length === 0 ? (
                  <p className="p-4 text-sm text-tinta-redup">Tidak ada baris yang dilewati.</p>
                ) : (
                  <ul className="divide-y divide-garis-halus">
                    {plan.lewati.map((item) => (
                      <li key={item.baris} className="px-3 py-2 text-sm">
                        <span className="block font-medium break-words">
                          Baris {item.baris}: {item.nama}
                        </span>
                        <span className="block text-xs text-bahaya">{item.alasan}</span>
                      </li>
                    ))}
                  </ul>
                )
              ) : null}
            </div>

            <p className="rounded-lg bg-kertas px-2.5 py-2 text-xs leading-snug text-tinta-redup" aria-live="polite">
              {tidakAda
                ? 'Belum ada yang akan disimpan. Centang barang baru di tab "Baru", atau perbaiki file lalu pilih ulang.'
                : belumLengkap
                  ? `${tanpaBrand + tanpaTarget} baris di tab "Baru" belum lengkap (${tanpaBrand ? `${tanpaBrand} belum dipilih brand-nya` : ''}${tanpaBrand && tanpaTarget ? ', ' : ''}${tanpaTarget ? `${tanpaTarget} belum dipilih barang lama yang diganti namanya` : ''}). Lengkapi atau hilangkan centangnya.`
                  : `Akan dibuat ${baruDipilih.length} barang baru, ${gantiDipilih.length} barang diganti nama, dan ${jumlahUbah} stok disesuaikan, dicatat tanggal ${formatDisplay(today)}. Barang yang tidak ada di file tidak diubah.`}
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1" onClick={reset}>
                {result ? 'Impor file lain' : 'Kembali'}
              </Button>
              <Button type="button" className="flex-1" onClick={handleSimpan} disabled={tidakAda || belumLengkap}>
                <Save />
                Simpan perubahan
              </Button>
            </div>
            {result ? (
              <Button type="button" variant="ghost" onClick={() => handleOpenChange(false)}>
                Tutup
              </Button>
            ) : null}
          </>
        ) : null}

        {step === 'simpan' ? (
          <div className="py-6 text-center" role="status" aria-live="polite">
            <p className="text-sm font-semibold tabular-nums">
              Menyimpan {progress[0]} dari {progress[1]}…
            </p>
            <div className="mx-auto mt-3 h-2 w-full max-w-xs overflow-hidden rounded-full bg-garis-halus">
              <div className="h-full bg-tombol transition-[width]" style={{ width: `${progress[1] ? (progress[0] / progress[1]) * 100 : 0}%` }} />
            </div>
          </div>
        ) : null}

      </div>
    </Modal>
  )
}
