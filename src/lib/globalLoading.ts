/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Bar "Memuat..." global sengaja dibuat pendiam:
// - Baru muncul kalau sebuah query lambat (>400 mdtk). Query cepat (kebanyakan)
//   selesai sebelum bar sempat tampil, jadi pindah halaman tidak berkedip.
// - Tidak ada lagi pemberitahuan "berhasil dimuat" setiap selesai query —
//   pil sukses itulah yang membuat halaman terasa refresh terus.
// - Query latar (sinkronisasi cabang, promo, detail riwayat) bisa ditandai
//   silent supaya tidak pernah memicu bar sama sekali.

type Listener = (loading: boolean, success?: boolean) => void;

let loadingCount = 0;
let silentCount = 0;
let notified = false;
let showTimer: ReturnType<typeof setTimeout> | null = null;
const listeners: Set<Listener> = new Set();
const SHOW_AFTER_MS = 400;

function clearShowTimer(): void {
  if (showTimer) {
    clearTimeout(showTimer);
    showTimer = null;
  }
}

export const globalLoading = {
  /** Register a listener for loading state changes */
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  /** Call when a QUERY request starts (triggers global loading bar, if slow) */
  startQuery(opts?: { silent?: boolean }): void {
    if (opts?.silent) {
      silentCount += 1;
      return;
    }
    loadingCount += 1;
    if (loadingCount === 1 && !notified && !showTimer) {
      showTimer = setTimeout(() => {
        showTimer = null;
        if (loadingCount > 0) {
          notified = true;
          listeners.forEach((l) => l(true));
        }
      }, SHOW_AFTER_MS);
    }
  },

  /** Call when a QUERY request finishes */
  stopQuery(success = true, opts?: { silent?: boolean }): void {
    if (opts?.silent) {
      silentCount = Math.max(0, silentCount - 1);
      return;
    }
    loadingCount = Math.max(0, loadingCount - 1);
    if (loadingCount === 0) {
      clearShowTimer();
      if (notified) {
        notified = false;
        listeners.forEach((l) => l(false, success));
      }
    }
  },

  /** Call when a MUTATION request starts (does NOT trigger global loading bar) */
  startMutation(): void {
    // Mutations don't affect global loading bar
  },

  /** Call when a MUTATION request finishes */
  stopMutation(): void {
    // Mutations don't affect global loading bar
  },

  /** Get current loading count (for debugging) */
  getCount(): number {
    return loadingCount;
  },

  /** Reset count (for testing/edge cases) */
  reset(): void {
    loadingCount = 0;
    silentCount = 0;
    clearShowTimer();
    if (notified) {
      notified = false;
      listeners.forEach((l) => l(false, true));
    }
  },
};
