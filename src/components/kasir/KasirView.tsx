/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  PlusCircle,
  Tag,
  CheckCircle,
  Store,
  RefreshCw,
} from 'lucide-react';
import { menuService, kategoriService } from '../../lib/supabaseService';
import { menuTampilDiCabang } from '../../utils/menuCabang';
import { MenuImage } from '../common/MenuImage';
import type { Menu, Kategori, Transaksi, DetailTransaksi } from '../../types';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { useCabang } from '../../context/CabangContext';
import { formatRupiah } from '../../utils/formatters';
import { CartBottomSheet } from './CartBottomSheet';
import { ReceiptModal } from './ReceiptModal';

export const KasirView: React.FC = () => {
  const { addItem, items: cartItems } = useCart();
  const { showToast } = useToast();
  const { user } = useAuth();
  const { activeCashierCabang } = useCabang();

  // Cabang tempat kasir ini bertugas (owner tidak masuk POS — diblokir di App).
  const cabangAktif =
    user?.cabang && user.cabang !== 'Semua Cabang' ? user.cabang : activeCashierCabang;

  const [menus, setMenus] = useState<Menu[]>([]);
  const [categories, setCategories] = useState<Kategori[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState<string>('');
  // Loading lokal: tanpa ini, menus=[] di awal langsung menampilkan
  // empty state "Tidak ada menu yang cocok" sebelum data selesai dimuat.
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  // Menu lama tetap tampil saat ganti cabang — skeleton hanya saat muat pertama.
  const hasLoadedRef = useRef(false);

  // Custom price dialog (menu harga ketik-sendiri, mis. Bebek Rp13.000–20.000)
  const [customPriceMenu, setCustomPriceMenu] = useState<Menu | null>(null);
  const [customPriceInput, setCustomPriceInput] = useState('');

  // Completed transaction for receipt modal
  const [lastTx, setLastTx] = useState<Transaksi | null>(null);
  const [lastTxItems, setLastTxItems] = useState<DetailTransaksi[]>([]);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);

  // Recent tapped item id for micro-animation
  const [recentlyTappedId, setRecentlyTappedId] = useState<number | null>(null);

  // Load menu & categories from Supabase
  const loadData = async () => {
    const firstLoad = !hasLoadedRef.current;
    if (firstLoad) setIsLoading(true);
    setLoadError(false);
    try {
      const [allCategories, allMenus] = await Promise.all([
        kategoriService.getAll(),
        menuService.getByCabang(cabangAktif),
      ]);
      setCategories(allCategories);

      // Filter cabang dengan aturan bersama (utils/menuCabang.ts):
      // menu hanya tampil di cabang yang ditetapkan owner; menu tanpa
      // cabang (belum ditetapkan) tidak tampil. getByCabang sudah
      // memfilter hal yang sama di service, ini pertahanan kedua kalau
      // datanya berubah bentuk.
      const filteredMenus = allMenus.filter((m) => {
        if (m.deleted_at) return false;
        return menuTampilDiCabang(m, cabangAktif);
      });
      setMenus(filteredMenus);
    } catch (err) {
      console.error('Failed to load menu data:', err);
      setLoadError(true);
    } finally {
      hasLoadedRef.current = true;
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cabangAktif]);

  const handleMenuTap = (menu: Menu) => {
    if (!menu.aktif) return;

    // Menu harga custom → minta kasir ketik harga dulu
    if (menu.harga_custom) {
      setCustomPriceInput('');
      setCustomPriceMenu(menu);
      return;
    }

    addItem(menu);

    if (menu.id) {
      setRecentlyTappedId(menu.id);
      setTimeout(() => setRecentlyTappedId(null), 300);
    }
  };

  const handleConfirmCustomPrice = () => {
    if (!customPriceMenu) return;
    const price = parseInt(customPriceInput, 10);
    if (!price || price <= 0) {
      showToast('Harga harus angka lebih dari 0.', 'error');
      return;
    }
    const menu = customPriceMenu;
    addItem(menu, price);
    setCustomPriceMenu(null);
    showToast(`${menu.nama} Rp${price.toLocaleString('id-ID')} ditambahkan.`, 'success');

    if (menu.id) {
      setRecentlyTappedId(menu.id);
      setTimeout(() => setRecentlyTappedId(null), 300);
    }
  };

  const handleTransactionSuccess = (tx: Transaksi, detailItems: DetailTransaksi[]) => {
    setLastTx(tx);
    setLastTxItems(detailItems);
    setIsReceiptOpen(true);
  };

  // Filter menus
  const filteredMenus = menus.filter((menu) => {
    const namaMenu = String(menu.nama ?? '');
    const kategoriMenu = String(menu.kategori ?? '');
    const matchesCategory =
      selectedCategory === 'Semua' || kategoriMenu.toLowerCase() === selectedCategory.toLowerCase();
    const matchesSearch =
      namaMenu.toLowerCase().includes(searchQuery.toLowerCase()) ||
      kategoriMenu.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="pb-28 max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 pt-3 sm:pt-4">
      {/* Search Bar */}
      <div className="flex items-center gap-2 mb-3">
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--redup)]">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari menu"
            className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl bg-[var(--kartu)] border border-[var(--garis)]/90 text-sm text-[var(--teks)] placeholder:text-[var(--redup)] focus:outline-none focus:ring-2 focus:ring-[var(--utama-teks)]/30 focus:border-[var(--utama-teks)] shadow-2xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs text-[var(--redup)] hover:text-[var(--redup)]"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Cabang aktif kasir — pengingat di cabang mana POS ini berjualan */}
      <div className="flex items-center gap-1.5 mb-2 text-[11px] font-semibold text-[var(--redup)]">
        <Store className="w-3.5 h-3.5" />
        <span>
          Menjual di:{' '}
          <b className="text-[var(--teks)]" data-testid="cabang-aktif">
            {cabangAktif}
          </b>
        </span>
      </div>

      {/* Categories Horizontal Scroll */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-3 mb-2">
        {['Semua', 'Makanan', 'Minuman', 'Lainnya'].map((catName) => {
          const isSelected = selectedCategory.toLowerCase() === catName.toLowerCase();
          return (
            <button
              key={catName}
              onClick={() => setSelectedCategory(catName)}
              className={`px-4 py-2.5 min-h-[40px] rounded-2xl text-xs font-semibold transition whitespace-nowrap active:scale-95 ${
                isSelected
                  ? 'bg-[var(--utama)] text-white shadow-sm'
                  : 'bg-[var(--kartu)] border border-[var(--garis)] text-[var(--redup)] hover:bg-[var(--latar)]'
              }`}
            >
              {catName}
            </button>
          );
        })}
      </div>

      {/* Menu Grid - 2 columns on mobile, 3-4 on larger screens (FR-K01, PRD 10.2) */}
      {/* Skeleton saat loading: jangan tampilkan empty state sebelum data selesai dimuat. */}
      {isLoading ? (
        <div
          className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4"
          aria-label="Memuat menu"
        >
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="bg-[var(--kartu)] rounded-2xl sm:rounded-2xl p-2.5 sm:p-3 border border-[var(--garis)]/90"
            >
              <div className="w-full aspect-square rounded-xl sm:rounded-2xl bg-[var(--latar)] mb-2" />
              <div className="h-3.5 w-3/4 rounded bg-[var(--latar)]" />
              <div className="h-3.5 w-1/2 rounded bg-[var(--latar)] mt-2" />
            </div>
          ))}
        </div>
      ) : loadError ? (
        <div className="text-center py-12 bg-[var(--kartu)] rounded-2xl border border-dashed border-[var(--garis)] p-6">
          <p className="text-sm font-semibold text-[var(--teks)]">Gagal memuat menu</p>
          <p className="text-xs text-[var(--redup)] mt-1">
            Periksa koneksi, lalu coba lagi.
          </p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--utama)] text-white text-xs font-semibold active:scale-95 transition min-h-[44px]"
          >
            <RefreshCw className="w-4 h-4" />
            Coba Lagi
          </button>
        </div>
      ) : filteredMenus.length === 0 ? (
        <div className="text-center py-12 bg-[var(--kartu)] rounded-2xl border border-dashed border-[var(--garis)] p-6">
          <p className="text-sm font-semibold text-[var(--teks)]">Tidak ada menu yang cocok</p>
          <p className="text-xs text-[var(--redup)] mt-1">
            {selectedCategory === 'Semua' && !searchQuery
              ? 'Belum ada menu di cabang ini.'
              : 'Coba kata kunci lain.'}
          </p>
        </div>
      ) : (
        <>
          <p className="text-[11px] font-semibold text-[var(--redup)] mb-2">
            {filteredMenus.length} menu
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
          {filteredMenus.map((menu) => {
            const isTapped = recentlyTappedId === menu.id;
            // Count in cart
            const inCart = cartItems.find((it) => it.menu_id === menu.id);
            const qtyInCart = inCart ? inCart.jumlah : 0;

            return (
              <div
                key={menu.id}
                onClick={() => handleMenuTap(menu)}
                className={`relative group bg-[var(--kartu)] rounded-2xl sm:rounded-2xl p-2.5 sm:p-3 border transition duration-150 cursor-pointer flex flex-col justify-between ${
                  !menu.aktif
                    ? 'opacity-50 grayscale border-[var(--garis)] pointer-events-none'
                    : isTapped
                    ? 'scale-95 border-[var(--utama-teks)] shadow-md ring-2 ring-[var(--utama-teks)]/30'
                    : 'border-[var(--garis)]/90 hover:border-[var(--garis-kuat)] hover:shadow-md'
                }`}
              >
                {/* Image 1:1 ratio — placeholder rapi kalau belum ada foto */}
                <div className="relative w-full aspect-square rounded-xl sm:rounded-2xl overflow-hidden mb-2">
                  <MenuImage
                    src={menu.gambar_url}
                    nama={menu.nama}
                    className="absolute inset-0 rounded-xl sm:rounded-2xl"
                  />

                  {/* Category Pill Tag */}
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--kartu)]/90 backdrop-blur-xs text-[var(--teks)] shadow-2xs">
                    {menu.kategori}
                  </span>

                  {/* Quantity In Cart Badge */}
                  {qtyInCart > 0 && (
                    <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--utama)] text-white text-xs font-semibold shadow-md border-2 border-white animate-in">
                      {qtyInCart}
                    </span>
                  )}

                  {!menu.aktif && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                      <span className="text-white text-xs font-semibold bg-[var(--bahaya)] px-2.5 py-1 rounded-md">
                        Habis
                      </span>
                    </div>
                  )}
                </div>

                {/* Details */}
                <div>
                  <h3 className="font-semibold text-xs sm:text-sm text-[var(--teks)] line-clamp-2 leading-tight">
                    {menu.nama}
                  </h3>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-semibold tabular-nums text-[var(--utama-teks)]">
                      {menu.harga_custom
                        ? menu.harga_range
                          ? `Rp${menu.harga_range}`
                          : 'Ketik harga'
                        : formatRupiah(menu.harga)}
                    </span>

                    <button
                      type="button"
                      aria-label={`Tambah ${menu.nama} ke keranjang`}
                      className="w-9 h-9 sm:w-8 sm:h-8 shrink-0 rounded-xl bg-[var(--utama-muda)] text-[var(--utama-teks)] group-hover:bg-[var(--utama)] group-hover:text-white flex items-center justify-center transition active:scale-90"
                    >
                      <PlusCircle className="w-5 h-5 sm:w-4.5 sm:h-4.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        </>
      )}

      {/* Dialog Harga Custom (Bebek: kasir ketik sendiri) */}
      {customPriceMenu && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-sm rounded-2xl bg-[var(--kartu)] shadow-2xl p-5 border border-[var(--garis)] animate-in">
            <h3 className="text-base font-semibold text-[var(--teks)]">{customPriceMenu.nama}</h3>
            <p className="text-xs text-[var(--redup)] mt-0.5 mb-4 leading-relaxed">
              Masukkan harga{customPriceMenu.harga_range ? ` (Rp${customPriceMenu.harga_range})` : ''}.
            </p>

            <div className="relative mb-4">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-[var(--redup)] pointer-events-none">
                Rp
              </span>
              <input
                autoFocus
                type="text"
                inputMode="numeric"
                value={customPriceInput}
                onChange={(e) => setCustomPriceInput(e.target.value.replace(/\D/g, ''))}
                placeholder="16000"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleConfirmCustomPrice();
                }}
                className="w-full pl-9 pr-3 py-2.5 text-lg font-semibold text-[var(--teks)] bg-[var(--latar)] border border-[var(--garis-kuat)] rounded-xl outline-none focus:border-[var(--utama-teks)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCustomPriceMenu(null)}
                className="py-2.5 rounded-xl border border-[var(--garis)] bg-[var(--latar)] hover:bg-[var(--garis)] text-xs font-semibold text-[var(--teks)] transition active:scale-95"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmCustomPrice}
                className="py-2.5 rounded-xl bg-[var(--utama)] hover:bg-[var(--utama-tua)] text-xs font-semibold text-white shadow-sm transition active:scale-95"
              >
                Tambah ke Keranjang
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cart Bottom Sheet (Peek 80px & Full Expand) */}
      <CartBottomSheet onTransactionSuccess={handleTransactionSuccess} />

      {/* Digital Receipt Modal */}
      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        transaksi={lastTx}
        items={lastTxItems}
        onNewTransaction={() => setIsReceiptOpen(false)}
      />
    </div>
  );
};