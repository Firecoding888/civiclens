'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  AUDIO_MAX_DURATION_MS,
  normalizeMediaMime,
} from '@/core/domain/report-intake';
import {
  pickSupportedAudioMime,
  validateAudioFile,
} from '@/components/report/media-utils';

export interface VoiceRecorderState {
  isSupported: boolean;
  isRecording: boolean;
  durationMs: number;
  audioBlob: Blob | null;
  audioMimeType: string | null;
  previewUrl: string | null;
  error: string | null;
  startRecording: () => Promise<void>;
  stopRecording: () => void;
  clearRecording: () => void;
  setUploadedAudio: (file: File) => { ok: true } | { ok: false; reason: 'invalid_type' | 'too_large' };
}

function subscribeNoop(): () => void {
  return () => {};
}

function getRecorderSupportSnapshot(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return (
    typeof MediaRecorder !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    pickSupportedAudioMime() !== null
  );
}

export function useVoiceRecorder(): VoiceRecorderState {
  const isSupported = useSyncExternalStore(
    subscribeNoop,
    getRecorderSupportSnapshot,
    () => false,
  );

  const [isRecording, setIsRecording] = useState(false);
  const [durationMs, setDurationMs] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioMimeType, setAudioMimeType] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<number | null>(null);
  const maxDurationTimeoutRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const previewUrlRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  const clearTimers = useCallback(() => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (maxDurationTimeoutRef.current !== null) {
      window.clearTimeout(maxDurationTimeoutRef.current);
      maxDurationTimeoutRef.current = null;
    }
  }, []);

  const stopStreamTracks = useCallback(() => {
    const stream = mediaStreamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track teardown errors.
        }
      }
      mediaStreamRef.current = null;
    }
  }, []);

  const revokePreviewUrl = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  const stopRecording = useCallback(() => {
    clearTimers();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // Ignore stop errors if recorder already finalized.
      }
    } else {
      stopStreamTracks();
    }
    if (mountedRef.current) {
      setIsRecording(false);
    }
  }, [clearTimers, stopStreamTracks]);

  const clearRecording = useCallback(() => {
    stopRecording();
    chunksRef.current = [];
    revokePreviewUrl();
    if (mountedRef.current) {
      setAudioBlob(null);
      setAudioMimeType(null);
      setPreviewUrl(null);
      setDurationMs(0);
      setError(null);
    }
  }, [revokePreviewUrl, stopRecording]);

  const startRecording = useCallback(async () => {
    setError(null);

    if (!getRecorderSupportSnapshot()) {
      setError('unsupported');
      return;
    }

    const negotiatedMime = pickSupportedAudioMime();
    if (!negotiatedMime) {
      setError('unsupported');
      return;
    }

    clearTimers();
    stopStreamTracks();
    revokePreviewUrl();
    chunksRef.current = [];

    if (mountedRef.current) {
      setAudioBlob(null);
      setAudioMimeType(null);
      setPreviewUrl(null);
      setDurationMs(0);
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
        return;
      }

      mediaStreamRef.current = stream;
      const recorder = new MediaRecorder(stream, { mimeType: negotiatedMime });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        clearTimers();
        stopStreamTracks();
        if (mountedRef.current) {
          setIsRecording(false);
          setError('recording_failed');
        }
      };

      recorder.onstop = () => {
        clearTimers();
        stopStreamTracks();
        const elapsed = Math.min(
          AUDIO_MAX_DURATION_MS,
          Math.max(0, Date.now() - startedAtRef.current),
        );
        const normalizedMime = normalizeMediaMime(
          recorder.mimeType || negotiatedMime,
        );
        const blob = new Blob(chunksRef.current, { type: normalizedMime });
        chunksRef.current = [];
        mediaRecorderRef.current = null;

        if (!mountedRef.current) {
          return;
        }

        setIsRecording(false);
        setDurationMs(elapsed);

        if (blob.size === 0) {
          setError('recording_failed');
          return;
        }

        const nextUrl = URL.createObjectURL(blob);
        previewUrlRef.current = nextUrl;
        setAudioBlob(blob);
        setAudioMimeType(normalizedMime);
        setPreviewUrl(nextUrl);
      };

      startedAtRef.current = Date.now();
      recorder.start(250);
      setIsRecording(true);

      timerIntervalRef.current = window.setInterval(() => {
        if (!mountedRef.current) return;
        const elapsed = Date.now() - startedAtRef.current;
        setDurationMs(Math.min(AUDIO_MAX_DURATION_MS, Math.max(0, elapsed)));
      }, 250);

      maxDurationTimeoutRef.current = window.setTimeout(() => {
        stopRecording();
      }, AUDIO_MAX_DURATION_MS);
    } catch {
      clearTimers();
      stopStreamTracks();
      if (mountedRef.current) {
        setIsRecording(false);
        setError('permission_denied');
      }
    }
  }, [clearTimers, revokePreviewUrl, stopRecording, stopStreamTracks]);

  const setUploadedAudio = useCallback(
    (file: File): { ok: true } | { ok: false; reason: 'invalid_type' | 'too_large' } => {
      const validation = validateAudioFile(file);
      if (!validation.ok) {
        if (mountedRef.current) {
          setError(validation.reason);
        }
        return validation;
      }

      stopRecording();
      chunksRef.current = [];
      revokePreviewUrl();

      const nextUrl = URL.createObjectURL(file);
      previewUrlRef.current = nextUrl;
      if (mountedRef.current) {
        setAudioBlob(file);
        setAudioMimeType(validation.contentType);
        setPreviewUrl(nextUrl);
        setDurationMs(0);
        setError(null);
      }
      return { ok: true };
    },
    [revokePreviewUrl, stopRecording],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimers();
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.ondataavailable = null;
          recorder.onstop = null;
          recorder.onerror = null;
          recorder.stop();
        } catch {
          // Ignore stop errors during unmount.
        }
      }
      mediaRecorderRef.current = null;
      stopStreamTracks();
      revokePreviewUrl();
    };
  }, [clearTimers, revokePreviewUrl, stopStreamTracks]);

  return {
    isSupported,
    isRecording,
    durationMs,
    audioBlob,
    audioMimeType,
    previewUrl,
    error,
    startRecording,
    stopRecording,
    clearRecording,
    setUploadedAudio,
  };
}
