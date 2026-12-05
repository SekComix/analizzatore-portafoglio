import React, { useEffect, useRef, useState } from 'react';
import { Lightbulb, MessageSquare, X } from 'lucide-react';

export type NoteFieldKind = 'nota' | 'consiglio';

interface NoteConsiglioModalProps {
  isOpen: boolean;
  kind: NoteFieldKind;
  targetLabel: string;
  initialValue: string;
  onCancel: () => void;
  onSave: (value: string) => void;
}

export function NoteConsiglioModal({
  isOpen,
  kind,
  targetLabel,
  initialValue,
  onCancel,
  onSave,
}: NoteConsiglioModalProps) {
  const [text, setText] = useState<string>(initialValue);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setText(initialValue);
    const frame = window.requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isOpen, initialValue, kind, targetLabel]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const isConsiglio = kind === 'consiglio';
  const title = isConsiglio ? 'Consiglio' : 'Nota';
  const placeholder = isConsiglio
    ? 'Es. Prossimo anno: vendere e comprare ETF equivalente...'
    : 'Scrivi una nota personale...';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(text.trim());
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="note-consiglio-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] dark:bg-black/65"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                isConsiglio
                  ? 'bg-amber-50 text-amber-600 dark:bg-[#C4A55A]/15 dark:text-[#C4A55A]'
                  : 'bg-blue-50 text-blue-600 dark:bg-[#C4A55A]/15 dark:text-[#C4A55A]'
              }`}
            >
              {isConsiglio ? (
                <Lightbulb className="h-4.5 w-4.5" />
              ) : (
                <MessageSquare className="h-4.5 w-4.5" />
              )}
            </span>
            <div className="min-w-0">
              <h2
                id="note-consiglio-modal-title"
                className="text-base font-bold text-slate-900 dark:text-slate-100"
              >
                {title}
              </h2>
              {targetLabel && (
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {targetLabel}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Chiudi"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
          <div>
            <label
              htmlFor="note-consiglio-textarea"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              {isConsiglio ? 'Testo del consiglio' : 'Testo della nota'}
            </label>
            <textarea
              ref={textareaRef}
              id="note-consiglio-textarea"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={placeholder}
              className="h-24 w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none dark:border-slate-600 dark:bg-slate-900/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#C4A55A] dark:focus:ring-[#C4A55A]/20"
            />
            <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
              Lascia vuoto e salva per rimuovere{' '}
              {isConsiglio ? 'il consiglio' : 'la nota'}.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-700">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
            >
              Annulla
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-blue-700 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
            >
              Salva
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
