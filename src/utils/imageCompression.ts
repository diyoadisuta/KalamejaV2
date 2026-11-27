import type { StagedUploadItem } from '../types/calendar';

export function readImageFileWithMeta(file: File): Promise<StagedUploadItem | null> {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/')) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        resolve(null);
        return;
      }
      const img = new Image();
      img.onload = () => {
        resolve({
          id: `up_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          src,
          fileName: file.name,
          naturalWidth: Math.round(img.naturalWidth || 0),
          naturalHeight: Math.round(img.naturalHeight || 0),
          sizeBytes: file.size,
        });
      };
      img.onerror = () => {
        resolve({
          id: `up_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          src,
          fileName: file.name,
          naturalWidth: 0,
          naturalHeight: 0,
          sizeBytes: file.size,
        });
      };
      img.src = src;
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar untuk kompresi'));
    img.src = src;
  });
}

/**
 * Compresses large data URL images via offscreen canvas so every saved Firestore document
 * stays strictly within blueprint volumetric limits (380KB/face, 180KB thumbnail).
 * Static asset paths (e.g., /src/assets/...) are preserved untouched.
 */
export async function compressImageSrcForStorage(
  src: string,
  maxChars = 340000,
  maxDimension = 1280
): Promise<string> {
  if (!src) return '';
  if (!src.startsWith('data:')) {
    return src.slice(0, maxChars);
  }
  if (src.length <= maxChars) {
    return src;
  }

  try {
    const img = await loadImageElement(src);
    let targetMax = maxDimension;
    const qualities = [0.84, 0.72, 0.6, 0.48, 0.36];

    for (let pass = 0; pass < 3; pass++) {
      const scale = Math.min(1, targetMax / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const w = Math.max(64, Math.round((img.naturalWidth || 800) * scale));
      const h = Math.max(64, Math.round((img.naturalHeight || 600) * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) break;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      for (const q of qualities) {
        const compressed = canvas.toDataURL('image/jpeg', q);
        if (compressed.length <= maxChars) {
          return compressed;
        }
      }
      targetMax = Math.round(targetMax * 0.68);
    }

    // Final guaranteed fallback at small preview size
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 480, 360);
      ctx.drawImage(img, 0, 0, 480, 360);
      return canvas.toDataURL('image/jpeg', 0.55).slice(0, maxChars);
    }
    return '';
  } catch {
    return '';
  }
}

export async function generateJobThumbnail(src: string): Promise<string> {
  if (!src) return '';
  if (!src.startsWith('data:')) {
    return src.slice(0, 160000);
  }
  return compressImageSrcForStorage(src, 140000, 520);
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
