import { useEffect, useState } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'

const overlayClass = 'fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px]'

/**
 * Jendela di tengah layar (untuk formulir singkat).
 * dirty: bila true (ada isian yang belum disimpan), tombol Tutup (X), Escape, dan sentuhan di luar jendela
 * bertanya dulu "Buang perubahan?".
 */
export function Modal({ open, onOpenChange, title, description, children, wide = false, extraWide = false, dirty = false }) {
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    if (!open || !dirty) setAsking(false)
  }, [open, dirty])
  const requestChange = (next) => {
    if (!next && dirty) return setAsking(true)
    onOpenChange(next)
  }
  return (
    <DialogPrimitive.Root open={open} onOpenChange={requestChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={overlayClass} />
        <DialogPrimitive.Content onEscapeKeyDown={(event) => {
          // Escape pertama hanya menutup daftar saran yang sedang terbuka, bukan jendelanya.
          if (document.activeElement?.getAttribute('aria-expanded') === 'true') event.preventDefault()
        }} className={`fixed top-1/2 left-1/2 z-50 max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] ${extraWide ? 'max-w-4xl' : wide ? 'max-w-2xl' : 'max-w-md'} -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-garis bg-lembar p-5 shadow-pop`}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogPrimitive.Title className="text-lg font-semibold">{title}</DialogPrimitive.Title>
              <DialogPrimitive.Description className="mt-1 text-sm text-tinta-redup">
                {description}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Tutup">
                <X />
              </Button>
            </DialogPrimitive.Close>
          </div>
          {asking ? (
            <div role="alertdialog" aria-label="Buang perubahan?" className="sticky top-0 z-10 mt-4 rounded-lg border border-peringatan/30 bg-lembar p-3 text-sm shadow-pop">
              <p className="font-semibold">Buang perubahan?</p>
              <p className="mt-1 text-tinta-redup">Isian yang belum disimpan akan hilang.</p>
              <div className="mt-3 flex gap-2">
                <Button type="button" variant="outline" autoFocus onClick={() => setAsking(false)}>Lanjut isi</Button>
                <Button type="button" onClick={() => { setAsking(false); onOpenChange(false) }}>Buang</Button>
              </div>
            </div>
          ) : null}
          <div className="mt-5">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
