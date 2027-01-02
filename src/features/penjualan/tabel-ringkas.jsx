import { useState } from 'react'
import { formatAngka, formatRupiah } from '@/lib/format'

/** Mode 2: satu transaksi satu baris, tanggal 1 paling atas. Nama barang yang tidak muat dipotong dengan "…". */
export function TabelRingkas({ rows, onEdit }) {
  const angka = 'border border-garis px-1 py-1.5 text-right whitespace-nowrap tabular-nums'
  // Bila semua baris yang tampil satu brand (filter brand dipakai), jumlahkan totalnya di bawah tabel.
  const brand = rows.every((row) => row.brand === rows[0].brand) ? rows[0].brand : ''
  const jumlah = rows.reduce((n, row) => n + row.total, 0)
  // Baris yang dicentang; hanya baris yang masih tampil yang ikut dijumlahkan.
  const [checked, setChecked] = useState(() => new Set())
  const picked = rows.filter((row) => checked.has(row.id))
  const pickedTotal = picked.reduce((n, row) => n + row.total, 0)
  const all = rows.length > 0 && picked.length === rows.length
  const toggle = (id) =>
    setChecked((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })
  const box = 'block size-4 accent-tombol'
  return (
    <div className="overflow-x-auto px-2 pb-3">
      <table className="w-full table-auto border-collapse text-[11px] sm:text-sm">
        <caption className="sr-only">Transaksi terbaru (ringkas). Ketuk nama barang untuk mengubah.</caption>
        <thead className="bg-kertas text-tinta-redup">
          <tr>
            <th scope="col" className="border border-garis px-1 py-1.5">
              <input type="checkbox" className={box} aria-label="Pilih semua" checked={all} onChange={() => setChecked(all ? new Set() : new Set(rows.map((row) => row.id)))} />
            </th>
            {['Tgl', 'Barang', 'Qty', 'Harga', 'Total'].map((label, i) => (
              <th key={label} scope="col" className={`border border-garis px-1 py-1.5 font-semibold whitespace-nowrap ${i > 1 ? 'text-right' : 'text-left'} ${i === 1 ? 'w-full' : ''}`}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...rows].reverse().map((row) => (
            <tr key={row.id}>
              <td className="border border-garis px-1 py-1.5">
                <input type="checkbox" className={box} aria-label={`Pilih ${row.item}`} checked={checked.has(row.id)} onChange={() => toggle(row.id)} />
              </td>
              <td className="border border-garis px-1 py-1.5 whitespace-nowrap tabular-nums">{row.date.slice(8, 10)}/{row.date.slice(5, 7)}</td>
              <td className="w-full max-w-0 border border-garis px-1 py-1.5">
                <button type="button" className="block w-full truncate text-left" title={row.item} onClick={() => onEdit(row)}>{row.item}</button>
              </td>
              <td className={angka}>{formatAngka(row.qty)}pcs</td>
              <td className={angka}>{formatRupiah(row.price)}</td>
              <td className={`${angka} font-semibold`}>{formatRupiah(row.total)}</td>
            </tr>
          ))}
        </tbody>
        {brand || picked.length > 0 ? (
          <tfoot className="bg-kertas font-bold">
            {picked.length > 0 ? (
              <tr>
                <th scope="row" colSpan={5} className="border border-garis px-1 py-2 text-left">Dipilih ({formatAngka(picked.length)})</th>
                <td className={angka}>{formatRupiah(pickedTotal)}</td>
              </tr>
            ) : null}
            {brand ? (
              <tr>
                <th scope="row" colSpan={5} className="border border-garis px-1 py-2 text-left uppercase">Total {brand}</th>
                <td className={angka}>{formatRupiah(jumlah)}</td>
              </tr>
            ) : null}
          </tfoot>
        ) : null}
      </table>
    </div>
  )
}
