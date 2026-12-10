/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect, useRef, type ReactNode } from 'react';
import { globalLoading } from '../lib/globalLoading';

// Tidak ada lagi state "success": pil "Data berhasil dimuat" yang muncul
// setiap selesai query adalah sumber utama kesan refresh berulang.
// Bar hanya tampil saat loading lambat, dan saat gagal.
export type GlobalLoadingState = 'idle' | 'loading' | 'error';

interface GlobalLoadingContextType {
  state: GlobalLoadingState;
}

const GlobalLoadingContext = createContext<GlobalLoadingContextType | null>(null);

export const useGlobalLoading = (): GlobalLoadingContextType => {
  const ctx = useContext(GlobalLoadingContext);
  if (!ctx) {
    throw new Error('useGlobalLoading must be used within GlobalLoadingProvider');
  }
  return ctx;
};

interface GlobalLoadingProviderProps {
  children: ReactNode;
}

export const GlobalLoadingProvider: React.FC<GlobalLoadingProviderProps> = ({ children }) => {
  const [state, setState] = useState<GlobalLoadingState>('idle');
  // Timeout sembunyi disimpan di ref, bukan state: sebelumnya timeout disimpan di
  // state sehingga setiap kali timeout dibuat, provider re-render dan
  // effect subscribe ulang — timer sembunyi bisa ter-reset berulang kali
  // oleh query latar (realtime, rekonsiliasi cabang) dan bar "Memuat..."
  // nempel terus di layar.
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const clearHideTimeout = () => {
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
        hideTimeoutRef.current = null;
      }
    };

    const unsubscribe = globalLoading.subscribe((loading, success) => {
      clearHideTimeout();
      if (loading) {
        setState('loading');
      } else if (success === false) {
        setState('error');
        hideTimeoutRef.current = setTimeout(() => setState('idle'), 3000);
      } else {
        // Selesai dengan sukses: langsung idle, tanpa pil "berhasil dimuat".
        setState('idle');
      }
    });
    return () => {
      clearHideTimeout();
      unsubscribe();
    };
    // Subscribe sekali saja saat mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <GlobalLoadingContext.Provider value={{ state }}>
      {children}
    </GlobalLoadingContext.Provider>
  );
};
