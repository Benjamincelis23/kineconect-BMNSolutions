import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Button, Modal, Portal, Switch, Text, useTheme } from 'react-native-paper';
import { PERFILES_VOZ_MOBILE, useAccessibility } from '../context/AccessibilityContext';

function formatearVocesDispositivo(rawVoices) {
  if (!Array.isArray(rawVoices) || rawVoices.length === 0) return [];

  // Priorizar voces locales y evitar duplicados -network que suelen fallar sin conexión
  const locales = rawVoices.filter((v) => !/network/i.test(v.identifier || v.name || ''));
  const base = locales.length > 0 ? locales : rawVoices;

  const contadores = {};
  return base.slice(0, 4).map((v) => {
    const lang = String(v.language || 'es').toLowerCase();
    let region = 'Español';
    if (lang.includes('cl')) region = 'Español Chile';
    else if (lang.includes('mx')) region = 'Español México';
    else if (lang.includes('ar')) region = 'Español Argentina';
    else if (lang.includes('us') || lang.includes('419')) region = 'Español Latino';
    else if (lang.includes('es')) region = 'Español España';

    contadores[region] = (contadores[region] || 0) + 1;
    const modo = /network/i.test(v.identifier || '') ? 'Red' : 'Local';

    return {
      id: v.identifier,
      label: `${region} (${modo} · Voz ${contadores[region]})`,
    };
  });
}

