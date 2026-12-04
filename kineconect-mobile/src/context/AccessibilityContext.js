import * as Speech from 'expo-speech';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { cacheGet, cacheSet } from '../services/offline';

const STORAGE_A11Y_MOBILE = 'kc_mobile_a11y_v2';

export const PERFILES_VOZ_MOBILE = [
  {
    id: 'perfil:estandar',
    nombre: 'Voz Clínica Estándar (Equilibrada)',
    rate: 0.96,
    pitch: 1.0,
  },
  {
    id: 'perfil:pausada',
    nombre: 'Voz Pausada / Adulto Mayor (Lenta)',
    rate: 0.80,
    pitch: 0.95,
  },
  {
    id: 'perfil:aguda',
    nombre: 'Voz Aguda / Clara (Tono alto)',
    rate: 1.0,
    pitch: 1.18,
  },
  {
    id: 'perfil:grave',
    nombre: 'Voz Grave / Serena (Tono bajo)',
    rate: 0.94,
    pitch: 0.80,
  },
];

const DEFAULT_PREFS = {
  fontScale: 1, // 1 | 1.15 | 1.28
  highContrast: false,
  largeTargets: false,
  reduceMotion: false,
  visualSupport: false,
  voiceGuidance: false,
  voiceId: 'perfil:estandar',
};

const AccessibilityContext = createContext({
  prefs: DEFAULT_PREFS,
  panelVisible: false,
  captionText: '',
  isSpeaking: false,
  systemVoices: [],
  openPanel: () => {},
  closePanel: () => {},
  updatePref: () => {},
  applyPreset: () => {},
  resetPrefs: () => {},
  speak: () => {},
  stopSpeech: () => {},
  clearCaption: () => {},
  fs: (size) => size,
});

export function AccessibilityProvider({ children }) {
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [panelVisible, setPanelVisible] = useState(false);
  const [captionText, setCaptionText] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [systemVoices, setSystemVoices] = useState([]);
  const captionTimerRef = useRef(null);

  const clearCaption = useCallback(() => {
    if (captionTimerRef.current) {
      clearTimeout(captionTimerRef.current);
      captionTimerRef.current = null;
    }
    setCaptionText('');
  }, []);

  const stopSpeech = useCallback(() => {
    try {
      Speech.stop();
    } catch {
      // Ignorar si no estaba hablando
    }
    setIsSpeaking(false);
    clearCaption();
  }, [clearCaption]);

  useEffect(() => {
    cacheGet(STORAGE_A11Y_MOBILE).then((saved) => {
      if (saved && typeof saved === 'object') {
        setPrefs({ ...DEFAULT_PREFS, ...saved });
      }
    });

    if (typeof Speech.getAvailableVoicesAsync === 'function') {
      Speech.getAvailableVoicesAsync()
        .then((voices) => {
          const all = Array.isArray(voices) ? voices : [];
          const esVoices = all.filter((v) => /^es(-|_)?/i.test(v.language || ''));
          setSystemVoices(esVoices.length > 0 ? esVoices : all.slice(0, 8));
        })
        .catch(() => setSystemVoices([]));
    }

    return () => {
      try {
        Speech.stop();
      } catch {
        // Cleanup
      }
      if (captionTimerRef.current) clearTimeout(captionTimerRef.current);
    };
  }, []);

  const persist = useCallback(
    (next) => {
      setPrefs(next);
      cacheSet(STORAGE_A11Y_MOBILE, next);
      if (!next.visualSupport) clearCaption();
      if (!next.voiceGuidance) {
        try {
          Speech.stop();
        } catch {
          // Ignorar
        }
        setIsSpeaking(false);
      }
    },
    [clearCaption],
  );

  const updatePref = useCallback(
    (key, value) => {
      persist({ ...prefs, [key]: value });
    },
    [prefs, persist],
  );

  const speak = useCallback(
    (text, options = {}) => {
      const clean = String(text ?? '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!clean) return;

      const forceSpeak = Boolean(options.force);
      const activeVoiceId = options.voiceId || prefs.voiceId || 'perfil:estandar';
      if (!prefs.voiceGuidance && !forceSpeak && !prefs.visualSupport) return;

      if (captionTimerRef.current) {
        clearTimeout(captionTimerRef.current);
        captionTimerRef.current = null;
      }

      if (prefs.visualSupport) {
        setCaptionText(clean);
      } else {
        setCaptionText('');
      }

      if (!prefs.voiceGuidance && !forceSpeak) {
        captionTimerRef.current = setTimeout(() => setCaptionText(''), 2400);
        return;
      }

      const perfil = PERFILES_VOZ_MOBILE.find((p) => p.id === activeVoiceId);
      const speechOpts = {
        language: 'es-CL',
        rate: perfil ? perfil.rate : 0.96,
        pitch: perfil ? perfil.pitch : 1.0,
        onDone: () => {
          setIsSpeaking(false);
          captionTimerRef.current = setTimeout(() => setCaptionText(''), 1400);
        },
        onStopped: () => {
          setIsSpeaking(false);
          setCaptionText('');
        },
        onError: () => {
          setIsSpeaking(false);
          setCaptionText('');
        },
      };

      if (!perfil && activeVoiceId) {
        speechOpts.voice = activeVoiceId;
      }

      try {
        Speech.stop();
        setIsSpeaking(true);
        Speech.speak(clean, speechOpts);
      } catch {
        setIsSpeaking(false);
        setCaptionText('');
      }
    },
    [prefs.visualSupport, prefs.voiceGuidance, prefs.voiceId],
  );

  const applyPreset = useCallback(
    (preset) => {
      stopSpeech();
      if (preset === 'adulto_mayor') {
        persist({
          ...DEFAULT_PREFS,
          fontScale: 1.18,
          highContrast: true,
          largeTargets: true,
          voiceGuidance: true,
          voiceId: 'perfil:pausada',
        });
      } else if (preset === 'motricidad') {
        persist({
          ...DEFAULT_PREFS,
          fontScale: 1.08,
          highContrast: true,
          largeTargets: true,
          reduceMotion: true,
        });
      } else if (preset === 'auditivo') {
        persist({
          ...DEFAULT_PREFS,
          fontScale: 1.15,
          visualSupport: true,
        });
      } else if (preset === 'solo_voz') {
        persist({
          ...DEFAULT_PREFS,
          voiceGuidance: true,
        });
      } else {
        persist(DEFAULT_PREFS);
      }
    },
    [persist, stopSpeech],
  );

  const resetPrefs = useCallback(() => {
    stopSpeech();
    persist(DEFAULT_PREFS);
  }, [persist, stopSpeech]);

  const openPanel = useCallback(() => setPanelVisible(true), []);
  const closePanel = useCallback(() => setPanelVisible(false), []);
  const fs = useCallback((baseSize) => Math.round(baseSize * (prefs.fontScale || 1)), [prefs.fontScale]);

  return (
    <AccessibilityContext.Provider
      value={{
        prefs,
        panelVisible,
        captionText,
        isSpeaking,
        systemVoices,
        openPanel,
        closePanel,
        updatePref,
        applyPreset,
        resetPrefs,
        speak,
        stopSpeech,
        clearCaption,
        fs,
      }}
    >
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  return useContext(AccessibilityContext);
}