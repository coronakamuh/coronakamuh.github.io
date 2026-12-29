import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CircleAlert } from 'lucide-react'

// Pesan validasi -> akhiran id kolomnya (lihat lib/validation.js). Pesan lain tetap tampil di tempat semula.
const fields = [
  [/^nama barang|barang dengan nama/i, 'nama'],
  [/^pilih barang|^barang ini belum/i, 'barang'],
  [/^pilih brand/i, 'brand'],
  [/^stok awal/i, 'stok'],
  [/^jumlah|^stok sebenarnya|^stok sudah sesuai/i, 'qty'],
  [/^harga/i, 'harga'],
  [/^tanggal/i, 'tanggal'],
]

/**
 * Pesan galat atau peringatan di dalam formulir. tone: 'error' | 'warning'.
 * Pesan validasi dipindahkan ke bawah kolomnya, kolom ditandai aria-invalid, dan diberi fokus.
 */
export function FormMessage({ tone = 'error', children }) {
  const anchor = useRef(null)
  const [place, setPlace] = useState(null)

  useEffect(() => {
    if (tone !== 'error' || typeof children !== 'string') return
    const suffix = fields.find(([pattern]) => pattern.test(children))?.[1]
    const form = anchor.current?.closest('form')
    const input = suffix && form?.querySelector(`[id$="-${suffix}"]`)
    const box = input && form.querySelector(`label[for="${input.id}"]`)?.parentElement
    if (!box) return
    const messageId = `${input.id}-galat`
    setPlace({ box, id: messageId })
    input.setAttribute('aria-invalid', 'true')
    input.setAttribute('aria-describedby', messageId)
    input.classList.add('border-bahaya!')
    input.focus()
    return () => {
      setPlace(null)
      input.removeAttribute('aria-invalid')
      input.removeAttribute('aria-describedby')
      input.classList.remove('border-bahaya!')
    }
  }, [tone, children])

  if (!children) return null
  const color = tone === 'warning' ? 'border-peringatan/30 bg-peringatan/10 text-peringatan' : 'border-bahaya/30 bg-bahaya/5 text-bahaya'
  const message = (
    <p id={place?.id} role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${color}`}>
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
  return (
    <>
      <span ref={anchor} hidden />
      {place ? createPortal(message, place.box) : message}
    </>
  )
}