export default function AccessibilityModal() {
  const theme = useTheme();
  const isDark = theme.dark;
  const [mostrarVocesSistema, setMostrarVocesSistema] = useState(false);

  const {
    prefs,
    panelVisible,
    closePanel,
    updatePref,
    applyPreset,
    resetPrefs,
    systemVoices,
    speak,
    stopSpeech,
    isSpeaking,
    fs,
  } = useAccessibility();

  const c = {
    surface: isDark ? '#1E293B' : '#FFFFFF',
    surfaceSoft: isDark ? '#0F172A' : '#F8FAFC',
    border: isDark ? '#334155' : '#E2E8F0',
    textMain: isDark ? '#F8FAFC' : '#0F172A',
    textSub: isDark ? '#CBD5E1' : '#475569',
    primary: isDark ? '#38BDF8' : '#0284C7',
    accentBg: isDark ? '#082F49' : '#E0F2FE',
  };

  const seleccionarPreset = (nombre) => {
    Haptics.selectionAsync();
    applyPreset(nombre);
  };

  const vocesSistemaLimpias = useMemo(
    () => formatearVocesDispositivo(systemVoices),
    [systemVoices],
  );

  const vozActiva = prefs.voiceId || 'perfil:estandar';
  const esVozSistemaActiva = vocesSistemaLimpias.some((v) => v.id === vozActiva);

  const opcionesVisibles = [
    ...PERFILES_VOZ_MOBILE.map((p) => ({ id: p.id, label: p.nombre })),
    ...(mostrarVocesSistema || esVozSistemaActiva ? vocesSistemaLimpias : []),
  ];

  return (
    <Portal>
      <Modal
        visible={panelVisible}
        onDismiss={closePanel}
        contentContainerStyle={[styles.modalCard, { backgroundColor: c.surface, borderColor: c.border }]}
      >
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={styles.headerRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <View style={[styles.iconBadge, { backgroundColor: c.accentBg }]}>
                <MaterialCommunityIcons name="human" size={22} color={c.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.textMain, fontSize: fs(17), fontWeight: '800' }}>
                  Comodidad y Accesibilidad
                </Text>
                <Text style={{ color: c.textSub, fontSize: fs(12.5), marginTop: 1 }}>
                  Adapta la app a tus necesidades visuales, auditivas o motoras
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={closePanel} accessibilityRole="button" accessibilityLabel="Cerrar panel">
              <MaterialCommunityIcons name="close" size={22} color={c.textSub} />
            </TouchableOpacity>
          </View>

          {/* Perfiles rápidos */}
          <Text style={[styles.sectionTitle, { color: c.textSub }]}>PERFILES RÁPIDOS DE UN TOQUE</Text>
          <View style={styles.presetsGrid}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => seleccionarPreset('adulto_mayor')}
              style={[styles.presetBtn, { backgroundColor: c.surfaceSoft, borderColor: c.border }]}
            >
              <MaterialCommunityIcons name="glasses" size={18} color={c.primary} />
              <Text style={{ color: c.textMain, fontSize: fs(12.5), fontWeight: '700' }}>Adulto Mayor / Visión</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => seleccionarPreset('motricidad')}
              style={[styles.presetBtn, { backgroundColor: c.surfaceSoft, borderColor: c.border }]}
            >
              <MaterialCommunityIcons name="gesture-tap-button" size={18} color="#10B981" />
              <Text style={{ color: c.textMain, fontSize: fs(12.5), fontWeight: '700' }}>Motricidad Fina</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => seleccionarPreset('auditivo')}
              style={[styles.presetBtn, { backgroundColor: c.surfaceSoft, borderColor: c.border }]}
            >
              <MaterialCommunityIcons name="closed-caption-outline" size={18} color="#F59E0B" />
              <Text style={{ color: c.textMain, fontSize: fs(12.5), fontWeight: '700' }}>Apoyo Auditivo</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => seleccionarPreset('solo_voz')}
              style={[styles.presetBtn, { backgroundColor: c.surfaceSoft, borderColor: c.border }]}
            >
              <MaterialCommunityIcons name="volume-high" size={18} color="#38BDF8" />
              <Text style={{ color: c.textMain, fontSize: fs(12.5), fontWeight: '700' }}>Lectura por Voz</Text>
            </TouchableOpacity>
          </View>

          {/* Tamaño de texto */}
          <View style={[styles.blockBox, { backgroundColor: c.surfaceSoft, borderColor: c.border }]}>
            <Text style={{ color: c.textMain, fontSize: fs(14), fontWeight: '800', marginBottom: 8 }}>
              Tamaño de letra
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[
                { label: 'Normal', val: 1 },
                { label: 'Grande (A+)', val: 1.15 },
                { label: 'Extra (A++)', val: 1.28 },
              ].map((op) => {
                const activo = prefs.fontScale === op.val;
                return (
                  <TouchableOpacity
                    key={op.label}
                    onPress={() => {
                      Haptics.selectionAsync();
                      updatePref('fontScale', op.val);
                    }}
                    style={[
                      styles.sizePill,
                      {
                        backgroundColor: activo ? c.primary : c.surface,
                        borderColor: activo ? c.primary : c.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: activo ? (isDark ? '#0F172A' : '#FFFFFF') : c.textMain,
                        fontSize: fs(12.5),
                        fontWeight: '800',
                      }}
                    >
                      {op.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Lectura por Voz (TTS) + Selector de Tipo de Voz */}
          <View style={[styles.blockBox, { backgroundColor: c.surfaceSoft, borderColor: c.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.textMain, fontSize: fs(14), fontWeight: '800' }}>
                  Lectura por Voz (TTS)
                </Text>
                <Text style={{ color: c.textSub, fontSize: fs(12), marginTop: 2 }}>
                  Narra instrucciones de ejercicios y alertas en voz alta
                </Text>
              </View>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  Haptics.selectionAsync();
                  if (isSpeaking) {
                    stopSpeech();
                  } else {
                    speak('Lectura por voz activa en KineConnect.', { force: true });
                  }
                }}
                style={[
                  styles.testVoiceBtn,
                  {
                    backgroundColor: c.surface,
                    borderColor: c.primary,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={isSpeaking ? 'stop-circle-outline' : 'volume-high'}
                  size={16}
                  color={c.primary}
                />
                <Text style={{ color: c.primary, fontSize: fs(12), fontWeight: '700' }}>
                  {isSpeaking ? 'Detener' : 'Probar'}
                </Text>
              </TouchableOpacity>

              <Switch
                value={Boolean(prefs.voiceGuidance)}
                onValueChange={(v) => {
                  Haptics.selectionAsync();
                  updatePref('voiceGuidance', v);
                  if (v) {
                    speak('Lectura por voz activada.', { force: true });
                  }
                }}
                color={c.primary}
              />
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, marginBottom: 6 }}>
              <Text style={{ color: c.textSub, fontSize: fs(11.5), fontWeight: '700' }}>
                TIPO DE VOZ
              </Text>
              {vocesSistemaLimpias.length > 0 && (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setMostrarVocesSistema((prev) => !prev);
                  }}
                >
                  <Text style={{ color: c.primary, fontSize: fs(11.5), fontWeight: '700' }}>
                    {mostrarVocesSistema || esVozSistemaActiva
                      ? 'Ocultar voces del sistema'
                      : `Ver voces del sistema (${vocesSistemaLimpias.length})`}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={{ gap: 6 }}>
              {opcionesVisibles.map((opcion) => {
                const activa = vozActiva === opcion.id;
                return (
                  <TouchableOpacity
                    key={opcion.id}
                    activeOpacity={0.8}
                    onPress={() => {
                      Haptics.selectionAsync();
                      updatePref('voiceId', opcion.id);
                      speak(`Perfil seleccionado: ${opcion.label}`, { force: true, voiceId: opcion.id });
                    }}
                    style={[
                      styles.voiceOptionBtn,
                      {
                        backgroundColor: activa ? c.accentBg : c.surface,
                        borderColor: activa ? c.primary : c.border,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={activa ? 'radiobox-marked' : 'radiobox-blank'}
                      size={17}
                      color={activa ? c.primary : c.textSub}
                    />
                    <Text
                      style={{
                        color: activa ? c.primary : c.textMain,
                        fontSize: fs(12.5),
                        fontWeight: activa ? '700' : '500',
                        flex: 1,
                      }}
                    >
                      {opcion.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Opciones individuales */}
          <View style={[styles.switchRow, { borderColor: c.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.textMain, fontSize: fs(14), fontWeight: '700' }}>Alto contraste</Text>
              <Text style={{ color: c.textSub, fontSize: fs(12) }}>Bordes más definidos en tarjetas y botones</Text>
            </View>
            <Switch
              value={prefs.highContrast}
              onValueChange={(v) => updatePref('highContrast', v)}
              color={c.primary}
            />
          </View>

          <View style={[styles.switchRow, { borderColor: c.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.textMain, fontSize: fs(14), fontWeight: '700' }}>Botones ampliados</Text>
              <Text style={{ color: c.textSub, fontSize: fs(12) }}>Mayor área táctil para evitar toques accidentales</Text>
            </View>
            <Switch
              value={prefs.largeTargets}
              onValueChange={(v) => updatePref('largeTargets', v)}
              color={c.primary}
            />
          </View>

          <View style={[styles.switchRow, { borderColor: c.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.textMain, fontSize: fs(14), fontWeight: '700' }}>Apoyo visual y subtítulos</Text>
              <Text style={{ color: c.textSub, fontSize: fs(12) }}>Muestra transcripción en pantalla y refuerzos visuales</Text>
            </View>
            <Switch
              value={prefs.visualSupport}
              onValueChange={(v) => updatePref('visualSupport', v)}
              color={c.primary}
            />
          </View>

          <View style={styles.footerRow}>
            <Button mode="outlined" onPress={resetPrefs} textColor={c.textSub} style={{ borderColor: c.border }}>
              Restablecer
            </Button>
            <Button
              mode="contained"
              onPress={closePanel}
              buttonColor={c.primary}
              textColor={isDark ? '#0F172A' : '#FFFFFF'}
              style={{ borderRadius: 12 }}
            >
              Guardar y Cerrar
            </Button>
          </View>
        </ScrollView>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modalCard: {
    margin: 16,
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    maxHeight: '88%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  presetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  presetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
  },
  blockBox: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
  },
  sizePill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  testVoiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
  },
  voiceOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    gap: 10,
  },
});