import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clampSpeechRate,
  pickPreferredVoice,
  splitIntoSpeechChunks,
} from '../lib/speech';
import { useLocalStorage } from './useLocalStorage';

export type SpeechStatus = 'idle' | 'loading' | 'speaking' | 'paused';
export type SpeechEnginePreference = 'auto' | 'device';
export type ActiveSpeechEngine = 'cloud' | 'device' | null;

export interface UseSpeechReaderOptions {
  storagePrefix: string;
  syncKey: string;
  resetKey: string;
}

export interface SpeechReaderState {
  supported: boolean;
  deviceSpeechSupported: boolean;
  cloudConnected: boolean;
  enabled: boolean;
  setEnabled: (val: boolean) => void;
  engine: SpeechEnginePreference;
  setEngine: (eng: SpeechEnginePreference) => void;
  activeEngine: ActiveSpeechEngine;
  status: SpeechStatus;
  activeSourceId: string | null;
  errorMessage: string | null;
  rate: number;
  setRate: (rate: number) => void;
  voiceUri: string;
  setVoiceUri: (uri: string) => void;
  voices: SpeechSynthesisVoice[];
  speak: (sourceId: string, chunks: string[]) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  toggleSpeak: (sourceId: string, chunks: string[]) => void;
}

const MAX_BLOB_CACHE = 40;
const DEVICE_CHUNK_MAX_CHARS = 220;
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';

function makeBlobCacheKey(clipId: string, chunkText: string): string {
  return `${clipId}:${chunkText.length}:${chunkText.slice(0, 32)}:${chunkText.slice(-32)}`;
}

function sortVoices(rawVoices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  return [...rawVoices].sort((a, b) => {
    const aEn = a.lang.toLowerCase().startsWith('en') ? 0 : 1;
    const bEn = b.lang.toLowerCase().startsWith('en') ? 0 : 1;
    if (aEn !== bEn) return aEn - bEn;
    return a.name.localeCompare(b.name);
  });
}

function toDeviceSpeechChunks(chunks: string[]): string[] {
  return chunks.flatMap((c) => splitIntoSpeechChunks(c, DEVICE_CHUNK_MAX_CHARS));
}

/**
 * Provides unified Read-Aloud playback: streams per-paragraph Gemini TTS WAV clips
 * from `/api/audio` with next-chunk background prefetch and synchronous mobile audio unlock,
 * falling back seamlessly to device Web Speech API when offline or unavailable.
 */
