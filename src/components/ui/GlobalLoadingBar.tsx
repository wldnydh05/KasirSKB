/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { useGlobalLoading } from '../../context/GlobalLoadingContext';
import { XCircle, Loader2 } from 'lucide-react';

export const GlobalLoadingBar: React.FC = () => {
  const { state } = useGlobalLoading();

  const getConfig = () => {
    switch (state) {
      case 'loading':
        return {
          bg: 'bg-[var(--utama)]',
          icon: <Loader2 className="w-4 h-4 animate-spin" />,
          text: 'Memuat...',
          ariaLabel: 'Data sedang dimuat',
        };
      case 'error':
        return {
          bg: 'bg-[var(--bahaya)]',
          icon: <XCircle className="w-4 h-4" />,
          text: 'Gagal memuat data',
          ariaLabel: 'Gagal memuat data',
        };
      default:
        return null;
    }
  };

  const config = getConfig();

  // Announce to screen readers
  useEffect(() => {
    if (state === 'idle') return;
    const announcement = document.createElement('div');
    announcement.setAttribute('role', 'status');
    announcement.setAttribute('aria-live', 'polite');
    announcement.setAttribute('aria-atomic', 'true');
    announcement.className = 'sr-only';
    announcement.textContent = config?.text || '';
    document.body.appendChild(announcement);
    setTimeout(() => announcement.remove(), 1000);
  }, [state, config?.text]);

  if (state === 'idle' || !config) return null;

  return (
    <div
      className={`fixed top-0 right-0 z-[100] flex items-center gap-2 px-4 py-2 text-white text-xs font-medium transition-all duration-300 transform translate-y-0 opacity-100`}
      role="status"
      aria-live="polite"
      aria-label={config.ariaLabel}
    >
      <div
        className={`${config.bg} rounded-lg px-3 py-1.5 flex items-center gap-1.5 shadow-lg`}
      >
        {config.icon}
        <span>{config.text}</span>
      </div>
    </div>
  );
};
