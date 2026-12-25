import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  compressAndStripExif,
  computeTargetDimensions,
  formatBytesKb,
  formatDurationMmSs,
  pickSupportedAudioMime,
  validateAudioFile,
} from '@/components/report/media-utils';
import {
  AUDIO_MAX_BYTES,
  PHOTO_MAX_BYTES,
  PHOTO_MAX_EDGE_PX,
  PHOTO_TARGET_BYTES,
} from '@/core/domain/report-intake';

describe('media-utils', () => {
  describe('computeTargetDimensions', () => {
    it('shrinks landscape images to max edge 1600px preserving aspect ratio', () => {
      expect(computeTargetDimensions(4000, 3000, 1600)).toEqual({
        width: 1600,
        height: 1200,
      });
    });

    it('shrinks portrait images to max edge 1600px preserving aspect ratio', () => {
      expect(computeTargetDimensions(2400, 3200, 1600)).toEqual({
        width: 1200,
        height: 1600,
      });
    });

    it('never upscales images smaller than the max edge', () => {
      expect(computeTargetDimensions(800, 600, 1600)).toEqual({
        width: 800,
        height: 600,
      });
    });
  });

  describe('pickSupportedAudioMime', () => {
    it('prefers audio/webm;codecs=opus on Chrome-like support matrices', () => {
      const mime = pickSupportedAudioMime((candidate) =>
        candidate.startsWith('audio/webm'),
      );
      expect(mime).toBe('audio/webm;codecs=opus');
    });

    it('falls back to audio/mp4 on iOS Safari-like support matrices', () => {
      const mime = pickSupportedAudioMime(
        (candidate) => candidate === 'audio/mp4',
      );
      expect(mime).toBe('audio/mp4');
    });

    it('returns null when no audio MIME candidates are supported', () => {
      expect(pickSupportedAudioMime(() => false)).toBeNull();
    });
  });

  describe('validateAudioFile', () => {
    it('accepts .webm, .mp4, .m4a, .wav, and .mp3 files <= 10 MB', () => {
      expect(
        validateAudioFile({ name: 'clip.webm', type: 'audio/webm', size: 1024 }),
      ).toEqual({ ok: true, contentType: 'audio/webm' });
      expect(
        validateAudioFile({ name: 'clip.mp4', type: 'audio/mp4', size: 1024 }),
      ).toEqual({ ok: true, contentType: 'audio/mp4' });
      expect(
        validateAudioFile({ name: 'clip.m4a', type: 'audio/x-m4a', size: 1024 }),
      ).toEqual({ ok: true, contentType: 'audio/mp4' });
      expect(
        validateAudioFile({ name: 'clip.wav', type: 'audio/wav', size: 1024 }),
      ).toEqual({ ok: true, contentType: 'audio/wav' });
      expect(
        validateAudioFile({ name: 'clip.mp3', type: 'audio/mpeg', size: 1024 }),
      ).toEqual({ ok: true, contentType: 'audio/mpeg' });
    });

    it('rejects files exceeding 10 MB', () => {
      expect(
        validateAudioFile({
          name: 'huge.webm',
          type: 'audio/webm',
          size: AUDIO_MAX_BYTES + 1,
        }),
      ).toEqual({ ok: false, reason: 'too_large' });
    });

    it('rejects disallowed extensions such as .exe and .svg', () => {
      expect(
        validateAudioFile({
          name: 'malware.exe',
          type: 'application/octet-stream',
          size: 2048,
        }),
      ).toEqual({ ok: false, reason: 'invalid_type' });
      expect(
        validateAudioFile({
          name: 'vector.svg',
          type: 'image/svg+xml',
          size: 2048,
        }),
      ).toEqual({ ok: false, reason: 'invalid_type' });
    });
  });

  describe('Western-digit formatters', () => {
    it('formats durations as MM:SS using Western digits', () => {
      expect(formatDurationMmSs(0)).toBe('00:00');
      expect(formatDurationMmSs(27_500)).toBe('00:27');
      expect(formatDurationMmSs(60_000)).toBe('01:00');
    });

    it('formats byte sizes in KB using Western digits', () => {
      expect(formatBytesKb(512)).toBe('1');
      expect(formatBytesKb(245_760)).toBe('240');
    });
  });

  describe('compressAndStripExif', () => {
    const originalCreateImageBitmap = globalThis.createImageBitmap;

    afterEach(() => {
      if (originalCreateImageBitmap === undefined) {
        delete (globalThis as { createImageBitmap?: unknown }).createImageBitmap;
      } else {
        globalThis.createImageBitmap = originalCreateImageBitmap;
      }
    });

    function stubCanvasEncode(
      encoder: (mime: string, quality: number) => Blob | null,
      dims: { width: number; height: number } = { width: 4000, height: 3000 },
    ) {
      const close = vi.fn();
      const drawImage = vi.fn();
      const toBlob = vi.fn(
        (cb: BlobCallback, mime = 'image/png', quality = 0.92) => {
          cb(encoder(mime, quality));
        },
      );

      globalThis.createImageBitmap = vi.fn().mockResolvedValue({
        width: dims.width,
        height: dims.height,
        close,
      } as unknown as ImageBitmap);

      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
        drawImage,
      } as unknown as CanvasRenderingContext2D);
      vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
        toBlob as unknown as HTMLCanvasElement['toBlob'],
      );

      return { close, drawImage, toBlob };
    }

    it('preserves 1.5 MB target, 1600px max edge, and 5 MB hard upload constants', () => {
      expect(PHOTO_TARGET_BYTES).toBe(1_500_000);
      expect(PHOTO_MAX_EDGE_PX).toBe(1600);
      expect(PHOTO_MAX_BYTES).toBe(5 * 1024 * 1024);
    });

    it('resizes to 1600px max edge and steps quality down until <= 1.5 MB target', async () => {
      const { close, drawImage, toBlob } = stubCanvasEncode((mime, quality) => {
        if (mime === 'image/webp') {
          if (quality >= 0.85) return new Blob([new Uint8Array(2_200_000)], { type: mime });
          if (quality >= 0.72) return new Blob([new Uint8Array(1_650_000)], { type: mime });
          return new Blob([new Uint8Array(1_200_000)], { type: mime });
        }
        return new Blob([new Uint8Array(1_100_000)], { type: mime });
      });

      const input = new File([new Uint8Array(6_000_000)], 'pothole.jpg', {
        type: 'image/jpeg',
      });
      const result = await compressAndStripExif(input);

      expect(result.width).toBe(1600);
      expect(result.height).toBe(1200);
      expect(result.contentType).toBe('image/webp');
      expect(result.compressedBytes).toBe(1_200_000);
      expect(result.compressedBytes).toBeLessThanOrEqual(PHOTO_TARGET_BYTES);
      expect(result.file.name).toBe('pothole.webp');
      expect(result.exifStripped).toBe(true);
      expect(drawImage).toHaveBeenCalledTimes(1);
      expect(close).toHaveBeenCalledTimes(1);
      // Stops as soon as quality 0.6 meets the <= 1.5 MB target.
      expect(toBlob).toHaveBeenCalledTimes(3);
    });

    it('falls back to image/jpeg when webp encoding returns image/png', async () => {
      stubCanvasEncode((mime, quality) => {
        if (mime === 'image/webp') {
          return new Blob([new Uint8Array(900_000)], { type: 'image/png' });
        }
        if (quality >= 0.85) {
          return new Blob([new Uint8Array(1_350_000)], { type: 'image/jpeg' });
        }
        return new Blob([new Uint8Array(900_000)], { type: 'image/jpeg' });
      });

      const input = new File([new Uint8Array(2_000_000)], 'drain.png', {
        type: 'image/png',
      });
      const result = await compressAndStripExif(input);

      expect(result.contentType).toBe('image/jpeg');
      expect(result.file.name).toBe('drain.jpg');
      expect(result.compressedBytes).toBeLessThanOrEqual(PHOTO_TARGET_BYTES);
    });

    it('keeps smallest blob between 1.5 MB target and 5 MB hard limit', async () => {
      stubCanvasEncode((mime, quality) => {
        if (mime === 'image/webp') {
          const size = quality <= 0.5 ? 1_900_000 : 2_600_000;
          return new Blob([new Uint8Array(size)], { type: mime });
        }
        return new Blob([new Uint8Array(2_300_000)], { type: mime });
      });

      const input = new File([new Uint8Array(7_000_000)], 'garbage.jpg', {
        type: 'image/jpeg',
      });
      const result = await compressAndStripExif(input);

      expect(result.contentType).toBe('image/webp');
      expect(result.compressedBytes).toBe(1_900_000);
      expect(result.compressedBytes).toBeGreaterThan(PHOTO_TARGET_BYTES);
      expect(result.compressedBytes).toBeLessThanOrEqual(PHOTO_MAX_BYTES);
    });

    it('throws PHOTO_TOO_LARGE when every encoding exceeds the 5 MB hard limit', async () => {
      stubCanvasEncode(
        (mime) => new Blob([new Uint8Array(PHOTO_MAX_BYTES + 1)], { type: mime }),
      );

      const input = new File([new Uint8Array(PHOTO_MAX_BYTES + 1024)], 'raw.jpg', {
        type: 'image/jpeg',
      });

      await expect(compressAndStripExif(input)).rejects.toThrow('PHOTO_TOO_LARGE');
    });
  });
});
