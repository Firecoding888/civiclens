import { describe, expect, it } from 'vitest';
import {
  computeTargetDimensions,
  formatBytesKb,
  formatDurationMmSs,
  pickSupportedAudioMime,
  validateAudioFile,
} from '@/components/report/media-utils';
import { AUDIO_MAX_BYTES } from '@/core/domain/report-intake';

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
});
