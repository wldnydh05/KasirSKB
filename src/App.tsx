/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { GlobalLoadingProvider } from './context/GlobalLoadingContext';
import { GlobalLoadingBar } from './components/ui/GlobalLoadingBar';
import { grupTab, type NavTab } from './components/common/Navbar';
import { LoginPage } from './components/auth/LoginPage';
import { ProfileModal } from './components/auth/ProfileModal';

// Views
import { KasirView } from './components/kasir/KasirView';
import { PesananManagerView } from './components/pesanan/PesananManagerView';
import { DashboardOwnerView } from './components/dashboard/DashboardOwnerView';
import { MenuTerlarisView } from './components/dashboard/MenuTerlarisView';
import { PengaturanBiayaView } from './components/owner/PengaturanBiayaView';
import { EksporDataView } from './components/owner/EksporDataView';
import { KelolaMenuView } from './components/menu/KelolaMenuView';

import { BottomNav } from './components/common/BottomNav';
import { Sidebar } from './components/common/Sidebar';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

const labelTab: Record<NavTab, string> = {
  dashboard: 'Dashboard',
  terlaris: 'Menu Terlaris',
  biaya: 'Biaya',
  ekspor: 'Ekspor',
  kasir: 'Kasir',
  riwayat: 'Riwayat',
  menu: 'Produk',
};

/**
 * Aplikasi ini tidak memakai react-router — navigasi berbasis tab.
 * Supaya alamat seperti /kasir atau /dashboard tetap bermakna, petakan
 * path URL ke tab. Path di luar daftar ini dianggap tidak dikenal.
 */
const tabDariPath: Record<string, NavTab> = {
  dashboard: 'dashboard',
  terlaris: 'terlaris',
  biaya: 'biaya',
  ekspor: 'ekspor',
  kasir: 'kasir',
  riwayat: 'riwayat',
  menu: 'menu',
  produk: 'menu',
  laporan: 'dashboard',
  pesanan: 'riwayat',
};

const TAB_TERTUJU_KEY = 'skb_tab_tertuju';

