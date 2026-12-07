// Pembaca .xlsx sederhana (sheet pertama saja), tanpa pustaka tambahan: berkas .xlsx adalah ZIP berisi XML.
// Hasil: array baris, tiap baris array sel (teks atau angka; sel kosong = undefined).

const dekode = new TextDecoder('utf-8')

async function inflasi(bytes) {
  const aliran = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(aliran).arrayBuffer())
}

/** Baca daftar berkas di dalam ZIP lewat central directory. Mengembalikan peta nama -> fungsi pembaca teks. */
function bacaZip(buffer) {
  const view = new DataView(buffer)
  const bytes = new Uint8Array(buffer)
  let eocd = -1
  for (let i = buffer.byteLength - 22; i >= Math.max(0, buffer.byteLength - 65557); i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new Error('Berkas bukan .xlsx yang valid')
  const jumlah = view.getUint16(eocd + 10, true)
  let pos = view.getUint32(eocd + 16, true)
  const berkas = new Map()
  for (let n = 0; n < jumlah; n += 1) {
    if (view.getUint32(pos, true) !== 0x02014b50) throw new Error('Struktur .xlsx tidak dikenali')
    const metode = view.getUint16(pos + 10, true)
    const ukuran = view.getUint32(pos + 20, true)
    const panjangNama = view.getUint16(pos + 28, true)
    const panjangExtra = view.getUint16(pos + 30, true)
    const panjangKomentar = view.getUint16(pos + 32, true)
    const lokal = view.getUint32(pos + 42, true)
    const nama = dekode.decode(bytes.subarray(pos + 46, pos + 46 + panjangNama))
    berkas.set(nama, async () => {
      const awal = lokal + 30 + view.getUint16(lokal + 26, true) + view.getUint16(lokal + 28, true)
      const mentah = bytes.subarray(awal, awal + ukuran)
      const isi = metode === 0 ? mentah : await inflasi(mentah)
      return dekode.decode(isi)
    })
    pos += 46 + panjangNama + panjangExtra + panjangKomentar
  }
  return berkas
}

const ENTITAS = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const bukaEntitas = (teks) =>
  teks.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (semua, kode) => {
    if (kode[0] === '#') return String.fromCodePoint(kode[1] === 'x' || kode[1] === 'X' ? parseInt(kode.slice(2), 16) : parseInt(kode.slice(1), 10))
    return ENTITAS[kode.toLowerCase()] ?? semua
  })

/** Gabungkan semua <t> di dalam satu potongan XML (teks kaya punya beberapa <t>); teks fonetik <rPh> dilewati. */
function gabungTeks(xml) {
  const bersih = xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '')
  let hasil = ''
  for (const cocok of bersih.matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)) hasil += bukaEntitas(cocok[1] ?? '')
  return hasil
}

function kolomKeIndeks(huruf) {
  let indeks = 0
  for (const ch of huruf) indeks = indeks * 26 + (ch.charCodeAt(0) - 64)
  return indeks - 1
}

export async function bacaXlsx(file) {
  const berkas = bacaZip(await file.arrayBuffer())
  const namaSheet = [...berkas.keys()].filter((nama) => /^xl\/worksheets\/sheet\d+\.xml$/.test(nama)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))[0]
  if (!namaSheet) throw new Error('Sheet tidak ditemukan di berkas ini')
  const teksBersama = []
  if (berkas.has('xl/sharedStrings.xml')) {
    const xml = await berkas.get('xl/sharedStrings.xml')()
    for (const cocok of xml.matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)) teksBersama.push(gabungTeks(cocok[1] ?? ''))
  }
  const xml = await berkas.get(namaSheet)()
  const baris = []
  for (const r of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const nomor = Number(/\br="(\d+)"/.exec(r[1])?.[1] ?? baris.length + 1)
    const sel = []
    for (const c of (r[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = /\br="([A-Z]+)\d+"/.exec(c[1])?.[1]
      if (!ref) continue
      const tipe = /\bt="([^"]+)"/.exec(c[1])?.[1] ?? 'n'
      const dalam = c[2] ?? ''
      let nilai
      if (tipe === 'inlineStr') nilai = gabungTeks(dalam)
      else {
        const v = /<v\b[^>]*?>([\s\S]*?)<\/v>/.exec(dalam)?.[1]
        if (v !== undefined) {
          if (tipe === 's') nilai = teksBersama[Number(v)]
          else if (tipe === 'str' || tipe === 'e') nilai = bukaEntitas(v)
          else if (tipe === 'b') nilai = v === '1'
          else nilai = Number(v)
        }
      }
      sel[kolomKeIndeks(ref)] = nilai
    }
    baris[nomor - 1] = sel
  }
  return Array.from(baris, (b) => b ?? [])
}
