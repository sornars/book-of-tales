import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { clampSpeechRate, pickPreferredVoice } from '../lib/speech';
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

const MAX_BLOB_CACHE = 15;

function makeBlobCacheKey(sourceId: string, fullText: string): string {
  return `${sourceId}:${fullText.length}:${fullText.slice(0, 32)}:${fullText.slice(-32)}`;
}

function sortVoices(rawVoices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  return [...rawVoices].sort((a, b) => {
    const aEn = a.lang.toLowerCase().startsWith('en') ? 0 : 1;
    const bEn = b.lang.toLowerCase().startsWith('en') ? 0 : 1;
    if (aEn !== bEn) return aEn - bEn;
    return a.name.localeCompare(b.name);
  });
}

/**
 * Provides unified Read-Aloud playback: lazily fetches & caches Gemini TTS audio from `/api/audio`
 * when Domain Sync is connected and online, falling back seamlessly to device Web Speech API.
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
  const currentBlobUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const blobCacheRef = useRef<Map<string, Blob>>(new Map());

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
    (sourceId: string, cleanChunks: string[], mySession: number) => {
      if (!deviceSpeechSupported || sessionRef.current !== mySession) {
        return;
      }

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
        if (index >= cleanChunks.length) {
          utteranceRef.current = null;
          setStatus('idle');
          setActiveSourceId(null);
          setActiveEngine(null);
          return;
        }

        const utterance = new SpeechSynthesisUtterance(cleanChunks[index]);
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

  const playBlobWithAudio = useCallback(
    async (
      sourceId: string,
      blob: Blob,
      mySession: number,
      cleanChunks: string[],
    ) => {
      if (sessionRef.current !== mySession) return;

      if (!audioRef.current) {
        audioRef.current = new Audio();
      }
      const audio = audioRef.current;
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      revokeBlobUrl();

      const objectUrl = URL.createObjectURL(blob);
      currentBlobUrlRef.current = objectUrl;
      audio.src = objectUrl;
      audio.playbackRate = rateRef.current;

      audio.onended = () => {
        if (sessionRef.current !== mySession) return;
        revokeBlobUrl();
        setStatus('idle');
        setActiveSourceId(null);
        setActiveEngine(null);
      };

      audio.onerror = () => {
        if (sessionRef.current !== mySession) return;
        revokeBlobUrl();
        if (deviceSpeechSupported) {
          speakWithDeviceVoice(sourceId, cleanChunks, mySession);
        } else {
          setErrorMessage('Could not play cloud narration audio.');
          setStatus('idle');
          setActiveSourceId(null);
          setActiveEngine(null);
        }
      };

      setActiveSourceId(sourceId);
      setActiveEngine('cloud');
      setStatus('speaking');

      try {
        await audio.play();
      } catch {
        if (sessionRef.current !== mySession) return;
        revokeBlobUrl();
        if (deviceSpeechSupported) {
          speakWithDeviceVoice(sourceId, cleanChunks, mySession);
        } else {
          setErrorMessage('Audio playback was blocked by the browser.');
          setStatus('idle');
          setActiveSourceId(null);
          setActiveEngine(null);
        }
      }
    },
    [deviceSpeechSupported, revokeBlobUrl, speakWithDeviceVoice],
  );

  const speak = useCallback(
    (sourceId: string, chunks: string[]) => {
      if (!supported) return;

      const cleanChunks = chunks.map((c) => c.trim()).filter(Boolean);
      stop();
      setErrorMessage(null);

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

      const fullText = cleanChunks.join('\n\n');
      const cacheKey = makeBlobCacheKey(sourceId, fullText);
      const cachedBlob = blobCacheRef.current.get(cacheKey);
      if (cachedBlob) {
        void playBlobWithAudio(sourceId, cachedBlob, mySession, cleanChunks);
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;

      setActiveSourceId(sourceId);
      setActiveEngine('cloud');
      setStatus('loading');

      void (async () => {
        try {
          const res = await fetch('/api/audio', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${trimmedKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              clipId: sourceId,
              text: fullText,
            }),
            signal: controller.signal,
            cache: 'no-store',
          });

          if (sessionRef.current !== mySession) return;

          const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
          if (!res.ok || !contentType.includes('audio/')) {
            throw new Error(`Cloud TTS returned HTTP ${res.status}`);
          }

          const blob = await res.blob();
          if (sessionRef.current !== mySession) return;

          if (blobCacheRef.current.size >= MAX_BLOB_CACHE) {
            const oldestKey = blobCacheRef.current.keys().next().value;
            if (oldestKey !== undefined) {
              blobCacheRef.current.delete(oldestKey);
            }
          }
          blobCacheRef.current.set(cacheKey, blob);

          await playBlobWithAudio(sourceId, blob, mySession, cleanChunks);
        } catch (err) {
          if (sessionRef.current !== mySession) return;
          if (err instanceof DOMException && err.name === 'AbortError') return;

          if (deviceSpeechSupported) {
            speakWithDeviceVoice(sourceId, cleanChunks, mySession);
          } else {
            setErrorMessage(
              err instanceof Error ? err.message : 'Cloud narration unavailable.',
            );
            setStatus('idle');
            setActiveSourceId(null);
            setActiveEngine(null);
          }
        }
      })();
    },
    [
      audioApiSupported,
      deviceSpeechSupported,
      engine,
      playBlobWithAudio,
      speakWithDeviceVoice,
      stop,
      supported,
      syncKey,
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
      audioRef.current.playbackRate = rateRef.current;
      void audioRef.current.play().catch(() => {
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
