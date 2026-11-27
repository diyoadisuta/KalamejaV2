import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { LogIn, Save, X } from 'lucide-react';
import type { CalendarConfig, CalendarSheet, JobStatus } from '../types/calendar';

export const JOB_STATUS_OPTIONS: Array<{ id: JobStatus; label: string; hint: string }> = [
  { id: 'draft', label: 'Draft', hint: 'Masih disusun' },
  { id: 'review', label: 'Review Klien', hint: 'Menunggu ACC' },
  { id: 'approved', label: 'Disetujui', hint: 'Siap naik cetak' },
  { id: 'printing', label: 'Proses Cetak', hint: 'Sedang diproduksi' },
  { id: 'done', label: 'Selesai Cetak', hint: 'Terkunci (arsip)' },
];

interface SaveJobModalProps {
  isOpen: boolean;
  mode: 'create' | 'update';
  user: User | null;
  authLoading: boolean;
  initialTitle: string;
  initialClientName: string;
  initialNotes: string;
  initialStatus: JobStatus;
  config: CalendarConfig;
  sheets: CalendarSheet[];
  isSaving: boolean;
  onSignIn: () => void;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    clientName: string;
    notes: string;
    status: JobStatus;
  }) => void;
}

export const SaveJobModal: React.FC<SaveJobModalProps> = ({
  isOpen,
  mode,
  user,
  authLoading,
  initialTitle,
  initialClientName,
  initialNotes,
  initialStatus,
  config,
  sheets,
  isSaving,
  onSignIn,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState(initialTitle);
  const [clientName, setClientName] = useState(initialClientName);
  const [notes, setNotes] = useState(initialNotes);
  const [status, setStatus] = useState<JobStatus>(
    mode === 'create' && initialStatus === 'done' ? 'draft' : initialStatus
  );

  useEffect(() => {
    if (isOpen) {
      setTitle(initialTitle);
      setClientName(initialClientName);
      setNotes(initialNotes);
      setStatus(mode === 'create' && initialStatus === 'done' ? 'draft' : initialStatus);
    }
  }, [initialClientName, initialNotes, initialStatus, initialTitle, isOpen, mode]);

  if (!isOpen) return null;

  const uploadedCount = sheets.reduce((acc, s) => {
    let c = acc;
    if (s.front.image.src.startsWith('data:')) c += 1;
    if (config.printSides === 'double' && s.back.image.src.startsWith('data:')) c += 1;
    return c;
  }, 0);

  const availableStatuses =
    mode === 'create'
      ? JOB_STATUS_OPTIONS.filter((opt) => opt.id !== 'done')
      : JOB_STATUS_OPTIONS;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSaving) return;
    onSubmit({
      title: title.trim(),
      clientName: clientName.trim(),
      notes: notes.trim(),
      status,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'create' ? 'Simpan Project Mockup Baru' : 'Simpan Perubahan Project'}
    >
      <div className="bg-white border border-[#E4E6EB] rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#ECEEF2] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#18181B]">
              {mode === 'create' ? 'Simpan ke Job List' : 'Perbarui Project Mockup'}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Seluruh ukuran, desain, dan gambar tiap halaman akan tersimpan rapi di cloud.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#18181B] hover:bg-[#F4F5F7] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!user ? (
          <div className="p-6 text-center space-y-4">
            <div className="space-y-1.5">
              <div className="text-sm font-semibold text-[#18181B]">
                Masuk dengan Google untuk Menyimpan Job List
              </div>
              <p className="text-xs text-[#64748B] max-w-sm mx-auto leading-relaxed">
                Project mockup yang sedang Anda kerjakan di Studio tidak akan hilang. Login sekali
                agar semua project tersimpan aman dan bisa dibuka kembali kapan saja.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-[#52525B] border border-[#E2E5EC] rounded-lg hover:bg-[#F8FAFC] cursor-pointer"
              >
                Nanti Saja
              </button>
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignIn}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] disabled:opacity-50 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Masuk dengan Google
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {/* Spec summary bar */}
            <div className="px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E4E6EB] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#18181B]">
                {config.calendarType === 'wall' ? 'Kalender Dinding' : 'Kalender Meja'} ·{' '}
                {config.widthCm} × {config.heightCm} cm
              </span>
              <span className="font-mono-num text-[#64748B]">
                {config.sheetCount} lbr · {config.printSides === 'double' ? '2 Sisi' : '1 Sisi'}
                {uploadedCount > 0 ? ` · ${uploadedCount} file unggahan` : ''}
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="job-title" className="block text-xs font-semibold text-[#18181B] mb-1">
                  Nama Project / Job <span className="text-red-600">*</span>
                </label>
                <input
                  id="job-title"
                  type="text"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Kalender Meja 2026 - PT Nusantara"
                  className="w-full px-3 py-2 text-xs border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B]"
                />
              </div>

              <div>
                <label htmlFor="job-client" className="block text-xs font-semibold text-[#18181B] mb-1">
                  Nama Klien / Perusahaan
                </label>
                <input
                  id="job-client"
                  type="text"
                  maxLength={120}
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Contoh: PT Nusantara Abadi (opsional)"
                  className="w-full px-3 py-2 text-xs border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#18181B] mb-1.5">
                  Status Pengerjaan
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {availableStatuses.map((opt) => {
                    const active = status === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setStatus(opt.id)}
                        className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#18181B] bg-[#18181B] text-white'
                            : 'border-[#E4E6EB] bg-white text-[#3F3F46] hover:border-[#94A3B8]'
                        }`}
                      >
                        <div className="text-xs font-semibold">{opt.label}</div>
                        <div
                          className={`text-[10px] mt-0.5 ${
                            active ? 'text-white/75' : 'text-[#64748B]'
                          }`}
                        >
                          {opt.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="job-notes" className="block text-xs font-semibold text-[#18181B] mb-1">
                  Catatan Produksi / Revisi
                </label>
                <textarea
                  id="job-notes"
                  rows={3}
                  maxLength={600}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: 500 pcs, Art Carton 260 gsm, spiral hitam, deadline 12 Des..."
                  className="w-full px-3 py-2 text-xs border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B] resize-none"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-[#52525B] border border-[#E2E5EC] rounded-lg hover:bg-[#F8FAFC] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving || !title.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {isSaving
                  ? 'Menyimpan...'
                  : mode === 'create'
                    ? 'Simpan Project Baru'
                    : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
