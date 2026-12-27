import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'

const overlayClass = 'fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px]'

/**
 * Jendela di tengah layar (untuk formulir singkat).
 * dirty: bila true (ada isian yang belum disimpan), sentuhan di luar jendela atau tombol Escape tidak menutupnya;
 * hanya tombol Tutup (X) atau tombol di dalam formulir yang menutupnya.
 */
export function Modal({ open, onOpenChange, title, description, children, wide = false, extraWide = false, dirty = false }) {
  const cegahTutup = dirty ? (event) => event.preventDefault() : undefined
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={overlayClass} />
        <DialogPrimitive.Content onInteractOutside={cegahTutup} onEscapeKeyDown={(event) => {
          // Escape pertama hanya menutup daftar saran yang sedang terbuka, bukan jendelanya.
          if (dirty || document.activeElement?.getAttribute('aria-expanded') === 'true') event.preventDefault()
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
          <div className="mt-5">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
