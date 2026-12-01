'use client';
import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

let activeListener = null;

/**
 * Show a styled confirmation popup and resolve to `true` (confirmed) or `false` (cancelled).
 */
export function showConfirmPopup({
  title = 'Bestätigung erforderlich',
  message = '',
  confirmText = 'Bestätigen',
  cancelText = 'Abbrechen',
  danger = false,
} = {}) {
  if (typeof window === 'undefined' || !activeListener) {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    activeListener({
      mode: 'confirm',
      title,
      message,
      confirmText,
      cancelText,
      danger,
      resolve,
    });
  });
}

/**
 * Show a styled info/warning alert popup and resolve when closed.
 */
export function showAlertPopup({
  title = 'Hinweis',
  message = '',
  buttonText = 'Verstanden',
  tone = 'warning',
} = {}) {
  if (typeof window === 'undefined' || !activeListener) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    activeListener({
      mode: 'alert',
      title,
      message,
      confirmText: buttonText,
      tone,
      resolve,
    });
  });
}

export const ConfirmDialogHost = () => {
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    activeListener = (nextDialog) => setDialog(nextDialog);
    return () => {
      if (activeListener) activeListener = null;
    };
  }, []);

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        dialog.resolve(false);
        setDialog(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog]);

  if (!dialog) return null;

  const close = (result) => {
    const resFn = dialog.resolve;
    setDialog(null);
    resFn(result);
  };

  const isDanger = dialog.danger || dialog.tone === 'error';
  const isSuccess = dialog.tone === 'success';

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-[#172002]/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={() => close(false)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cvb-dialog-title"
    >
      <div
        className="w-full max-w-md bg-white rounded-[28px] border border-[#A09048]/35 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 sm:p-7 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isDanger
                    ? 'bg-red-50 text-red-600 border border-red-200'
                    : isSuccess
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-[#F4F2E6] text-[#384808] border border-[#A09048]/30'
                }`}
              >
                {isDanger ? <AlertTriangle size={19} /> : isSuccess ? <CheckCircle2 size={19} /> : <Info size={19} />}
              </span>
              <h3
                id="cvb-dialog-title"
                className="font-spartan font-black text-lg sm:text-xl uppercase tracking-tight text-[#242E05]"
              >
                {dialog.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => close(false)}
              className="p-1.5 rounded-lg text-[#585828] hover:text-[#242E05] hover:bg-[#F4F2E6] cursor-pointer"
              aria-label="Schließen"
            >
              <X size={18} />
            </button>
          </div>

          <p className="text-xs sm:text-sm text-[#585828] whitespace-pre-line leading-relaxed font-body">
            {dialog.message}
          </p>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            {dialog.mode === 'confirm' && (
              <button
                type="button"
                onClick={() => close(false)}
                className="px-4 py-2.5 rounded-xl border border-[#A09048]/40 text-[#585828] hover:text-[#242E05] hover:bg-[#F4F2E6] text-xs font-spartan font-bold uppercase tracking-wider cursor-pointer transition-colors"
              >
                {dialog.cancelText || 'Abbrechen'}
              </button>
            )}
            <button
              type="button"
              autoFocus
              onClick={() => close(true)}
              className={`px-5 py-2.5 rounded-xl text-white text-xs font-spartan font-black uppercase tracking-wider cursor-pointer transition-colors ${
                isDanger ? 'bg-red-600 hover:bg-red-700' : 'bg-[#384808] hover:bg-[#242E05]'
              }`}
            >
              {dialog.confirmText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialogHost;
