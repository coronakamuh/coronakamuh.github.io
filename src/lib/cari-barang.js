// Pencarian nama barang untuk kotak rekomendasi. Tidak peduli huruf besar/kecil, tanda baca (- / . ,) dianggap spasi,
// jadi "02 60" juga menemukan "02-60". Hasil diurutkan: awal nama dulu, lalu yang makin jauh/mendekati.

const BUKAN_HURUF_ANGKA = /[^\p{L}\p{N}]+/gu

export function normalisasi(teks) {
  return String(teks ?? '').toLocaleLowerCase('id').replace(BUKAN_HURUF_ANGKA, ' ').trim()
}

/** Benar bila a dan b hanya beda paling banyak satu huruf (salah huruf, kurang, lebih, atau tertukar). */
function selisihSatu(a, b) {
  if (a === b) return true
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1
  if (a.length === b.length) {
    return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  }
  const [pendek, panjang] = a.length < b.length ? [a, b] : [b, a]
  return pendek.slice(i) === panjang.slice(i + 1)
}

/** Siapkan sekali per daftar barang (bukan tiap ketikan). */
export function bangunIndeks(daftar, ambilNama) {
  return daftar.map((ref) => {
    const nama = ambilNama(ref)
    const normal = normalisasi(nama)
    return { ref, nama, normal, kata: normal.split(' '), padat: normal.replace(/ /g, '') }
  })
}

function tingkat(entri, q, token, qPadat, awalKata) {
  if (entri.normal.startsWith(q)) return 0 // awal nama
  if (` ${entri.normal}`.includes(` ${q}`)) return 1 // awal salah satu kata
  if (token.every((t) => entri.kata.some((w) => w.startsWith(t)))) return 2 // semua kata ada, urutan bebas
  if (entri.normal.includes(q)) return 3 // ada di tengah kata
  if (awalKata && awalKata.test(entri.normal)) return 4 // tanpa spasi di awal kata: "0260" ~ "02-60"
  if (qPadat.length >= 3 && entri.padat.includes(qPadat)) return 5 // tanpa spasi di mana saja
  if (token.every((t) => entri.normal.includes(t))) return 6
  const mirip = token.every(
    (t) => entri.normal.includes(t) || (t.length >= 4 && entri.kata.some((w) => selisihSatu(t, w.slice(0, t.length)) || selisihSatu(t, w))),
  )
  return mirip ? 7 : -1 // salah ketik satu huruf
}

export function cariBarang(indeks, kueri, batas = 50) {
  const q = normalisasi(kueri)
  if (!q) return []
  const token = q.split(' ')
  const qPadat = q.replace(/ /g, '')
  // "0260" cocok dengan "02 60" (spasi/strip boleh ada di antara tiap huruf), asal dimulai di awal sebuah kata.
  const awalKata = qPadat.length >= 3 ? new RegExp(`(?:^| )${[...qPadat].join(' ?')}`, 'u') : null
  const cocok = []
  for (const entri of indeks) {
    const t = tingkat(entri, q, token, qPadat, awalKata)
    if (t >= 0) cocok.push({ t, entri })
  }
  cocok.sort((a, b) => a.t - b.t || a.entri.nama.localeCompare(b.entri.nama, 'id', { numeric: true }))
  return cocok.slice(0, batas).map((c) => c.entri.ref)
}
