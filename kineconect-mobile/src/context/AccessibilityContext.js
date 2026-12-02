import * as Speech from 'expo-speech';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { cacheGet, cacheSet } from '../services/offline';

const STORAGE_A11Y_MOBILE = 'kc_mobile_a11y_v1';

const DEFAULT_PREFS = {
  fontScale: 1, // 1 | 1.15 | 1.28
  highContrast: false,
  largeTargets: false,
  reduceMotion: false,
  visualSupport: true,
  voiceReading: false,
};

const AccessibilityContext = createContext({
  prefs: DEFAULT_PREFS,
  panelVisible: false,
  openPanel: () => {},
  closePanel: () => {},
  updatePref: () => {},
  applyPreset: () => {},
  resetPrefs: () => {},
  speakText: () => {},
  stopSpeaking: () => {},
  fs: (size) => size,
});

export function AccessibilityProvider({ children }) {
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [panelVisible, setPanelVisible] = useState(false);

  useEffect(() => {
    cacheGet(STORAGE_A11Y_MOBILE).then((saved) => {
      if (saved && typeof saved === 'object') {
        setPrefs({ ...DEFAULT_PREFS, ...saved });
      }
    });
  }, []);

  const stopSpeaking = useCallback(() => {
    try {
      Speech.stop();
    } catch {
      // Ignora si no hay locución activa
    }
  }, []);

  const speakText = useCallback(
    (text, { force = false } = {}) => {
      if (!force && !prefs.voiceReading) return;
      const limpio = String(text ?? '').replace(/\s+/g, ' ').trim();
      if (!limpio) return;
      try {
        Speech.stop();
        Speech.speak(limpio.slice(0, 900), {
          language: 'es-ES',
          rate: 0.95,
          pitch: 1.0,
          onError: () => {
            Speech.speak(limpio.slice(0, 900), { rate: 0.95 });
          },
        });
      } catch {
        // Ignora errores de motor TTS en emulador
      }
    },
    [prefs.voiceReading],
  );

  const persist = useCallback(
    (next) => {
      setPrefs(next);
      cacheSet(STORAGE_A11Y_MOBILE, next);
      if (!next.voiceReading) {
        stopSpeaking();
      }
    },
    [stopSpeaking],
  );

  const updatePref = useCallback(
    (key, value) => {
      const next = { ...prefs, [key]: value };
      persist(next);
      if (key === 'voiceReading' && value) {
        speakText('Lectura por voz activada. Te iré guiando por voz en la aplicación.', { force: true });
      }
    },
    [prefs, persist, speakText],
  );

  const applyPreset = useCallback(
    (preset) => {
      if (preset === 'adulto_mayor') {
        persist({
          fontScale: 1.18,
          highContrast: true,
          largeTargets: true,
          reduceMotion: false,
          visualSupport: true,
          voiceReading: true,
        });
        speakText('Perfil Adulto Mayor y Voz activado: letra ampliada, alto contraste, botones grandes y lectura por voz.', {
          force: true,
        });
      } else if (preset === 'voz_ceguera') {
        persist({
          fontScale: 1.28,
          highContrast: true,
          largeTargets: true,
          reduceMotion: true,
          visualSupport: true,
          voiceReading: true,
        });
        speakText('Modo Voz y Baja Visión activado.', { force: true });
      } else if (preset === 'motricidad') {
        persist({
          fontScale: 1.08,
          highContrast: true,
          largeTargets: true,
          reduceMotion: true,
          visualSupport: true,
          voiceReading: prefs.voiceReading,
        });
      } else if (preset === 'auditivo') {
        persist({
          fontScale: 1.15,
          highContrast: false,
          largeTargets: false,
          reduceMotion: false,
          visualSupport: true,
          voiceReading: false,
        });
      } else {
        persist(DEFAULT_PREFS);
      }
    },
    [persist, prefs.voiceReading, speakText],
  );

  const resetPrefs = useCallback(() => {
    stopSpeaking();
    persist(DEFAULT_PREFS);
  }, [persist, stopSpeaking]);

  const openPanel = useCallback(() => {
    setPanelVisible(true);
    if (prefs.voiceReading) {
      speakText('Panel de comodidad y accesibilidad. Puedes activar perfiles rápidos, tamaño de letra o lectura por voz.', {
        force: true,
      });
    }
  }, [prefs.voiceReading, speakText]);

  const closePanel = useCallback(() => setPanelVisible(false), []);
  const fs = useCallback((baseSize) => Math.round(baseSize * (prefs.fontScale || 1)), [prefs.fontScale]);

  return (
    <AccessibilityContext.Provider
      value={{
        prefs,
        panelVisible,
        openPanel,
        closePanel,
        updatePref,
        applyPreset,
        resetPrefs,
        speakText,
        stopSpeaking,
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