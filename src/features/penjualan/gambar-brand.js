import { formatAngka, formatRupiah } from '@/lib/format'

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

// Warna mengikuti tema dan warna aksen yang sedang dipilih (token CSS di <html>).
function themeColors() {
  const css = getComputedStyle(document.documentElement)
  const token = (name, fallback) => css.getPropertyValue(`--color-${name}`).trim() || fallback
  return {
    paper: token('lembar', '#ffffff'),
    head: document.documentElement.dataset.theme === 'skeu' ? token('pena', '#6b4a2b') : token('tombol', '#1e3a8a'),
    accent: token('pena', '#1e3a8a'),
    ink: token('tinta', '#1b2a33'),
    muted: token('tinta-redup', '#51636d'),
    line: token('garis', '#d9e3e7'),
    band: token('kertas', '#eef5f8'),
  }
}

// Pecah teks jadi beberapa baris agar muat di lebar kolom (kata yang terlalu panjang dipotong per huruf).
function wrap(ctx, value, maxWidth) {
  const lines = []
  let line = ''
  for (const word of String(value).split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width <= maxWidth) {
      line = next
      continue
    }
    if (line) lines.push(line)
    line = ''
    for (const char of word) {
      if (line && ctx.measureText(line + char).width > maxWidth) {
        lines.push(line)
        line = ''
      }
      line += char
    }
  }
  if (line) lines.push(line)
  return lines.length ? lines : ['']
}

/**
 * Gambar PNG penjualan satu brand dalam satu bulan: judul, ringkasan, tabel dengan sel tanggal gabungan (terbaru di atas), total.
 * brand: { name, items, days: [{ date, total, items }], units, revenue } (bentuk dari per-brand.jsx).
 * Digambar dengan canvas supaya tidak butuh pustaka tambahan dan hasilnya sama di semua perangkat.
 */
