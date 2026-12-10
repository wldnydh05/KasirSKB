/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';

interface MenuImageProps {
  /** URL gambar; kosong = belum ada foto. */
  src?: string;
  /** Nama menu — dipakai sebagai alt dan huruf awal placeholder. */
  nama: string;
  /** Class wrapper (ukuran, radius, border). Selalu overflow-hidden. */
  className?: string;
}

/**
 * Gambar menu dengan placeholder yang rapi.
 * - Kalau tidak ada foto, tampilkan ikon + huruf awal nama menu, bukan
 *   teks "Gambar tidak ada" yang terlihat seperti error.
 * - Kalau URL gambar rusak / gagal dimuat, otomatis jatuh ke placeholder
 *   yang sama (sebelumnya gambar rusak tampil sebagai kotak kosong).
 */
export const MenuImage: React.FC<MenuImageProps> = ({ src, nama, className = '' }) => {
  const [gagal, setGagal] = useState(false);
  const inisial = (nama.trim().charAt(0) || '?').toUpperCase();
  const tampilkanGambar = !!src && src.trim() !== '' && !gagal;

  return (
    <div
      className={`relative overflow-hidden bg-[var(--utama-muda)] ${className}`}
      role="img"
      aria-label={tampilkanGambar ? nama : `${nama} (belum ada foto)`}
    >
      {tampilkanGambar ? (
        <img
          src={src}
          alt={nama}
          className="w-full h-full object-cover"
          loading="lazy"
          onError={() => setGagal(true)}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-0.5 text-[var(--utama-teks)]">
          <span className="text-lg sm:text-xl font-semibold leading-none opacity-80">{inisial}</span>
          <UtensilsCrossed className="w-4 h-4 opacity-50" aria-hidden="true" />
        </div>
      )}
    </div>
  );
};
