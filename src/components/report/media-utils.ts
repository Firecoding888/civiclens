import {
  AUDIO_MAX_BYTES,
  normalizeMediaMime,
  PHOTO_MAX_BYTES,
  PHOTO_MAX_EDGE_PX,
  PHOTO_TARGET_BYTES,
} from '@/core/domain/report-intake';

export interface TargetDimensions {
  width: number;
  height: number;
}

export interface CompressedPhotoResult {
  file: File;
  blob: Blob;
  width: number;
  height: number;
  originalBytes: number;
  compressedBytes: number;
  contentType: 'image/webp' | 'image/jpeg';
  exifStripped: true;
}

const ALLOWED_PHOTO_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_AUDIO_EXTENSIONS = ['.webm', '.mp4', '.m4a', '.wav', '.mp3'] as const;
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/mp4a-latm',
  'audio/wav',
  'audio/x-wav',
  'audio/mpeg',
]);

const COMPRESSION_QUALITIES = [0.85, 0.72, 0.6, 0.5] as const;

export const AUDIO_RECORDER_MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
] as const;

export function computeTargetDimensions(
  width: number,
  height: number,
  maxEdge: number = PHOTO_MAX_EDGE_PX,
): TargetDimensions {
  const safeW = Number.isFinite(width) && width > 0 ? Math.round(width) : 1;
  const safeH = Number.isFinite(height) && height > 0 ? Math.round(height) : 1;
  const safeMax = Number.isFinite(maxEdge) && maxEdge > 0 ? Math.round(maxEdge) : PHOTO_MAX_EDGE_PX;

  const longest = Math.max(safeW, safeH);
  if (longest <= safeMax) {
    return { width: safeW, height: safeH };
  }

  const scale = safeMax / longest;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

function replaceExtension(fileName: string, newExt: 'webp' | 'jpg'): string {
  const dot = fileName.lastIndexOf('.');
  const base = dot > 0 ? fileName.slice(0, dot) : fileName;
  const safeBase = base.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'evidence-photo';
  return `${safeBase}.${newExt}`;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

async function decodeWithImageElement(
  file: File,
): Promise<{
  source: HTMLImageElement;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('IMAGE_DECODE_FAILED'));
      img.src = objectUrl;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

export async function compressAndStripExif(
  file: File,
): Promise<CompressedPhotoResult> {
  const normalizedType = normalizeMediaMime(file.type);
  if (!ALLOWED_PHOTO_MIMES.has(normalizedType)) {
    throw new Error('INVALID_PHOTO_TYPE');
  }

  let drawSource: ImageBitmap | HTMLImageElement | null = null;
  let naturalWidth = 0;
  let naturalHeight = 0;
  let cleanupDecode: () => void = () => {};

  try {
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file, {
          imageOrientation: 'from-image',
        });
        drawSource = bitmap;
        naturalWidth = bitmap.width;
        naturalHeight = bitmap.height;
        cleanupDecode = () => {
          try {
            bitmap.close();
          } catch {
            // Ignore close errors if bitmap was already detached.
          }
        };
      } catch {
        const fallback = await decodeWithImageElement(file);
        drawSource = fallback.source;
        naturalWidth = fallback.width;
        naturalHeight = fallback.height;
        cleanupDecode = fallback.cleanup;
      }
    } else {
      const fallback = await decodeWithImageElement(file);
      drawSource = fallback.source;
      naturalWidth = fallback.width;
      naturalHeight = fallback.height;
      cleanupDecode = fallback.cleanup;
    }

    const { width, height } = computeTargetDimensions(
      naturalWidth,
      naturalHeight,
      PHOTO_MAX_EDGE_PX,
    );

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('CANVAS_UNAVAILABLE');
    }

    // Re-drawing onto canvas inherently strips EXIF, GPS, IPTC, and XMP metadata.
    ctx.drawImage(drawSource, 0, 0, width, height);

    const preferredMimes: Array<'image/webp' | 'image/jpeg'> = [
      'image/webp',
      'image/jpeg',
    ];
    let bestBlob: Blob | null = null;
    let bestMime: 'image/webp' | 'image/jpeg' = 'image/jpeg';

    for (const mime of preferredMimes) {
      for (const quality of COMPRESSION_QUALITIES) {
        const blob = await canvasToBlob(canvas, mime, quality);
        if (!blob || blob.size === 0) {
          break;
        }
        // Some browsers silently fall back to PNG when WebP encoding is unsupported.
        if (blob.type !== mime) {
          break;
        }
        if (!bestBlob || blob.size < bestBlob.size) {
          bestBlob = blob;
          bestMime = mime;
        }
        if (blob.size <= PHOTO_TARGET_BYTES) {
          bestBlob = blob;
          bestMime = mime;
          break;
        }
      }
      if (bestBlob && bestBlob.size <= PHOTO_TARGET_BYTES) {
        break;
      }
    }

    if (!bestBlob) {
      throw new Error('COMPRESSION_FAILED');
    }
    if (bestBlob.size > PHOTO_MAX_BYTES) {
      throw new Error('PHOTO_TOO_LARGE');
    }

    const ext = bestMime === 'image/webp' ? 'webp' : 'jpg';
    const compressedFile = new File([bestBlob], replaceExtension(file.name, ext), {
      type: bestMime,
      lastModified: Date.now(),
    });

    return {
      file: compressedFile,
      blob: bestBlob,
      width,
      height,
      originalBytes: file.size,
      compressedBytes: bestBlob.size,
      contentType: bestMime,
      exifStripped: true,
    };
  } finally {
    cleanupDecode();
  }
}

