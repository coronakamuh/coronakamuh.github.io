// Impor barang dari Excel (kolom Name, Brand, Sales Price). Hanya MENAMBAH: barang yang namanya sudah ada dilewati.
// Brand dicocokkan tanpa peduli huruf besar/kecil; brand yang belum ada dibuat NONAKTIF (tidak memenuhi Dashboard dan Target Brand).
import { friendlyError } from '@/services/errors'
import { fetchAll } from '@/services/queries'
import { supabase } from '@/services/supabase'

// Ejaan di Excel -> brand yang sudah ada di database.
const SAMAKAN_BRAND = { bellezza: 'belleza', pjs: 'pjs handle', vapely: 'vapely/wepe', 'excellent door': 'excellent' }

export const kunci = (teks) => String(teks ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('id')

/** Ubah baris mentah hasil bacaXlsx menjadi [{ nama, brand, harga }]. Baris pertama harus judul kolom. */
export function bacaTabelBarang(rows) {
  const judul = (rows[0] ?? []).map(kunci)
  const kolomNama = judul.findIndex((j) => j === 'name' || j === 'nama')
  const kolomBrand = judul.findIndex((j) => j === 'brand' || j === 'merek')
  const kolomHarga = judul.findIndex((j) => j === 'sales price' || j === 'harga')
  if (kolomNama < 0) throw new Error('Kolom "Name" tidak ditemukan di baris pertama berkas.')
  const hasil = []
  for (const row of rows.slice(1)) {
    const nama = String(row[kolomNama] ?? '').trim()
    if (!nama) continue
    const harga = kolomHarga >= 0 && row[kolomHarga] !== undefined && row[kolomHarga] !== '' ? Number(row[kolomHarga]) : null
    hasil.push({
      nama,
      brand: kolomBrand >= 0 ? String(row[kolomBrand] ?? '').trim() : '',
      harga: Number.isFinite(harga) && harga >= 0 ? harga : null,
    })
  }
  return hasil
}

/** Semua nama barang di database, termasuk yang diarsipkan (supaya tidak ada nama kembar). */
export async function getSemuaNamaBarang() {
  const rows = await fetchAll(() => supabase.from('barang').select('id, nama').order('id'))
  return rows.map((row) => row.nama)
}

/** Susun rencana impor tanpa menulis apa pun. */
export function rencanaImpor({ baris, brands, namaAda }) {
  const sudah = new Set(namaAda.map(kunci))
  const brandAda = new Map(brands.map((brand) => [kunci(brand.name), brand.id]))
  const brandBaru = new Map() // kunci -> nama seperti di Excel
  const baru = []
  let sudahAda = 0
  for (const row of baris) {
    const k = kunci(row.nama)
    if (sudah.has(k)) {
      sudahAda += 1
      continue
    }
    sudah.add(k)
    let brandKey = ''
    if (row.brand) {
      brandKey = SAMAKAN_BRAND[kunci(row.brand)] ?? kunci(row.brand)
      if (!brandAda.has(brandKey) && !brandBaru.has(brandKey)) brandBaru.set(brandKey, row.brand)
    }
    baru.push({ nama: row.nama, brandKey, harga: row.harga })
  }
  return {
    baru,
    sudahAda,
    brandBaru: [...brandBaru.values()],
    brandAda,
    tanpaBrand: baru.filter((b) => !b.brandKey).length,
  }
}

async function sisipkan(tabel, daftar, ukuran, kolom, onKemajuan) {
  const hasil = []
  for (let i = 0; i < daftar.length; i += ukuran) {
    const { data, error } = await supabase.from(tabel).insert(daftar.slice(i, i + ukuran)).select(kolom)
    if (error) throw friendlyError(error)
    hasil.push(...data)
    onKemajuan?.(Math.min(i + ukuran, daftar.length), daftar.length)
  }
  return hasil
}

/** Jalankan rencana: buat brand baru (nonaktif), lalu masukkan barang (stok awal 0). Aman diulang: yang sudah masuk dilewati. */
export async function jalankanImpor(rencana, onKemajuan) {
  const idBrand = new Map(rencana.brandAda)
  if (rencana.brandBaru.length > 0) {
    const dibuat = await sisipkan('brand', rencana.brandBaru.map((nama) => ({ nama, aktif: false })), 100, 'id, nama')
    for (const row of dibuat) idBrand.set(kunci(row.nama), row.id)
  }
  const barang = rencana.baru.map((b) => ({ nama: b.nama, stok_awal: 0, brand_id: b.brandKey ? idBrand.get(b.brandKey) ?? null : null, harga: b.harga }))
  await sisipkan('barang', barang, 500, 'id', onKemajuan)
  return { barang: barang.length, brand: rencana.brandBaru.length }
}
