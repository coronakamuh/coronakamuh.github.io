// Menyimpan hasil impor stok. Memakai jalur yang sama dengan form biasa: tambahBarang dan catatMutasi (adjust, fungsi database atomik).
import { catatMutasi } from '@/services/movements'
import { tambahBarang } from '@/services/items'

/**
 * baru: [{ nama, brandId, stok }], ubah: [{ id, nama, sekarang, baru }], tanggal: 'YYYY-MM-DD' (hari ini).
 * Berurutan, satu per satu. Yang gagal tidak menghentikan sisanya. onProgress(selesai, total).
 * Mengembalikan { dibuat, disesuaikan, gagal: [{ nama, alasan }] }.
 */
export async function jalankanImpor({ baru, ubah, tanggal }, onProgress = () => {}) {
  const total = baru.length + ubah.length
  const hasil = { dibuat: 0, disesuaikan: 0, gagal: [] }
  let selesai = 0
  for (const item of baru) {
    try {
      await tambahBarang({ nama: item.nama, stokAwal: item.stok, brandId: item.brandId })
      hasil.dibuat += 1
    } catch (error) {
      hasil.gagal.push({ nama: item.nama, alasan: error.message })
    }
    selesai += 1
    onProgress(selesai, total)
  }
  for (const item of ubah) {
    try {
      await catatMutasi({ barangId: item.id, tanggal, mode: 'adjust', qty: item.baru, expectedStock: item.sekarang })
      hasil.disesuaikan += 1
    } catch (error) {
      hasil.gagal.push({ nama: item.nama, alasan: error.message })
    }
    selesai += 1
    onProgress(selesai, total)
  }
  return hasil
}
