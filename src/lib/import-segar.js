const KEY = 'dhouse.chunk-reload'
const CHUNK_ERROR = /dynamically imported module|importing a module script failed|loading chunk|failed to fetch/i

/**
 * Muat modul yang dipisah (mis. ekspor). Bila berkasnya sudah diganti karena aplikasi diperbarui saat halaman
 * masih terbuka, halaman dimuat ulang satu kali otomatis agar memakai versi terbaru; bila tetap gagal, tampilkan pesan jelas.
 */
export async function importSegar(load) {
  try {
    return await load()
  } catch (error) {
    if (!CHUNK_ERROR.test(String(error?.message))) throw error
    let sudah = false
    try {
      sudah = Date.now() - Number(sessionStorage.getItem(KEY) || 0) < 60_000
      if (!sudah) sessionStorage.setItem(KEY, String(Date.now()))
    } catch {
      sudah = true
    }
    if (!sudah) {
      window.location.reload()
      return new Promise(() => {}) // halaman sedang dimuat ulang
    }
    throw new Error('Aplikasi baru saja diperbarui. Muat ulang halaman (Ctrl+Shift+R), lalu coba lagi.')
  }
}
