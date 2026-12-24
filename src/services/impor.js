// Menyimpan hasil impor stok. Memakai jalur yang sama dengan form biasa: tambahBarang dan catatMutasi (adjust, fungsi database atomik).
import { catatMutasi } from '@/services/movements'
import { tambahBarang, ubahBarang } from '@/services/items'

/**
 * baru: [{ nama, brandId, stok }], ubah: [{ id, nama, sekarang, baru }], tanggal: 'YYYY-MM-DD' (hari ini).
 * ganti: [{ id, namaLama, namaBaru, brandId, sekarang, baru }] = barang lama diganti namanya (brand tetap), lalu stok disesuaikan bila angkanya beda.
 * Berurutan, satu per satu. Yang gagal tidak menghentikan sisanya. onProgress(selesai, total).
 * Mengembalikan { dibuat, diganti, disesuaikan, gagal: [{ nama, alasan }], selesai: { baris: [..], ubah: [id..] } }.
 * selesai = baris Excel (barang baru / ganti nama) dan id barang (stok berubah) yang sudah diproses, supaya pratinjau bisa menyisakan sisanya.
 */
export async function jalankanImpor({ baru, ubah, ganti = [], tanggal }, onProgress = () => {}) {
  const total = baru.length + ubah.length + ganti.length
  const hasil = { dibuat: 0, diganti: 0, disesuaikan: 0, gagal: [], selesai: { baris: [], ubah: [] } }
  let selesai = 0
  for (const item of baru) {
    try {
      await tambahBarang({ nama: item.nama, stokAwal: item.stok, brandId: item.brandId })
      hasil.dibuat += 1
      hasil.selesai.baris.push(item.baris)
    } catch (error) {
      hasil.gagal.push({ nama: item.nama, alasan: error.message })
    }
    selesai += 1
    onProgress(selesai, total)
  }
  for (const item of ganti) {
    try {
      await ubahBarang({ id: item.id, nama: item.namaBaru, brandId: item.brandId })
      hasil.diganti += 1
      hasil.selesai.baris.push(item.baris)
    } catch (error) {
      hasil.gagal.push({ nama: `${item.namaLama} → ${item.namaBaru}`, alasan: error.message })
      selesai += 1
      onProgress(selesai, total)
      continue
    }
    if (item.baru !== item.sekarang) {
      try {
        await catatMutasi({ barangId: item.id, tanggal, mode: 'adjust', qty: item.baru, expectedStock: item.sekarang })
        hasil.disesuaikan += 1
      } catch (error) {
        hasil.gagal.push({ nama: item.namaBaru, alasan: `Nama sudah diganti, tetapi stok gagal disesuaikan: ${error.message}` })
      }
    }
    selesai += 1
    onProgress(selesai, total)
  }
  for (const item of ubah) {
    try {
      await catatMutasi({ barangId: item.id, tanggal, mode: 'adjust', qty: item.baru, expectedStock: item.sekarang })
      hasil.disesuaikan += 1
      hasil.selesai.ubah.push(item.id)
    } catch (error) {
      hasil.gagal.push({ nama: item.nama, alasan: error.message })
    }
    selesai += 1
    onProgress(selesai, total)
  }
  return hasil
}
