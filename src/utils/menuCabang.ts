/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Menu } from '../types';

/** Normalisasi nama cabang: trim + rapikan spasi ganda, bandingkan tanpa case. */
export function normalisasiNamaCabang(nama: string): string {
  return String(nama ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Daftar cabang sebuah menu, dinormalisasi.
 * Kolom `menus.cabang` di Supabase adalah text[], tapi data lama bisa berupa
 * string tunggal, null, atau undefined — semuanya ditangani di sini.
 *
 * Aturan B (eksplisit): menu hanya berlaku di cabang yang tertulis di daftar
 * ini. Array kosong berarti menu BELUM DITETAPKAN ke cabang mana pun — bukan
 * "semua cabang" — jadi menu itu tidak tampil di Kasir cabang mana pun
 * sampai owner menetapkan cabangnya di Edit Menu.
 */
export function menuCabangList(menu: Menu): string[] {
  const raw: unknown = (menu as { cabang?: unknown }).cabang;
  if (Array.isArray(raw)) {
    return raw
      .map((c) => normalisasiNamaCabang(String(c ?? '')))
      .filter((c) => c.length > 0);
  }
  if (typeof raw === 'string' && raw.trim() !== '') {
    return [normalisasiNamaCabang(raw)];
  }
  return [];
}

/** Apakah menu ini belum ditetapkan ke cabang mana pun? */
export function menuBelumDitetapkan(menu: Menu): boolean {
  return menuCabangList(menu).length === 0;
}

/**
 * Apakah menu tampil di cabang tertentu?
 * - Menu tanpa cabang (array kosong = belum ditetapkan) → TIDAK tampil.
 * - Selain itu harus ada entri cabang yang sama persis (tanpa case/spasi).
 * - Cabang aktif kosong (tidak diketahui) → tidak tampil, supaya menu tidak
 *   bocor ke cabang yang salah.
 */
export function menuTampilDiCabang(menu: Menu, cabang: string): boolean {
  const daftar = menuCabangList(menu);
  if (daftar.length === 0) return false;
  const target = normalisasiNamaCabang(cabang).toLowerCase();
  if (!target) return false;
  return daftar.some((c) => c.toLowerCase() === target);
}
