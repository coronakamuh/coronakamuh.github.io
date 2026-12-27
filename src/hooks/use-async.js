import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

/**
 * Menjalankan fungsi async saat komponen tampil atau saat `deps` berubah.
 * Data lama tetap tampil selama memuat ulang (berguna untuk pindah halaman tabel).
 * Bila memuat ulang (deps sama) gagal, data lama dipertahankan dan `error` tetap null, sehingga
 * formulir tidak diganti pesan galat; pengguna diberi tahu lewat toast dengan tombol "Coba lagi".
 */
export function useAsync(fn, deps) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const [tick, setTick] = useState(0)
  const loadedKey = useRef(null)
  const reload = useCallback(() => setTick((n) => n + 1), [])

  useEffect(() => {
    let cancelled = false
    const key = JSON.stringify(deps)
    setState((current) => ({ ...current, loading: true, error: null }))
    fn()
      .then((data) => {
        if (cancelled) return
        loadedKey.current = key
        toast.dismiss('data-usang')
        setState({ data, error: null, loading: false })
      })
      .catch((error) => {
        if (cancelled) return
        if (loadedKey.current === key) {
          toast.error('Data belum diperbarui', {
            id: 'data-usang',
            description: 'Yang tampil adalah data sebelumnya.',
            duration: Infinity,
            action: { label: 'Coba lagi', onClick: reload },
          })
          setState((current) => ({ ...current, loading: false }))
        } else {
          loadedKey.current = null
          setState({ data: null, error, loading: false })
        }
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  return { ...state, reload }
}
