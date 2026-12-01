import { useState } from 'react'
import { LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/dialog'
import { useAuth } from '@/lib/auth-context'

/** Jendela konfirmasi sebelum keluar, supaya tombol Keluar yang tersentuh tidak langsung memutus sesi. */
function KonfirmasiKeluar({ open, onOpenChange, onConfirm }) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Keluar dari aplikasi?" description="Kamu harus masuk lagi untuk memakai aplikasi di perangkat ini.">
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Batal
        </Button>
        <Button type="button" onClick={onConfirm}>
          <LogOut />
          Keluar
        </Button>
      </div>
    </Modal>
  )
}

/** `mintaKeluar` dipasang di tombol Keluar; `dialog` ditaruh di komponen yang sama. */
export function useKonfirmasiKeluar() {
  const { signOut } = useAuth()
  const [open, setOpen] = useState(false)
  return {
    mintaKeluar: () => setOpen(true),
    dialog: <KonfirmasiKeluar open={open} onOpenChange={setOpen} onConfirm={signOut} />,
  }
}