function MainLayout() {
  const { user, isLoading } = useAuth();
  const { showToast } = useToast();

  const isOwner = user?.role === 'owner';
  const [currentTab, setCurrentTab] = useState<NavTab>(() =>
    user?.role === 'owner' ? 'dashboard' : 'kasir'
  );
  // Modal "Pengaturan Akun & Profil" — dibuka dari nav bawah (mobile) & header (desktop)
  const [profilOpen, setProfilOpen] = useState(false);
  // Pesan untuk path URL yang tidak dikenal (ditampilkan di atas login).
  const [routeNotice, setRouteNotice] = useState<string | null>(null);
  const routeHandledRef = useRef(false);

  // Tangani path URL saat aplikasi pertama dimuat (sekali, setelah status
  // login diketahui supaya tab tertuju bisa diterapkan ke peran yang benar).
  // - Path tab yang dikenal: ingat tabnya, normalkan URL ke '/', lalu buka
  //   tab itu setelah login.
  // - Path tidak dikenal: tampilkan pesan yang jelas, normalkan URL ke '/'.
  // Sebelum perbaikan ini, path apa pun (mis. /halaman-tidak-ada) diam-diam
  // menampilkan halaman login dengan URL yang tetap salah.
  useEffect(() => {
    if (isLoading || routeHandledRef.current) return;
    routeHandledRef.current = true;

    const segmen = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
    if (!segmen) return;
    const tab = tabDariPath[segmen];
    window.history.replaceState(null, '', '/');

    if (!tab) {
      const pesan = `Halaman "/${segmen}" tidak ditemukan.`;
      if (user) {
        showToast(pesan, 'error');
      } else {
        setRouteNotice(`${pesan} Masuk dulu.`);
      }
      return;
    }
    try {
      sessionStorage.setItem(TAB_TERTUJU_KEY, tab);
    } catch {
      // abaikan — tab tertuju hanya kemudahan, bukan keharusan
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, user]);

  // Set appropriate starting tab based on role
  useEffect(() => {
    if (user) {
      // Terapkan tab dari URL (/kasir, /dashboard, ...) kalau perannya boleh.
      let tabTertuju: NavTab | null = null;
      try {
        const raw = sessionStorage.getItem(TAB_TERTUJU_KEY);
        if (raw && raw in labelTab) tabTertuju = raw as NavTab;
        sessionStorage.removeItem(TAB_TERTUJU_KEY);
      } catch {
        // abaikan
      }
      const ownerOnlyTabs: NavTab[] = ['dashboard', 'terlaris', 'biaya', 'ekspor'];
      if (tabTertuju) {
        if (user.role === 'owner' && tabTertuju === 'kasir') {
          setCurrentTab('dashboard');
        } else if (user.role !== 'owner' && ownerOnlyTabs.includes(tabTertuju)) {
          setCurrentTab('kasir');
        } else {
          setCurrentTab(tabTertuju);
        }
        return;
      }
      if (user.role === 'owner') {
        setCurrentTab((prev) => (prev === 'kasir' ? 'dashboard' : prev));
      } else {
        // 'menu' (Produk) boleh untuk kasir — hanya untuk ubah status Tersedia/Habis
        setCurrentTab((prev) => (ownerOnlyTabs.includes(prev) ? 'kasir' : prev));
      }
    }
  }, [user?.role]);

  // Route guard (FR-A03, AC-17)
  const handleSelectTab = (tab: NavTab) => {
    // Owner is strictly prevented from accessing Kasir POS
    if (isOwner && tab === 'kasir') {
      showToast('Owner tidak bisa membuka Kasir.', 'error');
      setCurrentTab('dashboard');
      return;
    }

    // 'menu' (Produk) boleh diakses kasir: hanya untuk mengubah status Tersedia/Habis
    const ownerOnlyTabs: NavTab[] = ['dashboard', 'terlaris', 'biaya', 'ekspor'];
    if (!isOwner && ownerOnlyTabs.includes(tab)) {
      showToast('Menu ini hanya untuk Owner.', 'error');
      setCurrentTab('kasir');
      return;
    }
    setCurrentTab(tab);
  };

  if (isLoading) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-[var(--latar)]">
        <img
          src="/LogoSKB.png"
          alt="Ayam Bebek S.K.B"
          className="h-16 object-contain mb-4"
        />
        <div className="w-8 h-8 border-3 border-[var(--utama-teks)] border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-sm font-medium text-[var(--redup)]">Memuat data S.K.B...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-dvh bg-[var(--latar)]">
        {routeNotice && (
          <div className="mx-auto max-w-md px-4 pt-4" role="alert">
            <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--garis)] bg-[var(--kartu)] px-4 py-3 text-xs text-[var(--teks)] shadow-sm">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--bahaya-muda)] text-[var(--bahaya-teks)] text-[11px] font-semibold" aria-hidden="true">!</span>
              <p className="flex-1 leading-relaxed">{routeNotice}</p>
              <button
                type="button"
                onClick={() => setRouteNotice(null)}
                aria-label="Tutup pemberitahuan"
                className="shrink-0 rounded-lg px-2 py-1 text-base leading-none text-[var(--redup)] hover:bg-[var(--latar)] active:scale-95"
              >
                ×
              </button>
            </div>
          </div>
        )}
        <LoginPage />
      </div>
    );
  }

  // Sub-halaman dalam kelompok nav (Owner: Laporan & Atur) → pilih lewat .segmen
  const grupAktif = isOwner ? Object.values(grupTab).find((g) => g.includes(currentTab)) : undefined;

  return (
    <div className="app-shell min-h-dvh bg-[var(--latar)] flex flex-col pb-24 lg:pb-8">
      {/* Side bar kiri — hanya ≥761px (CSS .sisi); ≤760px memakai BottomNav */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={handleSelectTab}
        onOpenProfil={() => setProfilOpen(true)}
      />

      {grupAktif && (
        <div className="segmen-wrap w-full max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 pt-4">
          <div className="segmen">
            {grupAktif.map((id) => (
              <button
                key={id}
                type="button"
                className={currentTab === id ? 'aktif' : ''}
                onClick={() => handleSelectTab(id)}
              >
                {labelTab[id]}
              </button>
            ))}
          </div>
        </div>
      )}

      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 pt-4">
        {currentTab === 'kasir' && !isOwner && <KasirView />}
        {currentTab === 'riwayat' && (
          <PesananManagerView onNavigateToKasir={() => handleSelectTab(isOwner ? 'dashboard' : 'kasir')} />
        )}
        {currentTab === 'dashboard' && isOwner && <DashboardOwnerView onNavigate={handleSelectTab} />}
        {currentTab === 'terlaris' && isOwner && <MenuTerlarisView />}
        {currentTab === 'biaya' && isOwner && <PengaturanBiayaView />}
        {currentTab === 'ekspor' && isOwner && <EksporDataView />}
        {currentTab === 'menu' && <KelolaMenuView />}
      </main>

      {/* Android-style Bottom Navigation: role-based + entry Profil */}
      <BottomNav
        currentTab={currentTab}
        onSelectTab={handleSelectTab}
        onOpenProfil={() => setProfilOpen(true)}
      />

      <ProfileModal isOpen={profilOpen} onClose={() => setProfilOpen(false)} />
    </div>
  );
}

import { CabangProvider } from './context/CabangContext';

export default function App() {
  return (
    <GlobalLoadingProvider>
      <ToastProvider>
        <AuthProvider>
          <CabangProvider>
            <CartProvider>
              <ErrorBoundary>
                <GlobalLoadingBar />
                <MainLayout />
              </ErrorBoundary>
            </CartProvider>
          </CabangProvider>
        </AuthProvider>
      </ToastProvider>
    </GlobalLoadingProvider>
  );
}