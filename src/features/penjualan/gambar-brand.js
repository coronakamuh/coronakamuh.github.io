import { formatAngka, formatRupiah } from '@/lib/format'

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const NAVY = '#1e3a8a'
const INK = '#1b2a33'
const MUTED = '#51636d'
const LINE = '#d9e3e7'
const BAND = '#eef5f8'

function fit(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text
  let cut = text.length
  while (cut > 1 && ctx.measureText(`${text.slice(0, cut)}…`).width > maxWidth) cut -= 1
  return `${text.slice(0, cut)}…`
}

/**
 * Gambar PNG penjualan satu brand dalam satu bulan: judul, ringkasan, tabel per tanggal (terbaru di atas), total.
 * brand: { name, items, days: [{ date, total, items }], units, revenue } (bentuk dari per-brand.jsx).
 * Digambar dengan canvas supaya tidak butuh pustaka tambahan dan hasilnya sama di semua perangkat.
 */
export function renderBrandImage(brand, monthLabel) {
  const W = 720
  const PAD = 24
  const HEAD = 84
  const SUM = 56
  const COLH = 32
  const DAYH = 34
  const ROWH = 32
  const FOOT = 64
  const rows = brand.days.reduce((n, day) => n + day.items.length, 0)
  const H = HEAD + SUM + COLH + brand.days.length * DAYH + rows * ROWH + FOOT + 28
  const scale = Math.max(1, Math.min(2, 15000 / H))

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(W * scale)
  canvas.height = Math.round(H * scale)
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  ctx.textBaseline = 'middle'

  const right = W - PAD
  const xTotal = right
  const xHarga = right - 130
  const xQty = right - 270
  const text = (value, x, y, { align = 'left', size = 14, weight = 400, color = INK } = {}) => {
    ctx.font = `${weight} ${size}px ${FONT}`
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.fillText(value, x, y)
  }

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, H)

  // Judul
  ctx.fillStyle = NAVY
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
    text(label, x, y + 18, { size: 11, weight: 700, color: MUTED })
    text(value, x, y + 40, { size: 18, weight: 700 })
  })
  y += SUM

  // Kepala kolom
  ctx.fillStyle = BAND
  ctx.fillRect(0, y, W, COLH)
  text('BARANG', PAD, y + COLH / 2, { size: 11, weight: 700, color: MUTED })
  text('QTY', xQty, y + COLH / 2, { size: 11, weight: 700, color: MUTED, align: 'right' })
  text('HARGA', xHarga, y + COLH / 2, { size: 11, weight: 700, color: MUTED, align: 'right' })
  text('TOTAL', xTotal, y + COLH / 2, { size: 11, weight: 700, color: MUTED, align: 'right' })
  y += COLH

  for (const day of brand.days) {
    ctx.fillStyle = BAND
    ctx.fillRect(0, y, W, DAYH)
    ctx.fillStyle = NAVY
    ctx.fillRect(0, y, 4, DAYH)
    text(`${day.date.slice(8, 10)}/${day.date.slice(5, 7)}/${day.date.slice(0, 4)}`, PAD, y + DAYH / 2, { size: 14, weight: 700 })
    text(formatRupiah(day.total), xTotal, y + DAYH / 2, { size: 14, weight: 700, align: 'right' })
    y += DAYH
    for (const item of day.items) {
      ctx.strokeStyle = LINE
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(PAD, y + 0.5)
      ctx.lineTo(right, y + 0.5)
      ctx.stroke()
      ctx.font = `400 14px ${FONT}`
      text(fit(ctx, item.item, xQty - 40 - PAD), PAD, y + ROWH / 2)
      text(formatAngka(item.qty), xQty, y + ROWH / 2, { align: 'right' })
      text(formatRupiah(item.price), xHarga, y + ROWH / 2, { align: 'right' })
      text(formatRupiah(item.total), xTotal, y + ROWH / 2, { align: 'right', weight: 600 })
      y += ROWH
    }
  }

  // Total
  ctx.fillStyle = NAVY
  ctx.fillRect(PAD, y + 4, W - PAD * 2, 2)
  ctx.fillStyle = BAND
  ctx.fillRect(0, y + 6, W, FOOT - 6)
  text(`TOTAL ${brand.name}`.toUpperCase(), PAD, y + 6 + (FOOT - 6) / 2, { size: 14, weight: 700 })
  text(formatAngka(brand.units), xQty, y + 6 + (FOOT - 6) / 2, { size: 14, weight: 700, align: 'right' })
  text(formatRupiah(brand.revenue), xTotal, y + 6 + (FOOT - 6) / 2, { size: 16, weight: 700, align: 'right' })
  y += FOOT
  text('Dhouse Digital', W / 2, y + 14, { size: 11, color: MUTED, align: 'center' })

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