export function pickSupportedAudioMime(
  isTypeSupportedFn?: (mime: string) => boolean,
): string | null {
  const checker =
    isTypeSupportedFn ??
    (typeof MediaRecorder !== 'undefined' &&
    typeof MediaRecorder.isTypeSupported === 'function'
      ? (mime: string) => MediaRecorder.isTypeSupported(mime)
      : null);

  if (!checker) {
    return null;
  }

  for (const candidate of AUDIO_RECORDER_MIME_CANDIDATES) {
    try {
      if (checker(candidate)) {
        return candidate;
      }
    } catch {
      // Continue trying the next container candidate.
    }
  }
  return null;
}

export function validateAudioFile(
  file: Pick<File, 'name' | 'type' | 'size'>,
): { ok: true; contentType: string } | { ok: false; reason: 'invalid_type' | 'too_large' } {
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, reason: 'invalid_type' };
  }
  if (file.size > AUDIO_MAX_BYTES) {
    return { ok: false, reason: 'too_large' };
  }

  const rawBase = file.type.split(';')[0]?.trim().toLowerCase() ?? '';
  const normalized = normalizeMediaMime(file.type);
  const lowerName = file.name.trim().toLowerCase();
  const hasAllowedExt = ALLOWED_AUDIO_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext),
  );
  const hasAllowedMime =
    ALLOWED_AUDIO_MIMES.has(rawBase) || ALLOWED_AUDIO_MIMES.has(normalized);

  if (!hasAllowedExt && !hasAllowedMime) {
    return { ok: false, reason: 'invalid_type' };
  }

  if (hasAllowedMime && normalized) {
    return { ok: true, contentType: normalized };
  }

  if (lowerName.endsWith('.webm')) return { ok: true, contentType: 'audio/webm' };
  if (lowerName.endsWith('.mp4') || lowerName.endsWith('.m4a')) {
    return { ok: true, contentType: 'audio/mp4' };
  }
  if (lowerName.endsWith('.wav')) return { ok: true, contentType: 'audio/wav' };
  if (lowerName.endsWith('.mp3')) return { ok: true, contentType: 'audio/mpeg' };

  return { ok: false, reason: 'invalid_type' };
}

export function formatBytesKb(bytes: number): string {
  const safe = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  return String(Math.max(1, Math.round(safe / 1024)));
}

export function formatDurationMmSs(ms: number): string {
  const safeSeconds = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
