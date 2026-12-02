import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import {
    Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

export const TOUR_STORAGE_KEY = 'kc_tour_visto';

const PASOS_TOUR = [
  {
    titulo: 'Tu rutina diaria',
    descripcion:
      "Aquí verás los ejercicios que tu kinesiólogo preparó para hoy. Toca 'Iniciar' cuando estés listo.",
    icono: 'fitness-outline',
  },
  {
    titulo: 'Paso a paso con guía',
    descripcion:
      'Sigue el video, las instrucciones o activa la lectura por voz. Marca cada serie al terminarla.',
    icono: 'volume-high-outline',
  },
  {
    titulo: 'Tu seguridad primero',
    descripcion:
      'Al finalizar cuéntanos si sentiste dolor o cansancio. Si aparece dolor agudo, usa el botón rojo para detener y avisar.',
    icono: 'shield-checkmark-outline',
  },
];

export default function OnboardingTourModal({ visibleManual, onCloseManual }) {
  const [visibleAuto, setVisibleAuto] = useState(false);
  const [paso, setPaso] = useState(0);

  useEffect(() => {
    let montado = true;
    (async () => {
      try {
        const visto = await AsyncStorage.getItem(TOUR_STORAGE_KEY);
        if (!visto && montado) {
          setPaso(0);
          setVisibleAuto(true);
        }
      } catch {
        // Ignorar errores de lectura en almacenamiento
      }
    })();
    return () => {
      montado = false;
    };
  }, []);

  useEffect(() => {
    if (visibleManual) {
      setPaso(0);
    }
  }, [visibleManual]);

  const estaVisible = Boolean(visibleManual || visibleAuto);
  const pasoActual = PASOS_TOUR[paso];
  const esUltimoPaso = paso === PASOS_TOUR.length - 1;

  const cerrarTour = async () => {
    try {
      await AsyncStorage.setItem(TOUR_STORAGE_KEY, '1');
    } catch {
      // Ignorar errores de escritura
    }
    setVisibleAuto(false);
    if (onCloseManual) onCloseManual();
  };

  const avanzarPaso = () => {
    if (esUltimoPaso) {
      cerrarTour();
    } else {
      setPaso((prev) => prev + 1);
    }
  };

  return (
    <Modal
      visible={estaVisible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={cerrarTour}
    >
      <View style={styles.backdrop}>
        <View
          style={styles.card}
          accessible={true}
          accessibilityViewIsModal={true}
        >
          <View style={styles.headerRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Guía rápida · {paso + 1}/3</Text>
            </View>
            <TouchableOpacity
              onPress={cerrarTour}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Cerrar guía rápida"
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={22} color="#94a3b8" />
            </TouchableOpacity>
          </View>

          <View style={styles.iconCircle}>
            <Ionicons name={pasoActual.icono} size={34} color="#38bdf8" />
          </View>

          <Text style={styles.title} accessibilityRole="header">
            {paso + 1}. {pasoActual.titulo}
          </Text>

          <Text style={styles.description}>{pasoActual.descripcion}</Text>

          <View style={styles.dotsRow} accessible={false}>
            {PASOS_TOUR.map((_, idx) => (
              <View
                key={idx}
                style={[styles.dot, idx === paso && styles.dotActive]}
              />
            ))}
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity
              onPress={cerrarTour}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Saltar guía de inicio"
              style={styles.skipBtn}
            >
              <Text style={styles.skipText}>Saltar guía</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={avanzarPaso}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={
                esUltimoPaso
                  ? 'Entendido, empezar a entrenar'
                  : `Siguiente paso, ${paso + 1} de 3`
              }
              style={styles.nextBtn}
            >
              <Text style={styles.nextText}>
                {esUltimoPaso
                  ? '¡Entendido, empezar!'
                  : `Siguiente (${paso + 1}/3)`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#111b2e',
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: '#1e3a5f',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  badge: {
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    color: '#f8fafc',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
  },
  description: {
    color: '#cbd5e1',
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 18,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
  },
  dot: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#1e293b',
  },
  dotActive: {
    backgroundColor: '#38bdf8',
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  skipBtn: {
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  skipText: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '600',
  },
  nextBtn: {
    flex: 1,
    backgroundColor: '#0284c7',
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  nextText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
});