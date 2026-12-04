import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';
import {
    Modal,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

export const TOUR_STORAGE_KEY = 'kc_tour_visto_v2';

export const PASOS_INICIO_DEFAULT = [
  {
    paso: 1,
    emoji: '♿',
    titulo: 'Tu comodidad primero',
    texto: 'Arriba a la derecha puedes tocar Accesibilidad para agrandar las letras o mejorar el contraste.',
    posicion: 'top',
    flecha: 'up-right',
  },
  {
    paso: 2,
    emoji: '🏋️‍♂️',
    titulo: '¡Toca Iniciar para entrenar!',
    texto: 'Aquí verás tus rutinas preparadas por tu kinesiólogo. Pulsa Iniciar para ver el video y escuchar la guía por voz.',
    posicion: 'middle',
    flecha: 'down',
  },
  {
    paso: 3,
    emoji: '🛡️',
    titulo: 'Tu progreso y seguridad',
    texto: 'Revisa aquí los mensajes de tu kinesiólogo, tu evolución abajo en Progreso y reporta siempre cómo te sentiste.',
    posicion: 'bottom',
    flecha: 'down',
  },
];

export default function OnboardingTourModal({
  autoStart = true,
  visibleManual = false,
  onCloseManual,
  steps = PASOS_INICIO_DEFAULT,
  storageKey = TOUR_STORAGE_KEY,
}) {
  const [visibleAuto, setVisibleAuto] = useState(false);
  const [paso, setPaso] = useState(0);

  const listaPasos = Array.isArray(steps) && steps.length > 0 ? steps : PASOS_INICIO_DEFAULT;

  useEffect(() => {
    if (!autoStart) return;
    let montado = true;
    (async () => {
      try {
        const visto = await AsyncStorage.getItem(storageKey);
        if (!visto && montado) {
          setPaso(0);
          setVisibleAuto(true);
        }
      } catch {
        // Ignorar errores de lectura
      }
    })();
    return () => {
      montado = false;
    };
  }, [autoStart, storageKey]);

  useEffect(() => {
    if (visibleManual) {
      setPaso(0);
    }
  }, [visibleManual]);

  const estaVisible = Boolean(visibleManual || visibleAuto);
  if (!estaVisible) return null;

  const actual = listaPasos[paso] || listaPasos[0];
  const esUltimo = paso === listaPasos.length - 1;

  const cerrarTour = async () => {
    setVisibleAuto(false);
    if (onCloseManual) onCloseManual();
    try {
      Speech.stop();
      await AsyncStorage.setItem(storageKey, '1');
    } catch {
      // Ignorar errores
    }
  };

  const siguiente = () => {
    if (esUltimo) {
      cerrarTour();
    } else {
      setPaso((p) => Math.min(listaPasos.length - 1, p + 1));
    }
  };

  const posStyle =
    actual.posicion === 'top'
      ? { justifyContent: 'flex-start', paddingTop: 92 }
      : actual.posicion === 'bottom'
      ? { justifyContent: 'flex-end', paddingBottom: 105 }
      : { justifyContent: 'center' };

  return (
    <Modal
      visible={estaVisible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={cerrarTour}
    >
      <View style={[styles.overlay, posStyle]}>
        {actual.flecha === 'up-right' && (
          <View style={styles.arrowUpRightWrap} pointerEvents="none">
            <View style={styles.arrowUp} />
          </View>
        )}

        <View
          style={styles.bubbleCard}
          accessible={true}
          accessibilityViewIsModal={true}
        >
          <View style={styles.bubbleTopRow}>
            <View style={styles.pillStep}>
              <Text style={styles.pillStepText}>
                {actual.emoji} Tip {paso + 1} de {listaPasos.length}
              </Text>
            </View>
            <Pressable
              onPress={cerrarTour}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Cerrar consejos rápidos"
              hitSlop={12}
              style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.6 }]}
            >
              <Text style={styles.closeX}>✕</Text>
            </Pressable>
          </View>

          <Text style={styles.bubbleTitle}>{actual.titulo}</Text>
          <Text style={styles.bubbleDesc}>{actual.texto}</Text>

          <View style={styles.dotsRow} accessible={false}>
            {listaPasos.map((_, idx) => (
              <View
                key={idx}
                style={[styles.dot, idx === paso && styles.dotActive]}
              />
            ))}
          </View>

          <View style={styles.bubbleFooter}>
            <Pressable
              onPress={cerrarTour}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Saltar guía"
              style={({ pressed }) => [styles.btnSkip, pressed && { opacity: 0.6 }]}
            >
              <Text style={styles.btnSkipText}>Saltar</Text>
            </Pressable>

            <Pressable
              onPress={siguiente}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={esUltimo ? 'Entendido' : 'Siguiente consejo'}
              style={({ pressed }) => [styles.btnNext, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.btnNextText}>
                {esUltimo ? '¡Entendido! 👍' : 'Siguiente 👉'}
              </Text>
            </Pressable>
          </View>
        </View>

        {actual.flecha === 'down' && (
          <View style={styles.arrowDownWrap} pointerEvents="none">
            <View style={styles.arrowDown} />
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    paddingHorizontal: 18,
  },
  arrowUpRightWrap: {
    alignItems: 'flex-end',
    paddingRight: 42,
    marginBottom: -1,
  },
  arrowUp: {
    width: 0,
    height: 0,
    borderLeftWidth: 12,
    borderRightWidth: 12,
    borderBottomWidth: 14,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#38BDF8',
  },
  arrowDownWrap: {
    alignItems: 'center',
    marginTop: -1,
  },
  arrowDown: {
    width: 0,
    height: 0,
    borderLeftWidth: 12,
    borderRightWidth: 12,
    borderTopWidth: 14,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#38BDF8',
  },
  bubbleCard: {
    backgroundColor: '#0F172A',
    borderRadius: 20,
    padding: 18,
    borderWidth: 2,
    borderColor: '#38BDF8',
    shadowColor: '#38BDF8',
    shadowOpacity: 0.3,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  bubbleTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  pillStep: {
    backgroundColor: 'rgba(56, 189, 248, 0.18)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pillStepText: {
    color: '#7DD3FC',
    fontSize: 12,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 4,
  },
  closeX: {
    color: '#94A3B8',
    fontSize: 17,
    fontWeight: '800',
  },
  bubbleTitle: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 6,
  },
  bubbleDesc: {
    color: '#E2E8F0',
    fontSize: 14.5,
    lineHeight: 21,
    marginBottom: 14,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 14,
  },
  dot: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#1E293B',
  },
  dotActive: {
    backgroundColor: '#38BDF8',
  },
  bubbleFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  btnSkip: {
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  btnSkipText: {
    color: '#94A3B8',
    fontSize: 13.5,
    fontWeight: '700',
  },
  btnNext: {
    backgroundColor: '#0284C7',
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  btnNextText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
});