export function useSpeechReader({
  storagePrefix,
  syncKey,
  resetKey,
}: UseSpeechReaderOptions): SpeechReaderState {
  const deviceSpeechSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const audioApiSupported =
    typeof window !== 'undefined' &&
    typeof Audio !== 'undefined' &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function';

  const cloudConnected = syncKey.trim().length > 0;
  const supported = deviceSpeechSupported || (audioApiSupported && cloudConnected);

  const [enabled, setEnabledState] = useLocalStorage<boolean>(
    `${storagePrefix}tts-enabled`,
    true,
  );
  const [engine, setEngineState] = useLocalStorage<SpeechEnginePreference>(
    `${storagePrefix}tts-engine`,
    'auto',
  );
  const [rawRate, setRawRate] = useLocalStorage<number>(
    `${storagePrefix}tts-rate`,
    1,
  );
  const [voiceUri, setVoiceUri] = useLocalStorage<string>(
    `${storagePrefix}tts-voice`,
    '',
  );

  const rate = clampSpeechRate(rawRate);

  const [status, setStatus] = useState<SpeechStatus>('idle');
  const [activeSourceId, setActiveSourceId] = useState<string | null>(null);
  const [activeEngine, setActiveEngine] = useState<ActiveSpeechEngine>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const sessionRef = useRef(0);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlockedRef = useRef(false);
  const currentBlobUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const blobCacheRef = useRef<Map<string, Blob>>(new Map());
  const prefetchMapRef = useRef<Map<number, Promise<Blob>>>(new Map());

  const rateRef = useRef(rate);
  rateRef.current = rate;
  const voiceUriRef = useRef(voiceUri);
  voiceUriRef.current = voiceUri;
  const voicesRef = useRef(voices);
  voicesRef.current = voices;
  const activeEngineRef = useRef<ActiveSpeechEngine>(activeEngine);
  activeEngineRef.current = activeEngine;
  const statusRef = useRef<SpeechStatus>(status);
  statusRef.current = status;
  const activeSourceIdRef = useRef<string | null>(activeSourceId);
  activeSourceIdRef.current = activeSourceId;

  useEffect(() => {
    if (!deviceSpeechSupported) return;

    const refreshVoices = () => {
      try {
        setVoices(sortVoices(window.speechSynthesis.getVoices()));
      } catch {
        setVoices([]);
      }
    };

    refreshVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoices);
    };
  }, [deviceSpeechSupported]);

  const revokeBlobUrl = useCallback(() => {
    if (currentBlobUrlRef.current) {
      URL.revokeObjectURL(currentBlobUrlRef.current);
      currentBlobUrlRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    sessionRef.current += 1;

    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    prefetchMapRef.current.clear();

    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
    revokeBlobUrl();

    if (deviceSpeechSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancellation errors on torn-down synthesis handles
      }
    }
    utteranceRef.current = null;

    setStatus('idle');
    setActiveSourceId(null);
    setActiveEngine(null);
    setErrorMessage(null);
  }, [deviceSpeechSupported, revokeBlobUrl]);

  // Auto-stop narration on entry navigation
  useEffect(() => {
    stop();
  }, [resetKey, stop]);

  // Clean up audio & object URLs on unmount
  useEffect(() => {
    return () => {
      sessionRef.current += 1;
      abortRef.current?.abort();
      prefetchMapRef.current.clear();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
      }
      if (currentBlobUrlRef.current) {
        URL.revokeObjectURL(currentBlobUrlRef.current);
        currentBlobUrlRef.current = null;
      }
      if (deviceSpeechSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore
        }
      }
    };
  }, [deviceSpeechSupported]);

  // Apply live playback rate updates during active cloud audio playback
  useEffect(() => {
    if (audioRef.current && activeEngine === 'cloud') {
      audioRef.current.playbackRate = rate;
    }
  }, [activeEngine, rate]);

  const setRate = useCallback(
    (nextRate: number) => {
      setRawRate(clampSpeechRate(nextRate));
    },
    [setRawRate],
  );

  const setEnabled = useCallback(
    (nextEnabled: boolean) => {
      setEnabledState(nextEnabled);
      if (!nextEnabled) {
        stop();
      }
    },
    [setEnabledState, stop],
  );

  const setEngine = useCallback(
    (nextEngine: SpeechEnginePreference) => {
      setEngineState(nextEngine);
    },
    [setEngineState],
  );

  const speakWithDeviceVoice = useCallback(
    (sourceId: string, rawChunks: string[], mySession: number) => {
      if (!deviceSpeechSupported || sessionRef.current !== mySession) {
        return;
      }

      const deviceChunks = toDeviceSpeechChunks(rawChunks);
      if (deviceChunks.length === 0) {
        setStatus('idle');
        setActiveSourceId(null);
        setActiveEngine(null);
        return;
      }

      setErrorMessage(null);
      setActiveSourceId(sourceId);
      setActiveEngine('device');
      setStatus('speaking');

      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }

      let index = 0;
      const playNextChunk = () => {
        if (sessionRef.current !== mySession) {
          return;
        }
        if (index >= deviceChunks.length) {
          utteranceRef.current = null;
          setStatus('idle');
          setActiveSourceId(null);
          setActiveEngine(null);
          return;
        }

        const utterance = new SpeechSynthesisUtterance(deviceChunks[index]);
        utterance.rate = rateRef.current;
        const chosen = pickPreferredVoice(voicesRef.current, voiceUriRef.current);
        if (chosen) {
          utterance.voice = chosen;
        }

        utterance.onend = () => {
          if (sessionRef.current !== mySession) return;
          index += 1;
          playNextChunk();
        };

        utterance.onerror = () => {
          if (sessionRef.current !== mySession) return;
          utteranceRef.current = null;
          setStatus('idle');
          setActiveSourceId(null);
          setActiveEngine(null);
        };

        utteranceRef.current = utterance;
        window.speechSynthesis.speak(utterance);
      };

      playNextChunk();
    },
    [deviceSpeechSupported],
  );

  const unlockAudioElement = useCallback((audio: HTMLAudioElement) => {
    if (audioUnlockedRef.current) return;
    try {
      audio.muted = true;
      audio.src = SILENT_WAV_DATA_URI;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (audio.src === SILENT_WAV_DATA_URI) {
              audio.pause();
            }
            audio.muted = false;
            audioUnlockedRef.current = true;
          })
          .catch(() => {
            audio.muted = false;
          });
      } else {
        audio.muted = false;
        audioUnlockedRef.current = true;
      }
    } catch {
      audio.muted = false;
    }
  }, []);

  const speak = useCallback(
    (sourceId: string, chunks: string[]) => {
      if (!supported) return;

      const cleanChunks = chunks.map((c) => c.trim()).filter(Boolean);
      stop();

      if (cleanChunks.length === 0) {
        return;
      }

      sessionRef.current += 1;
      const mySession = sessionRef.current;
      const trimmedKey = syncKey.trim();
      const canTryCloud =
        engine === 'auto' &&
        audioApiSupported &&
        trimmedKey.length > 0 &&
        (typeof navigator === 'undefined' || navigator.onLine !== false);

      if (!canTryCloud) {
        if (deviceSpeechSupported) {
          speakWithDeviceVoice(sourceId, cleanChunks, mySession);
        }
        return;
      }

      if (!audioRef.current) {
        audioRef.current = new Audio();
      }
      const audio = audioRef.current;

      const controller = new AbortController();
      abortRef.current = controller;

      const firstClipId = `${sourceId}:c0`;
      const firstCached = blobCacheRef.current.get(
        makeBlobCacheKey(firstClipId, cleanChunks[0]),
      );
      if (!firstCached) {
        unlockAudioElement(audio);
      }

      const fetchChunkBlob = (index: number): Promise<Blob> => {
        const clipId = `${sourceId}:c${index}`;
        const chunkText = cleanChunks[index];
        const cacheKey = makeBlobCacheKey(clipId, chunkText);
        const cached = blobCacheRef.current.get(cacheKey);
        if (cached) {
          return Promise.resolve(cached);
        }

        const existing = prefetchMapRef.current.get(index);
        if (existing) {
          return existing;
        }

        const promise = (async () => {
          const res = await fetch('/api/audio', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${trimmedKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              clipId,
              text: chunkText,
            }),
            signal: controller.signal,
            cache: 'no-store',
          });

          const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
          if (!res.ok || !contentType.includes('audio/')) {
            throw new Error(`Cloud TTS returned HTTP ${res.status}`);
          }

          const blob = await res.blob();
          if (blobCacheRef.current.size >= MAX_BLOB_CACHE) {
            const oldestKey = blobCacheRef.current.keys().next().value;
            if (oldestKey !== undefined) {
              blobCacheRef.current.delete(oldestKey);
            }
          }
          blobCacheRef.current.set(cacheKey, blob);
          return blob;
        })().finally(() => {
          if (sessionRef.current === mySession) {
            prefetchMapRef.current.delete(index);
          }
        });

        prefetchMapRef.current.set(index, promise);
        return promise;
      };

      const playCloudChunk = async (index: number): Promise<void> => {
        if (sessionRef.current !== mySession) return;

        if (index >= cleanChunks.length) {
          revokeBlobUrl();
          setStatus('idle');
          setActiveSourceId(null);
          setActiveEngine(null);
          return;
        }

        const clipId = `${sourceId}:c${index}`;
        const chunkText = cleanChunks[index];
        const cached = blobCacheRef.current.get(makeBlobCacheKey(clipId, chunkText));

        setActiveSourceId(sourceId);
        setActiveEngine('cloud');
        if (!cached) {
          setStatus('loading');
        }

        let blob: Blob;
        try {
          blob = cached ?? (await fetchChunkBlob(index));
        } catch (err) {
          if (sessionRef.current !== mySession) return;
          if (err instanceof DOMException && err.name === 'AbortError') return;

          if (deviceSpeechSupported) {
            speakWithDeviceVoice(sourceId, cleanChunks.slice(index), mySession);
          } else {
            setErrorMessage(
              err instanceof Error ? err.message : 'Cloud narration unavailable.',
            );
            setStatus('idle');
            setActiveSourceId(null);
            setActiveEngine(null);
          }
          return;
        }

        if (sessionRef.current !== mySession) return;

        if (index + 1 < cleanChunks.length) {
          void fetchChunkBlob(index + 1).catch(() => undefined);
        }

        audio.onended = null;
        audio.onerror = null;
        audio.pause();
        audio.muted = false;
        revokeBlobUrl();

        const objectUrl = URL.createObjectURL(blob);
        currentBlobUrlRef.current = objectUrl;
        audio.src = objectUrl;
        audio.playbackRate = rateRef.current;

        audio.onended = () => {
          if (sessionRef.current !== mySession) return;
          revokeBlobUrl();
          void playCloudChunk(index + 1);
        };

        audio.onerror = () => {
          if (sessionRef.current !== mySession) return;
          revokeBlobUrl();
          if (deviceSpeechSupported) {
            speakWithDeviceVoice(sourceId, cleanChunks.slice(index), mySession);
          } else {
            setErrorMessage('Could not play cloud narration audio.');
            setStatus('idle');
            setActiveSourceId(null);
            setActiveEngine(null);
          }
        };

        setStatus('speaking');

        try {
          await audio.play();
          if (sessionRef.current !== mySession) return;
          audioUnlockedRef.current = true;
          setErrorMessage(null);
        } catch (playErr) {
          if (sessionRef.current !== mySession) return;
          if (playErr instanceof DOMException && playErr.name === 'NotAllowedError') {
            setStatus('paused');
            setErrorMessage('Tap Resume to start narration.');
            return;
          }

          revokeBlobUrl();
          if (deviceSpeechSupported) {
            speakWithDeviceVoice(sourceId, cleanChunks.slice(index), mySession);
          } else {
            setErrorMessage('Audio playback was blocked by the browser.');
            setStatus('idle');
            setActiveSourceId(null);
            setActiveEngine(null);
          }
        }
      };

      void playCloudChunk(0);
    },
    [
      audioApiSupported,
      deviceSpeechSupported,
      engine,
      revokeBlobUrl,
      speakWithDeviceVoice,
      stop,
      supported,
      syncKey,
      unlockAudioElement,
    ],
  );

  const pause = useCallback(() => {
    if (statusRef.current !== 'speaking') return;

    if (activeEngineRef.current === 'cloud' && audioRef.current) {
      audioRef.current.pause();
      setStatus('paused');
      return;
    }

    if (activeEngineRef.current === 'device' && deviceSpeechSupported) {
      try {
        window.speechSynthesis.pause();
        setStatus('paused');
      } catch {
        stop();
      }
    }
  }, [deviceSpeechSupported, stop]);

  const resume = useCallback(() => {
    if (statusRef.current !== 'paused') return;

    if (activeEngineRef.current === 'cloud' && audioRef.current) {
      setErrorMessage(null);
      audioRef.current.muted = false;
      audioRef.current.playbackRate = rateRef.current;
      void audioRef.current
        .play()
        .then(() => {
          audioUnlockedRef.current = true;
        })
        .catch(() => {
          stop();
        });
      setStatus('speaking');
      return;
    }

    if (activeEngineRef.current === 'device' && deviceSpeechSupported) {
      try {
        window.speechSynthesis.resume();
        setStatus('speaking');
      } catch {
        stop();
      }
    }
  }, [deviceSpeechSupported, stop]);

  const toggleSpeak = useCallback(
    (sourceId: string, chunks: string[]) => {
      if (activeSourceIdRef.current === sourceId) {
        if (statusRef.current === 'loading') {
          stop();
          return;
        }
        if (statusRef.current === 'speaking') {
          pause();
          return;
        }
        if (statusRef.current === 'paused') {
          resume();
          return;
        }
      }
      speak(sourceId, chunks);
    },
    [pause, resume, speak, stop],
  );

  return useMemo(
    () => ({
      supported,
      deviceSpeechSupported,
      cloudConnected,
      enabled,
      setEnabled,
      engine,
      setEngine,
      activeEngine,
      status,
      activeSourceId,
      errorMessage,
      rate,
      setRate,
      voiceUri,
      setVoiceUri,
      voices,
      speak,
      pause,
      resume,
      stop,
      toggleSpeak,
    }),
    [
      supported,
      deviceSpeechSupported,
      cloudConnected,
      enabled,
      setEnabled,
      engine,
      setEngine,
      activeEngine,
      status,
      activeSourceId,
      errorMessage,
      rate,
      setRate,
      voiceUri,
      setVoiceUri,
      voices,
      speak,
      pause,
      resume,
      stop,
      toggleSpeak,
    ],
  );
}
