-- 004_tabel_cabang.sql
-- Menambah tabel CABANG sebagai master data cabang (sesuai revisi ERD / catatan dosen).
-- Kolom teks `cabang` yang lama TIDAK dihapus: aplikasi tetap menulisnya sebagai
-- salinan nama cabang (dual-write), sedangkan cabang_id menjadi acuan relasional.
-- Aman dijalankan ulang (idempotent).

CREATE TABLE IF NOT EXISTS cabang (
  id BIGSERIAL PRIMARY KEY,
  nama TEXT NOT NULL UNIQUE,
  alamat TEXT,
  aktif BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE cabang ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "allow_all_cabang" ON cabang;
CREATE POLICY "allow_all_cabang" ON cabang FOR ALL USING (true) WITH CHECK (true);
GRANT ALL ON cabang TO anon, authenticated, service_role;
GRANT USAGE, SELECT ON SEQUENCE cabang_id_seq TO anon, authenticated, service_role;

-- Seed dari app_config.cabang_list
INSERT INTO cabang (nama)
SELECT DISTINCT trim(x)
FROM app_config, jsonb_array_elements_text(value) AS x
WHERE key = 'cabang_list' AND trim(x) <> ''
ON CONFLICT (nama) DO NOTHING;

-- Seed dari nilai teks cabang yang sudah dipakai data lama
INSERT INTO cabang (nama)
SELECT DISTINCT trim(cabang) FROM users
WHERE cabang IS NOT NULL AND trim(cabang) <> '' AND cabang <> 'Semua Cabang'
ON CONFLICT (nama) DO NOTHING;
INSERT INTO cabang (nama)
SELECT DISTINCT trim(cabang) FROM transaksi
WHERE cabang IS NOT NULL AND trim(cabang) <> ''
ON CONFLICT (nama) DO NOTHING;
INSERT INTO cabang (nama)
SELECT DISTINCT trim(cabang) FROM pesanan_aktif
WHERE cabang IS NOT NULL AND trim(cabang) <> ''
ON CONFLICT (nama) DO NOTHING;
INSERT INTO cabang (nama)
SELECT DISTINCT trim(x) FROM menus, unnest(cabang) AS x
WHERE trim(x) <> ''
ON CONFLICT (nama) DO NOTHING;

-- Kolom foreign key cabang_id
ALTER TABLE users ADD COLUMN IF NOT EXISTS cabang_id BIGINT REFERENCES cabang(id);
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS cabang_id BIGINT REFERENCES cabang(id);
ALTER TABLE pesanan_aktif ADD COLUMN IF NOT EXISTS cabang_id BIGINT REFERENCES cabang(id);

-- Tabel penghubung menu <-> cabang (satu menu bisa dijual di banyak cabang)
CREATE TABLE IF NOT EXISTS menu_cabang (
  menu_id BIGINT NOT NULL REFERENCES menus(id) ON DELETE CASCADE,
  cabang_id BIGINT NOT NULL REFERENCES cabang(id) ON DELETE CASCADE,
  PRIMARY KEY (menu_id, cabang_id)
);
ALTER TABLE menu_cabang ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "allow_all_menu_cabang" ON menu_cabang;
CREATE POLICY "allow_all_menu_cabang" ON menu_cabang FOR ALL USING (true) WITH CHECK (true);
GRANT ALL ON menu_cabang TO anon, authenticated, service_role;

-- Backfill cabang_id dari teks cabang lama
UPDATE users u SET cabang_id = c.id FROM cabang c
WHERE u.cabang_id IS NULL AND trim(u.cabang) = c.nama;
UPDATE transaksi t SET cabang_id = c.id FROM cabang c
WHERE t.cabang_id IS NULL AND trim(t.cabang) = c.nama;
UPDATE pesanan_aktif p SET cabang_id = c.id FROM cabang c
WHERE p.cabang_id IS NULL AND trim(p.cabang) = c.nama;
INSERT INTO menu_cabang (menu_id, cabang_id)
SELECT m.id, c.id FROM menus m, unnest(m.cabang) AS x
JOIN cabang c ON c.nama = trim(x)
ON CONFLICT DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_users_cabang_id ON users(cabang_id);
CREATE INDEX IF NOT EXISTS idx_transaksi_cabang_id ON transaksi(cabang_id);
CREATE INDEX IF NOT EXISTS idx_pesanan_aktif_cabang_id ON pesanan_aktif(cabang_id);
