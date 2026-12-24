import { friendlyError } from '@/services/errors'
import { supabase } from '@/services/supabase'

/** Menyimpan target satu brand. target null = belum diatur. updated_at dikirim karena tidak ada trigger yang mengisinya. */
export async function simpanTarget({ brand, target }) {
  const { error } = await supabase
    .from('target_penjualan_brand')
    .upsert({ brand, target, updated_at: new Date().toISOString() }, { onConflict: 'brand' })
  if (error) throw friendlyError(error)
  return true
}

/** Menambah brand baru (aktif). Nama brand tidak bisa diubah setelahnya karena dicatat sebagai teks di penjualan dan target. */
export async function tambahBrand(nama) {
  const { error } = await supabase.from('brand').insert({ nama, aktif: true })
  if (error) throw friendlyError(error)
  return true
}

/** Mengaktifkan atau menonaktifkan brand. Data lama (barang, penjualan) tidak berubah. */
export async function ubahStatusBrand({ id, aktif }) {
  const { error } = await supabase.from('brand').update({ aktif }).eq('id', id)
  if (error) throw friendlyError(error)
  return true
}

/** Jumlah data yang ikut hilang bila brand dihapus (hanya baca). Ditampilkan di dialog konfirmasi. */
export async function ringkasanBrand({ id, name }) {
  const hitung = async (query) => {
    const { count, error } = await query
    if (error) throw friendlyError(error)
    return count ?? 0
  }
  const [barang, penjualan, mutasi] = await Promise.all([
    hitung(supabase.from('barang').select('id', { count: 'exact', head: true }).eq('brand_id', id)),
    hitung(supabase.from('penjualan').select('id', { count: 'exact', head: true }).eq('brand', name)),
    hitung(supabase.from('transaksi').select('id, barang!inner(brand_id)', { count: 'exact', head: true }).eq('barang.brand_id', id)),
  ])
  return { barang, penjualan, mutasi }
}

/** Hapus permanen brand beserta barang, penjualan, mutasi, dan targetnya (satu proses atomik di database). Nama harus sama persis. */
export async function hapusBrand({ id, nama }) {
  const { data, error } = await supabase.rpc('hapus_brand_aman', { p_brand_id: id, p_nama_konfirmasi: nama })
  if (error) throw friendlyError(error)
  return data
}
