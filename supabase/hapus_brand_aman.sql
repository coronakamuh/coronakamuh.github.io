-- Sudah diterapkan ke database produksi pada 2026-12-24 (migrasi hapus_brand_aman). Disimpan di sini sebagai catatan.
-- Hapus satu brand beserta SEMUA datanya, dalam satu proses atomik (gagal sebagian = tidak ada yang berubah).
-- Urutan: penjualan -> mutasi stok -> barang -> target -> brand (FK barang.brand_id berstatus RESTRICT).
-- Hak akses mengikuti pemanggil (SECURITY INVOKER, seperti hapus_barang_aman): hanya admin di app_admins yang lolos RLS.
-- Nama brand harus diketik ulang persis sebagai konfirmasi.
create or replace function public.hapus_brand_aman(p_brand_id bigint, p_nama_konfirmasi text)
returns jsonb
language plpgsql
set search_path to 'public'
as $function$
declare
  v_nama text;
  v_ids bigint[];
  v_penjualan_ids bigint[];
  v_barang integer;
  v_penjualan integer;
  v_mutasi integer;
  v_target integer;
begin
  if p_brand_id is null then
    raise exception 'Brand tidak valid.';
  end if;

  -- Kunci baris brand; non-admin tidak melihat barisnya (RLS) sehingga ditolak di sini.
  select nama into v_nama from brand where id = p_brand_id for update;
  if not found then
    raise exception 'Brand tidak ditemukan atau sudah dihapus.';
  end if;

  if p_nama_konfirmasi is distinct from v_nama then
    raise exception 'Nama brand untuk konfirmasi tidak cocok. Penghapusan dibatalkan.';
  end if;

  -- Kunci semua barang brand ini: penjualan atau mutasi baru untuk barang ini menunggu sampai proses selesai.
  perform 1 from barang where brand_id = p_brand_id for update;
  select coalesce(array_agg(id), '{}') into v_ids from barang where brand_id = p_brand_id;
  v_barang := cardinality(v_ids);

  select count(*) into v_mutasi from transaksi where barang_id = any(v_ids);

  -- 1. Penjualan milik barang brand ini (atau bertulis brand ini).
  with dihapus as (
    delete from penjualan
    where barang_id = any(v_ids) or brand = v_nama
    returning id
  )
  select coalesce(array_agg(id), '{}') into v_penjualan_ids from dihapus;
  v_penjualan := cardinality(v_penjualan_ids);

  -- 2. Transaksi stok yang tertaut ke penjualan itu (bila milik barang di luar brand ini).
  delete from transaksi where penjualan_id = any(v_penjualan_ids);

  -- 3. Barang (mutasi stok barang ikut terhapus lewat ON DELETE CASCADE).
  delete from barang where id = any(v_ids);

  -- 4. Target dan brand.
  delete from target_penjualan_brand where brand = v_nama;
  get diagnostics v_target = row_count;
  delete from brand where id = p_brand_id;

  return jsonb_build_object('brand', v_nama, 'barang', v_barang, 'penjualan', v_penjualan, 'mutasi', v_mutasi, 'target', v_target);
end;
$function$;

revoke all on function public.hapus_brand_aman(bigint, text) from public, anon;
grant execute on function public.hapus_brand_aman(bigint, text) to authenticated;
