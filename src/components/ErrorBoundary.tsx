import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let friendly = error.message || 'Terjadi kendala saat memproses data.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed && parsed.error) {
        if (parsed.error.includes('Quota exceeded')) {
          friendly =
            'Kuota harian database tercapai. Kuota akan diperbarui kembali keesokan harinya.';
        } else if (parsed.error.includes('permission') || parsed.error.includes('PERMISSION_DENIED')) {
          friendly =
            'Akses ditolak oleh aturan keamanan database. Pastikan Anda sudah login dengan akun Google yang terverifikasi.';
        } else {
          friendly = parsed.error;
        }
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: friendly };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F5F7] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E4E6EB] rounded-2xl p-6 shadow-sm space-y-4">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-base font-semibold text-[#18181B]">
                Terjadi Kendala Aplikasi
              </h1>
              <p className="text-xs leading-relaxed text-[#52525B]">{this.state.message}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Muat Ulang Studio
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
