// Logika murni impor stok dari Excel: memetakan kolom dan menyusun rencana (barang baru, stok berubah, dilewati).
// Tidak menyentuh database; hasilnya ditampilkan sebagai pratinjau dan baru disimpan setelah dikonfirmasi.

export const NAMA_MAKS = 150

export const norm = (teks) => String(teks ?? '').replace(/\s+/g, ' ').trim().toLowerCase()
const teks = (nilai) => (nilai === undefined || nilai === null ? '' : String(nilai).replace(/\s+/g, ' ').trim())

const JUDUL = {
  nama: ['nama barang', 'nama', 'barang', 'nama produk', 'produk'],
  brand: ['brand', 'merk', 'merek'],
  stok: ['stok sebenarnya', 'stok', 'jumlah', 'qty', 'stock'],
}

/** Cari kolom dari judul di baris pertama. Mengembalikan { indeks: { nama, brand, stok }, hilang: [..], ditemukan: [..] }. */
export function petakanKolom(barisJudul = []) {
  const indeks = {}
  barisJudul.forEach((sel, i) => {
    const judul = norm(sel)
    if (!judul) return
    for (const [kunci, daftar] of Object.entries(JUDUL)) {
      if (indeks[kunci] === undefined && daftar.includes(judul)) indeks[kunci] = i
    }
  })
  const hilang = []
  if (indeks.nama === undefined) hilang.push('Nama Barang')
  if (indeks.stok === undefined) hilang.push('Stok')
  return { indeks, hilang, ditemukan: barisJudul.map(teks).filter(Boolean) }
}

/** Stok harus bilangan bulat >= 0 (angka atau teks angka). Selain itu null. */
export function bacaStok(nilai) {
  if (typeof nilai === 'number') return Number.isInteger(nilai) && nilai >= 0 ? nilai : null
  const t = teks(nilai)
  return /^\d+$/.test(t) ? Number(t) : null
}

function jarak(a, b) {
  const baris = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i += 1) {
    let kiri = i - 1
    baris[0] = i
    for (let j = 1; j <= b.length; j += 1) {
      const atas = baris[j]
      baris[j] = Math.min(baris[j] + 1, baris[j - 1] + 1, kiri + (a[i - 1] === b[j - 1] ? 0 : 1))
      kiri = atas
    }
  }
  return baris[b.length]
}

/** Kemiripan 0..1 antara dua nama yang sudah dinormalkan. */
export function kemiripan(a, b) {
  if (!a || !b) return 0
  if (a === b) return 1
  const pendek = a.length < b.length ? a : b
  const panjang = a.length < b.length ? b : a
  if (pendek.length >= 4 && panjang.includes(pendek)) return 0.85
  return 1 - jarak(a, b) / Math.max(a.length, b.length)
}

/** Yang paling mirip dari daftar { nama, ... }; null bila di bawah ambang. */
export function paling(namaNorm, daftar, ambang = 0.78) {
  let terbaik = null
  let skor = ambang
  for (const entri of daftar) {
    const nilai = kemiripan(namaNorm, entri.kunci)
    if (nilai >= skor) {
      skor = nilai
      terbaik = entri
    }
  }
  return terbaik
}

/**
 * Tebak brand dari seluruh nama barang (kata brand boleh di mana saja; di awal sedikit lebih diutamakan) ("Excelent pintu kayu" -> brand "Excellent"). Hanya brand aktif.
 * Kata brand harus sama persis (per kata), atau mirip (salah ketik satu dua huruf) untuk nama brand >= 5 huruf.
 * Bila beberapa brand cocok, yang paling mirip menang; seri: nama brand terpanjang. Mengembalikan brand atau null.
 */
export function tebakBrand(nama, brands) {
  const kata = norm(nama).split(' ').filter(Boolean)
  let terbaik = null
  let skor = 0
  for (const brand of brands) {
    if (!brand.active) continue
    const kunci = norm(brand.name)
    if (!kunci) continue
    const jumlahKata = kunci.split(' ').length
    let nilai = 0
    // Cari di seluruh nama (bukan hanya awalan): geser jendela kata. Di awal nama diberi sedikit bonus.
    for (let mulai = 0; mulai + jumlahKata <= kata.length; mulai += 1) {
      const potongan = kata.slice(mulai, mulai + jumlahKata).join(' ')
      let cocok = 0
      if (potongan === kunci) cocok = 1
      else if (kunci.length >= 5) {
        const mirip = kemiripan(potongan, kunci)
        if (mirip >= 0.85) cocok = mirip
      }
      if (cocok && mulai > 0) cocok -= 0.04
      if (cocok > nilai) nilai = cocok
    }
    if (nilai > skor || (nilai === skor && nilai > 0 && terbaik && kunci.length > norm(terbaik.name).length)) {
      skor = nilai
      terbaik = brand
    }
  }
  return terbaik
}

