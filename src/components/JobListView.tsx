import React, { useMemo, useState } from 'react';
import {
  Copy,
  Edit3,
  FolderOpen,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Plus,
  Save,
  Search,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { AppUser } from '../services/authService';
import type { CalendarType, JobStatus, MockupJobRecord } from '../types/calendar';
import { JOB_STATUS_OPTIONS } from './SaveJobModal';

interface JobListViewProps {
  user: AppUser | null;
  authLoading: boolean;
  jobs: MockupJobRecord[];
  jobsLoading: boolean;
  activeJobId: string | null;
  busyJobId: string | null;
  onSignIn: (username: string, password: string) => Promise<void>;
  onSignOut: () => void;
  onOpenJob: (job: MockupJobRecord) => void;
  onCreateBlankProject: () => void;
  onSaveCurrentAsNew: () => void;
  onUpdateJobMetadata: (
    jobId: string,
    patch: { title: string; clientName: string; notes: string; status: JobStatus }
  ) => Promise<void>;
  onDuplicateJob: (job: MockupJobRecord) => Promise<void>;
  onDeleteJob: (job: MockupJobRecord) => Promise<void>;
}

const STATUS_STYLE: Record<JobStatus, { label: string; className: string }> = {
  draft: { label: 'Draft', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  review: { label: 'Review Klien', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  approved: { label: 'Disetujui', className: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  printing: { label: 'Proses Cetak', className: 'bg-blue-50 text-blue-800 border-blue-200' },
  done: { label: 'Selesai Cetak', className: 'bg-zinc-900 text-white border-zinc-900' },
};

function formatDateId(ms: number): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

export const JobListView: React.FC<JobListViewProps> = ({
  user,
  authLoading,
  jobs,
  jobsLoading,
  activeJobId,
  busyJobId,
  onSignIn,
  onSignOut,
  onOpenJob,
  onCreateBlankProject,
  onSaveCurrentAsNew,
  onUpdateJobMetadata,
  onDuplicateJob,
  onDeleteJob,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CalendarType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | JobStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingJob, setEditingJob] = useState<MockupJobRecord | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editClient, setEditClient] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editStatus, setEditStatus] = useState<JobStatus>('draft');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Simple Login form state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isSubmittingLogin, setIsSubmittingLogin] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginUsername.trim() || !loginPassword || isSubmittingLogin) return;
    setLoginError(null);
    setIsSubmittingLogin(true);
    try {
      await onSignIn(loginUsername.trim(), loginPassword);
      setLoginPassword('');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Gagal masuk. Periksa username/password.');
    } finally {
      setIsSubmittingLogin(false);
    }
  };

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((job) => {
      if (typeFilter !== 'all' && job.calendarType !== typeFilter) return false;
      if (statusFilter !== 'all' && job.status !== statusFilter) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.clientName.toLowerCase().includes(q) ||
        job.notes.toLowerCase().includes(q) ||
        job.dimensionsLabel.toLowerCase().includes(q)
      );
    });
  }, [jobs, searchQuery, statusFilter, typeFilter]);

  const startEdit = (job: MockupJobRecord) => {
    setEditingJob(job);
    setEditTitle(job.title);
    setEditClient(job.clientName);
    setEditNotes(job.notes);
    setEditStatus(job.status);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingJob || !editTitle.trim() || isSavingEdit) return;
    setIsSavingEdit(true);
    try {
      await onUpdateJobMetadata(editingJob.id, {
        title: editTitle.trim(),
        clientName: editClient.trim(),
        notes: editNotes.trim(),
        status: editStatus,
      });
      setEditingJob(null);
    } finally {
      setIsSavingEdit(false);
    }
  };

  if (authLoading) {
    return (
      <div className="max-w-6xl mx-auto px-5 py-16 text-center text-xs text-[#64748B]">
        Memeriksa sesi akun...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-5 py-14">
        <div className="bg-white border border-[#E4E6EB] rounded-2xl p-7 space-y-5 shadow-2xs">
          <div className="text-center space-y-2">
            <div className="w-11 h-11 mx-auto rounded-2xl bg-[#F4F5F7] border border-[#E4E6EB] flex items-center justify-center text-[#18181B]">
              <FolderOpen className="w-5 h-5" />
            </div>
            <h1 className="text-lg font-bold tracking-tight text-[#18181B]">
              Login Job List Studio
            </h1>
            <p className="text-xs leading-relaxed text-[#64748B]">
              Masuk dengan akun tim internal untuk menyimpan dan membuka kembali daftar project
              kalender meja &amp; dinding dari database server.
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-3.5">
            {loginError && (
              <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {loginError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#18181B] mb-1">Username</label>
              <div className="relative">
                <UserIcon className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="Masukkan username (contoh: admin)"
                  className="w-full pl-9 pr-3 py-2 text-xs border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#18181B] mb-1">Password</label>
              <div className="relative">
                <KeyRound className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="w-full pl-9 pr-3 py-2 text-xs border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmittingLogin || !loginUsername.trim() || !loginPassword}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {isSubmittingLogin ? 'Memeriksa...' : 'Masuk ke Job List'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-5 lg:px-8 py-7 space-y-6">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-[#18181B]">
              Job List Project Mockup
            </h1>
            <span className="text-xs font-mono-num text-[#64748B]">
              ({jobs.length} project tersimpan)
            </span>
          </div>
          <p className="text-xs text-[#64748B] mt-1">
            Kelola seluruh antrean mockup kalender meja &amp; dinding — buat baru, buka ulang ke
            Studio 3D, edit info, duplikasi revisi, atau hapus.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSaveCurrentAsNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            Simpan Studio Saat Ini
          </button>
          <button
            type="button"
            onClick={onCreateBlankProject}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#18181B] bg-white border border-[#E2E5EC] rounded-lg hover:bg-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Mulai Project Kosong
          </button>
          <div className="hidden sm:flex items-center gap-2 pl-2 ml-1 border-l border-[#E4E6EB]">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Akun'}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full border border-[#E4E6EB] object-cover"
              />
            ) : null}
            <div className="text-left leading-tight max-w-[140px]">
              <div className="text-[11px] font-semibold text-[#18181B] truncate">
                {user.displayName || 'Pengguna'}
              </div>
              <div className="text-[10px] text-[#64748B] truncate">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              title="Keluar akun"
              className="p-1.5 rounded-lg text-[#64748B] hover:text-[#18181B] hover:bg-white border border-transparent hover:border-[#E4E6EB] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white border border-[#E4E6EB] rounded-xl p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama project, klien, ukuran, atau catatan..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-0.5 bg-[#F2F4F7] rounded-lg">
            {(
              [
                { id: 'all', label: 'Semua Tipe' },
                { id: 'desk', label: 'Meja' },
                { id: 'wall', label: 'Dinding' },
              ] as Array<{ id: 'all' | CalendarType; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  typeFilter === tab.id
                    ? 'bg-white text-[#18181B] shadow-2xs'
                    : 'text-[#64748B] hover:text-[#18181B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter status pengerjaan"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | JobStatus)}
            className="px-2.5 py-1.5 text-xs font-medium text-[#3F3F46] bg-white border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B]"
          >
            <option value="all">Semua Status</option>
            {JOB_STATUS_OPTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Job Cards Grid */}
      {jobsLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-72 bg-white border border-[#E4E6EB] rounded-2xl animate-pulse"
            />
          ))}
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="bg-white border border-[#E4E6EB] rounded-2xl p-12 text-center space-y-3">
          <div className="text-sm font-semibold text-[#18181B]">
            {jobs.length === 0
              ? 'Belum ada project mockup tersimpan'
              : 'Tidak ada project yang cocok dengan filter'}
          </div>
          <p className="text-xs text-[#64748B] max-w-md mx-auto">
            {jobs.length === 0
              ? 'Klik "Simpan Studio Saat Ini" untuk menyimpan desain kalender yang sedang Anda kerjakan ke Job List.'
              : 'Coba ubah kata kunci pencarian atau filter tipe/status.'}
          </p>
          {jobs.length === 0 && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onSaveCurrentAsNew}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Simpan Project Pertama
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredJobs.map((job) => {
            const isCurrent = activeJobId === job.id;
            const isBusy = busyJobId === job.id;
            const isDone = job.status === 'done';
            const statusMeta = STATUS_STYLE[job.status] ?? STATUS_STYLE.draft;

            return (
              <article
                key={job.id}
                className={`bg-white border rounded-2xl overflow-hidden flex flex-col transition-shadow hover:shadow-sm ${
                  isCurrent ? 'border-[#18181B] ring-1 ring-[#18181B]/10' : 'border-[#E4E6EB]'
                }`}
              >
                {/* Cover Thumbnail */}
                <div className="relative aspect-[16/10] bg-[#ECEEF2] overflow-hidden border-b border-[#ECEEF2]">
                  {job.thumbnail ? (
                    <img
                      src={job.thumbnail}
                      alt={job.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#64748B]">
                      Tanpa Preview
                    </div>
                  )}
                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <span className="px-2 py-0.5 text-[10px] font-semibold bg-white/95 text-[#18181B] rounded border border-black/10">
                      {job.calendarType === 'wall' ? 'Kalender Dinding' : 'Kalender Meja'}
                    </span>
                    {isCurrent && (
                      <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#1E3A8A] text-white rounded">
                        Sedang Dibuka
                      </span>
                    )}
                  </div>
                  <div className="absolute top-3 right-3">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded border ${statusMeta.className}`}
                    >
                      {isDone && <Lock className="w-2.5 h-2.5" />}
                      {statusMeta.label}
                    </span>
                  </div>
                </div>

                {/* Body */}
                <div className="p-4 flex-1 flex flex-col gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-[#18181B] line-clamp-1" title={job.title}>
                      {job.title}
                    </h2>
                    <div className="text-xs text-[#64748B] mt-0.5 truncate">
                      {job.clientName ? `Klien: ${job.clientName}` : 'Tanpa nama klien'}
                    </div>
                  </div>

                  {/* Specs Line */}
                  <div className="text-[11px] font-mono-num text-[#3F3F46] bg-[#F8FAFC] border border-[#ECEEF2] rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
                    <span className="truncate">{job.dimensionsLabel}</span>
                    <span className="shrink-0">
                      {job.sheetCount} lbr · {job.printSides === 'double' ? '2 Sisi' : '1 Sisi'}
                    </span>
                  </div>

                  {job.notes && (
                    <p className="text-xs text-[#52525B] line-clamp-2 leading-relaxed">
                      {job.notes}
                    </p>
                  )}

                  <div className="mt-auto pt-2 border-t border-[#ECEEF2] space-y-2.5">
                    <div className="text-[11px] text-[#94A3B8]">
                      Diperbarui {formatDateId(job.updatedAtMs)}
                    </div>

                    {confirmDeleteId === job.id ? (
                      <div className="flex items-center justify-between gap-2 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
                        <span className="text-[11px] font-medium text-red-800">
                          Hapus project ini permanen?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-[11px] font-medium text-[#52525B] bg-white border border-[#E2E5EC] rounded cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              await onDeleteJob(job);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 text-[11px] font-semibold text-white bg-red-600 rounded hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                          >
                            {isBusy ? '...' : 'Ya, Hapus'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onOpenJob(job)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          {isBusy ? 'Memuat...' : 'Buka di Studio'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy || isDone}
                          onClick={() => startEdit(job)}
                          title={
                            isDone
                              ? 'Project selesai cetak terkunci. Duplikasi untuk membuat revisi baru.'
                              : 'Edit info & status project'
                          }
                          className="p-2 rounded-lg border border-[#E2E5EC] text-[#3F3F46] hover:bg-[#F8FAFC] disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void onDuplicateJob(job)}
                          title="Duplikasi sebagai draft revisi baru"
                          className="p-2 rounded-lg border border-[#E2E5EC] text-[#3F3F46] hover:bg-[#F8FAFC] disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(job.id)}
                          title="Hapus project"
                          className="p-2 rounded-lg border border-[#E2E5EC] text-[#DC2626] hover:bg-red-50 disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editingJob && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Informasi Project"
        >
          <div className="bg-white border border-[#E4E6EB] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#ECEEF2] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#18181B]">Edit Informasi Job</h3>
              <button
                type="button"
                onClick={() => setEditingJob(null)}
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#18181B] hover:bg-[#F4F5F7] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#18181B] mb-1">
                  Nama Project
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#18181B] mb-1">
                  Nama Klien
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={editClient}
                  onChange={(e) => setEditClient(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#18181B] mb-1">Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as JobStatus)}
                  className="w-full px-3 py-2 text-xs border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B]"
                >
                  {JOB_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label} — {opt.hint}
                    </option>
                  ))}
                </select>
                {editStatus === 'done' && (
                  <p className="text-[11px] text-amber-700 mt-1">
                    Status Selesai Cetak akan mengunci project dari perubahan (tetap dapat
                    diduplikasi sebagai revisi baru).
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#18181B] mb-1">Catatan</label>
                <textarea
                  rows={3}
                  maxLength={600}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B] resize-none"
                />
              </div>
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingJob(null)}
                  className="px-3.5 py-2 text-xs font-medium text-[#52525B] border border-[#E2E5EC] rounded-lg hover:bg-[#F8FAFC] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit || !editTitle.trim()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] disabled:opacity-50 cursor-pointer"
                >
                  {isSavingEdit ? 'Menyimpan...' : 'Simpan Info'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
