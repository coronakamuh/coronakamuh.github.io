import { useEffect, useRef } from 'react'

const KEY = 'dhouse.stok-minus'
const EVENT = 'dhouse:stok-minus'

/** Membuka halaman Stok dengan filter "hanya stok minus" (dipakai kartu Barang Minus di Dashboard). */
export function bukaStokMinus() {
  try {
    sessionStorage.setItem(KEY, '1')
  } catch {
    // penyimpanan tidak tersedia: halaman Stok tetap terbuka tanpa filter
  }
  if (window.location.hash === '#/stok') window.dispatchEvent(new Event(EVENT))
  else window.location.hash = '#/stok'
}

/** Dipakai halaman Stok: menyalakan filter bila dibuka dari kartu Barang Minus. */
export function useStokMinusAwal(apply) {
  const applyRef = useRef(apply)
  applyRef.current = apply
  useEffect(() => {
    const take = () => {
      try {
        if (!sessionStorage.getItem(KEY)) return
        sessionStorage.removeItem(KEY)
        applyRef.current()
      } catch {
        // abaikan bila penyimpanan tidak tersedia
      }
    }
    take()
    window.addEventListener(EVENT, take)
    return () => window.removeEventListener(EVENT, take)
  }, [])
}