export function renderBrandImage(brand, monthLabel) {
  const W = 720
  const PAD = 24
  const HEAD = 84
  const SUM = 56
  const COLH = 32
  const ROWH = 32
  const LINEH = 18
  const SUBH = 20
  const FOOT = 64
  const right = W - PAD
  // Batas kolom: TANGGAL | BARANG | QTY | HARGA | TOTAL
  const COLS = [PAD, 130, 396, 456, 576, right]
  const xQty = COLS[3] - 10
  const xHarga = COLS[4] - 10
  const xTotal = right - 10

  const theme = themeColors()
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')

  // Ukur tinggi tiap baris dulu, karena nama barang panjang bisa lebih dari satu baris.
  ctx.font = `400 14px ${FONT}`
  const groups = brand.days.map((day) => {
    const items = day.items.map((item, i) => {
      const lines = wrap(ctx, item.item, COLS[2] - COLS[1] - 20)
      const height = ROWH + (lines.length - 1) * LINEH
      // Total tanggal menumpang di baris terakhir; satu barang tidak perlu karena angkanya sama.
      const subtotal = day.items.length > 1 && i === day.items.length - 1
      return { item, lines, height, rowHeight: height + (subtotal ? SUBH : 0), subtotal }
    })
    return { day, items, height: items.reduce((n, row) => n + row.rowHeight, 0) }
  })

  const H = HEAD + SUM + COLH + groups.reduce((n, group) => n + group.height, 0) + FOOT + 28
  const scale = Math.max(1, Math.min(2, 15000 / H))
  canvas.width = Math.round(W * scale)
  canvas.height = Math.round(H * scale)
  ctx.scale(scale, scale)
  ctx.textBaseline = 'middle'

  const text = (value, x, y, { align = 'left', size = 14, weight = 400, color = theme.ink } = {}) => {
    ctx.font = `${weight} ${size}px ${FONT}`
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.fillText(value, x, y)
  }
  const line = (x1, y1, x2, y2) => {
    ctx.strokeStyle = theme.line
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }

  ctx.fillStyle = theme.paper
  ctx.fillRect(0, 0, W, H)

  // Judul
  ctx.fillStyle = theme.head
  ctx.fillRect(0, 0, W, HEAD)
  text(brand.name, PAD, 34, { size: 24, weight: 700, color: '#ffffff' })
  text(`Penjualan ${monthLabel}`, PAD, 62, { size: 14, color: 'rgba(255,255,255,0.85)' })

  // Ringkasan
  let y = HEAD
  const third = (W - PAD * 2) / 3
  ;[
    ['TRANSAKSI', formatAngka(brand.items.length)],
    ['UNIT', formatAngka(brand.units)],
    ['OMZET', formatRupiah(brand.revenue)],
  ].forEach(([label, value], i) => {
    const x = PAD + third * i
    text(label, x, y + 18, { size: 11, weight: 700, color: theme.muted })
    text(value, x, y + 40, { size: 18, weight: 700 })
  })
  y += SUM

  // Kepala kolom
  const tableTop = y
  ctx.fillStyle = theme.band
  ctx.fillRect(PAD, y, right - PAD, COLH)
  const head = { size: 11, weight: 700, color: theme.muted }
  text('TANGGAL', (COLS[0] + COLS[1]) / 2, y + COLH / 2, { ...head, align: 'center' })
  text('BARANG', COLS[1] + 10, y + COLH / 2, head)
  text('QTY', xQty, y + COLH / 2, { ...head, align: 'right' })
  text('HARGA', xHarga, y + COLH / 2, { ...head, align: 'right' })
  text('TOTAL', xTotal, y + COLH / 2, { ...head, align: 'right' })
  y += COLH
  line(PAD, y + 0.5, right, y + 0.5)

  for (const { day, items, height } of groups) {
    // Sel tanggal gabungan: satu kali, di tengah seluruh baris tanggal itu.
    const date = `${day.date.slice(8, 10)}/${day.date.slice(5, 7)}/${day.date.slice(0, 4)}`
    text(date, (COLS[0] + COLS[1]) / 2, y + height / 2, { size: 14, weight: 700, align: 'center' })
    items.forEach(({ item, lines, height: itemHeight, rowHeight, subtotal }, i) => {
      const mid = y + itemHeight / 2
      lines.forEach((part, n) => text(part, COLS[1] + 10, mid + (n - (lines.length - 1) / 2) * LINEH))
      text(formatAngka(item.qty), xQty, mid, { align: 'right' })
      text(formatRupiah(item.price), xHarga, mid, { align: 'right' })
      text(formatRupiah(item.total), xTotal, mid, { align: 'right', weight: 600 })
      if (subtotal) text(formatRupiah(day.total), xTotal, y + itemHeight + SUBH / 2 - 3, { align: 'right', weight: 700, color: theme.accent })
      y += rowHeight
      // Garis antarbarang tidak melewati kolom tanggal.
      line(i === items.length - 1 ? PAD : COLS[1], y + 0.5, right, y + 0.5)
    })
  }

  // Garis tegak
  for (const x of COLS) line(x + 0.5, tableTop, x + 0.5, y + 0.5)
  line(PAD, tableTop + 0.5, right, tableTop + 0.5)

  // Total
  ctx.fillStyle = theme.head
  ctx.fillRect(PAD, y + 4, W - PAD * 2, 2)
  ctx.fillStyle = theme.band
  ctx.fillRect(0, y + 6, W, FOOT - 6)
  text(`TOTAL ${brand.name}`.toUpperCase(), PAD, y + 6 + (FOOT - 6) / 2, { size: 14, weight: 700 })
  text(formatAngka(brand.units), xQty, y + 6 + (FOOT - 6) / 2, { size: 14, weight: 700, align: 'right' })
  text(formatRupiah(brand.revenue), xTotal, y + 6 + (FOOT - 6) / 2, { size: 16, weight: 700, align: 'right' })
  y += FOOT
  text('Dhouse Digital', W / 2, y + 14, { size: 11, color: theme.muted, align: 'center' })

  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Gambar gagal dibuat'))), 'image/png'))
}

export function saveImage(blob, fileName) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Bagikan gambar. Di HP: lembar bagikan bawaan (pilih WhatsApp). Bila perangkat tidak bisa membagikan berkas
 * (umumnya komputer): gambar disimpan lalu WhatsApp dibuka untuk dilampirkan. Mengembalikan 'dibagikan' | 'dibatalkan' | 'disimpan'.
 */
export async function shareImage(blob, fileName, caption) {
  const file = new File([blob], fileName, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: caption })
      return 'dibagikan'
    } catch (error) {
      if (error?.name === 'AbortError') return 'dibatalkan'
    }
  }
  saveImage(blob, fileName)
  window.open(`https://wa.me/?text=${encodeURIComponent(caption)}`, '_blank', 'noopener')
  return 'disimpan'
}
