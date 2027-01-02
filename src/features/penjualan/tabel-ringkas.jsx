import { formatAngka, formatRupiah } from '@/lib/format'

/** Mode 2: satu transaksi satu baris, tanggal 1 paling atas. Nama barang yang tidak muat dipotong dengan "…". */
export function TabelRingkas({ rows, onEdit }) {
  const angka = 'border border-garis px-1 py-1.5 text-right whitespace-nowrap tabular-nums'
  // Bila semua baris yang tampil satu brand (filter brand dipakai), jumlahkan totalnya di bawah tabel.
  const brand = rows.every((row) => row.brand === rows[0].brand) ? rows[0].brand : ''
  const jumlah = rows.reduce((n, row) => n + row.total, 0)
  return (
    <div className="overflow-x-auto px-2 pb-3">
      <table className="w-full table-auto border-collapse text-[11px] sm:text-sm">
        <caption className="sr-only">Transaksi terbaru (ringkas). Ketuk nama barang untuk mengubah.</caption>
        <thead className="bg-kertas text-tinta-redup">
          <tr>
            {['Tgl', 'Barang', 'Qty', 'Harga', 'Total'].map((label, i) => (
              <th key={label} scope="col" className={`border border-garis px-1 py-1.5 font-semibold whitespace-nowrap ${i > 1 ? 'text-right' : 'text-left'} ${i === 1 ? 'w-full' : ''}`}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...rows].reverse().map((row) => (
            <tr key={row.id}>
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
        {brand ? (
          <tfoot className="bg-kertas font-bold">
            <tr>
              <th scope="row" colSpan={4} className="border border-garis px-1 py-2 text-left uppercase">Total {brand}</th>
              <td className={angka}>{formatRupiah(jumlah)}</td>
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  )
}