/** Kemiripan seluruh nama: yang terbesar dari kemiripan huruf dan kesamaan kata (urutan kata tidak penting). */
export function kemiripanNama(a, b) {
  const x = new Set(a.split(' ').filter(Boolean))
  const y = new Set(b.split(' ').filter(Boolean))
  let sama = 0
  for (const kata of x) if (y.has(kata)) sama += 1
  const kata = x.size + y.size ? (2 * sama) / (x.size + y.size) : 0
  return Math.max(kemiripan(a, b), kata)
}

/**
 * baris: hasil bacaXlsx (baris 1 = judul). barang: [{ id, name, brand, stock }] di aplikasi. brands: [{ id, name, active }].
 * Hasil: { baru, ubah, sama, lewati, totalBaris, cocokIds }  (cocokIds = id barang lama yang namanya ada di file, tidak boleh jadi target ganti nama).
 *  baru:  [{ baris, nama, brandId, tebakan, brandAsal, saran, stok, mirip, miripId }]
 *         tebakan = true bila brandId ditebak dari awalan nama (bukan dari kolom Brand di file).
 *         brandId = brand dari kolom Brand di file bila cocok dan aktif, selain itu null (dipilih di pratinjau; brand wajib).
 *         brandAsal = teks brand di file yang tidak dikenali (untuk petunjuk), saran = nama brand yang mirip.
 *  ubah:  [{ baris, id, nama, brand, sekarang, baru, selisih }]
 *  lewati: [{ baris, nama, alasan }]
 */
export function susunRencana({ baris, barang, brands }) {
  const peta = petakanKolom(baris[0] ?? [])
  if (peta.hilang.length) return { galat: peta }
  const { nama: kNama, brand: kBrand, stok: kStok } = peta.indeks

  const barangPerNama = new Map()
  for (const item of barang) {
    const kunci = norm(item.name)
    barangPerNama.set(kunci, [...(barangPerNama.get(kunci) ?? []), item])
  }
  const daftarBarang = [...barangPerNama.entries()].map(([kunci, [item]]) => ({ kunci, nama: item.name, id: item.id }))
  const brandPerNama = new Map(brands.map((brand) => [norm(brand.name), brand]))
  const daftarBrand = [...brandPerNama.entries()].map(([kunci, brand]) => ({ kunci, nama: brand.name }))

  const hasil = { baru: [], ubah: [], sama: 0, lewati: [], totalBaris: 0, cocokIds: [] }
  const terlihat = new Set()
  for (let i = 1; i < baris.length; i += 1) {
    const sel = baris[i] ?? []
    const nama = teks(sel[kNama])
    const brandTeks = kBrand === undefined ? '' : teks(sel[kBrand])
    const stokMentah = sel[kStok]
    if (!nama && !brandTeks && (stokMentah === undefined || teks(stokMentah) === '')) continue // baris kosong
    hasil.totalBaris += 1
    const nomor = i + 1
    const lewati = (alasan) => hasil.lewati.push({ baris: nomor, nama: nama || '(tanpa nama)', alasan })

    if (!nama) {
      lewati('Nama barang kosong.')
      continue
    }
    if (nama.length > NAMA_MAKS) {
      lewati(`Nama lebih dari ${NAMA_MAKS} karakter.`)
      continue
    }
    const kunci = norm(nama)
    if (terlihat.has(kunci)) {
      lewati('Nama kembar di dalam file (hanya kemunculan pertama yang dipakai).')
      continue
    }
    terlihat.add(kunci)
    const stok = bacaStok(stokMentah)
    if (stok === null) {
      lewati(`Stok "${teks(stokMentah) || 'kosong'}" bukan bilangan bulat 0 atau lebih.`)
      continue
    }

    const cocok = barangPerNama.get(kunci)
    if (cocok) {
      if (cocok.length > 1) {
        lewati('Ada lebih dari satu barang dengan nama ini di aplikasi, tidak bisa dipastikan yang mana.')
        continue
      }
      const [item] = cocok
      hasil.cocokIds.push(item.id)
      if (item.stock === stok) hasil.sama += 1
      else hasil.ubah.push({ baris: nomor, id: item.id, nama: item.name, brand: item.brand, sekarang: item.stock, baru: stok, selisih: stok - item.stock })
      continue
    }

    // Barang baru: brand dari file dipakai sebagai pilihan awal bila cocok dan aktif; kalau tidak, dipilih di pratinjau.
    const brand = brandTeks ? brandPerNama.get(norm(brandTeks)) : null
    const dariFile = brand && brand.active ? brand : null
    const tebakan = dariFile ? null : tebakBrand(nama, brands)
    const dipakai = dariFile ?? tebakan
    const saran = brandTeks && !dariFile ? paling(norm(brandTeks), daftarBrand, 0.6) : null
    const mirip = paling(kunci, daftarBarang)
    hasil.baru.push({
      baris: nomor,
      nama,
      brandId: dipakai ? dipakai.id : null,
      tebakan: Boolean(tebakan),
      brandAsal: brandTeks && !dariFile ? brandTeks : '',
      saran: saran ? saran.nama : '',
      stok,
      mirip: mirip ? mirip.nama : '',
      miripId: mirip ? mirip.id : null,
    })
  }
  hasil.lewati.sort((a, b) => a.baris - b.baris)
  return hasil
}
