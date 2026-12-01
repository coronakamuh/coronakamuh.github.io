import { toast } from 'sonner'

// Pesan peringatan dan gagal tampil 8 detik (bawaan aplikasi 3 detik) supaya sempat terbaca.
// Pesan lain tidak berubah. Pemanggil tetap bisa mengatur durasi sendiri lewat opsi `duration`.
const DURASI_PENTING = 8000

for (const jenis of ['warning', 'error']) {
  const asli = toast[jenis].bind(toast)
  toast[jenis] = (pesan, opsi) => asli(pesan, { duration: DURASI_PENTING, ...opsi })
}
