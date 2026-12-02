import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { useCallback, useState } from 'react';
import {
  Alert,
  LayoutAnimation,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import { Button, Text, TextInput, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import OnboardingTourModal from '../components/OnboardingTourModal';
import { useAccessibility } from '../context/AccessibilityContext';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import api from '../services/api';
import { cacheGet, cacheSet } from '../services/offline';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const REMINDER_KEY = '@kineconnect_recordatorio';
const HORARIOS_SUGERIDOS = ['09:00', '12:30', '18:30', '20:30'];

const PASOS_TOUR_PERFIL = [
  {
    paso: 1,
    emoji: '♿',
    titulo: 'Comodidad y Accesibilidad',
    texto: 'Aquí puedes agrandar el tamaño de letra, activar alto contraste o botones más grandes para entrenar con total comodidad.',
    posicion: 'top',
    flecha: 'down',
  },
  {
    paso: 2,
    emoji: '⏰',
    titulo: 'Recordatorio Diario',
    texto: 'Activa tu alarma diaria y elige la hora exacta en la que prefieres recibir el aviso para hacer tu rutina.',
    posicion: 'middle',
    flecha: 'down',
  },
  {
    paso: 3,
    emoji: '🎨',
    titulo: 'Tema y Seguridad',
    texto: 'Cambia entre modo claro u oscuro, actualiza tu contraseña o contáctate con tu equipo kinesiológico si necesitas ayuda.',
    posicion: 'bottom',
    flecha: 'up-right',
  },
];

function formatearRutChileno(rutRaw) {
  if (!rutRaw) return '';
  const limpio = String(rutRaw).replace(/[^0-9kK]/g, '').toUpperCase();
  if (limpio.length < 2) return limpio;
  const cuerpo = limpio.slice(0, -1);
  const dv = limpio.slice(-1);
  const cuerpoConPuntos = cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${cuerpoConPuntos}-${dv}`;
}

function capitalizarTexto(texto) {
  if (!texto || typeof texto !== 'string') return '';
  return texto
    .trim()
    .split(/\s+/)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join(' ');
}

function resolverKinesiologo(me) {
  const k = me?.kinesiologo;
  if (!k && !me?.kinesiologo_nombre) return { asignado: false, nombre: '' };

  let nombre = '';
  if (typeof k === 'string') {
    nombre = k.trim();
  } else if (k && typeof k === 'object') {
    const full = `${k.first_name || ''} ${k.last_name || ''}`.trim();
    nombre = (k.nombre_completo || k.nombre || full || k.username || '').trim();
  }
  if (!nombre && me?.kinesiologo_nombre) nombre = String(me.kinesiologo_nombre).trim();

  return {
    asignado: true,
    nombre: capitalizarTexto(nombre) || 'Asignado',
  };
}

export default function ProfileScreen() {
  const { logout } = useAuth();
  const { mode, setMode } = useAppTheme();
  const theme = useTheme();
  const isDark = theme.dark;
  const insets = useSafeAreaInsets();
  const { fs, prefs, openPanel } = useAccessibility();

  const [me, setMe] = useState(null);
  const [recordatorioActivo, setRecordatorioActivo] = useState(true);
  const [horaRecordatorio, setHoraRecordatorio] = useState('18:30');
  const [seccionAbierta, setSeccionAbierta] = useState(null);
  const [tourManualVisible, setTourManualVisible] = useState(false);

  const [modalHoraVisible, setModalHoraVisible] = useState(false);
  const [horaTemp, setHoraTemp] = useState(18);
  const [minutoTemp, setMinutoTemp] = useState(30);

  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [verClaves, setVerClaves] = useState(false);
  const [saving, setSaving] = useState(false);

  const toggleSeccion = (key) => {
    if (!prefs.reduceMotion) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
    setSeccionAbierta((prev) => (prev === key ? null : key));
  };

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const savedRem = await AsyncStorage.getItem(REMINDER_KEY);
          if (savedRem) {
            const parsed = JSON.parse(savedRem);
            setRecordatorioActivo(Boolean(parsed.activo));
            if (parsed.hora) setHoraRecordatorio(parsed.hora);
          }
        } catch {
          // Ignora errores de almacenamiento local
        }

        try {
          const resMe = await api.get('/api/me/');
          setMe(resMe.data);
          await cacheSet('me', resMe.data);
        } catch {
          const cached = await cacheGet('me');
          if (cached) setMe(cached);
        }
      })();
    }, [])
  );

  const programarAlarmaDiaria = async (activo, horaStr) => {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (!activo) return;

      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        Alert.alert(
          'Permiso de notificaciones',
          'Activa las notificaciones en los ajustes de tu teléfono para recibir el aviso diario.'
        );
        return;
      }

      const [hour, minute] = horaStr.split(':').map(Number);
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Hora de tu rutina KineConnect',
          body: 'Realiza tus ejercicios asignados y registra cómo te sentiste.',
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
        },
      });
    } catch {
      // Ignora si el entorno no soporta programación nativa
    }
  };

  const guardarRecordatorio = async (activo, hora) => {
    setRecordatorioActivo(activo);
    setHoraRecordatorio(hora);
    try {
      await AsyncStorage.setItem(REMINDER_KEY, JSON.stringify({ activo, hora }));
    } catch {
      // Ignora error
    }
    await programarAlarmaDiaria(activo, hora);
  };

  const abrirSelectorHora = () => {
    const [h, m] = horaRecordatorio.split(':').map(Number);
    setHoraTemp(Number.isFinite(h) ? h : 18);
    setMinutoTemp(Number.isFinite(m) ? m : 30);
    setModalHoraVisible(true);
  };

  const confirmarHoraPersonalizada = async () => {
    const hh = String(horaTemp).padStart(2, '0');
    const mm = String(minutoTemp).padStart(2, '0');
    setModalHoraVisible(false);
    await guardarRecordatorio(true, `${hh}:${mm}`);
  };

  const cambiar = async () => {
    if (!actual || !nueva) {
      Alert.alert('Atención', 'Por favor completa ambos campos de contraseña.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/api/cambiar-password/', { actual, nueva });
      setActual('');
      setNueva('');
      Alert.alert('Listo', 'Tu contraseña fue actualizada correctamente.');
    } catch (e) {
      Alert.alert('Error', e.response?.data?.detail || 'No se pudo cambiar la contraseña.');
    } finally {
      setSaving(false);
    }
  };

  const handleSupport = () => {
    Alert.alert(
      'Centro de Ayuda',
      'Comunícate con tu centro kinesiológico al +56 9 1234 5678 o al correo soporte@kineconect.cl'
    );
  };

  const c = {
    bg: isDark ? '#0F172A' : '#F1F5F9',
    surface: isDark ? '#1E293B' : '#FFFFFF',
    surfaceSoft: isDark ? '#0B1220' : '#F8FAFC',
    border: prefs.highContrast
      ? (isDark ? '#38BDF8' : '#0284C7')
      : (isDark ? '#334155' : '#E2E8F0'),
    textMain: isDark ? '#F8FAFC' : '#0F172A',
    textSub: isDark ? '#94A3B8' : '#64748B',
    accentBg: isDark ? '#082F49' : '#E0F2FE',
    accentText: isDark ? '#38BDF8' : '#0369A1',
    primary: isDark ? '#38BDF8' : '#0284C7',
    logoutBg: isDark ? '#450A0A' : '#FEF2F2',
    logoutBorder: isDark ? '#7F1D1D' : '#FECACA',
    logoutText: isDark ? '#F87171' : '#DC2626',
  };

  const bWidth = prefs.highContrast ? 2 : 1;
  const padTarget = prefs.largeTargets ? 18 : 16;

  const nombreCompleto = me
    ? capitalizarTexto(`${me.nombre || ''} ${me.apellido || ''}`) || 'Paciente'
    : 'Cargando...';
  const rutFormateado = formatearRutChileno(me?.rut);
  const iniciales = nombreCompleto
    .split(' ')
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');

  const infoKine = resolverKinesiologo(me);
  const labelTemaActual = mode === 'light' ? 'Claro' : mode === 'dark' ? 'Oscuro' : 'Auto';

  return (
    <View style={[styles.mainWrapper, { paddingTop: insets.top, backgroundColor: c.bg }]}>
      <OnboardingTourModal
        autoStart={false}
        visibleManual={tourManualVisible}
        onCloseManual={() => setTourManualVisible(false)}
        steps={PASOS_TOUR_PERFIL}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollPadding,
          { paddingBottom: Math.max(130, insets.bottom + 100) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Barra superior unificada: 💡 Tips + ♿ Accesibilidad */}
        <View style={styles.topUtilityBar}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setTourManualVisible(true)}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Mostrar consejos rápidos de Mi Perfil"
            style={[styles.utilityBtn, { backgroundColor: c.surface, borderColor: c.border }]}
          >
            <Text style={{ fontSize: 15 }}>💡</Text>
            <Text style={{ color: c.textMain, fontSize: fs(12.5), fontWeight: '800' }}>
              Tips
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={openPanel}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Abrir opciones de accesibilidad"
            style={[styles.utilityBtn, { backgroundColor: c.surface, borderColor: c.border }]}
          >
            <Text style={{ fontSize: 15 }}>♿</Text>
            <Text style={{ color: c.textMain, fontSize: fs(12.5), fontWeight: '800' }}>
              Accesibilidad
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tarjeta Hero del Paciente */}
        <View
          style={[
            styles.heroProfileCard,
            { backgroundColor: c.surface, borderColor: c.border, borderWidth: bWidth },
          ]}
        >
          <View style={[styles.avatarCircle, { backgroundColor: c.accentBg, borderColor: c.primary }]}>
            <Text style={[styles.avatarInitials, { color: c.primary, fontSize: fs(28) }]}>
              {iniciales || 'P'}
            </Text>
          </View>

          <Text style={[styles.name, { color: c.textMain, fontSize: fs(20) }]}>{nombreCompleto}</Text>

          <View style={styles.metaPillsRow}>
            {!!rutFormateado && (
              <View style={[styles.metaPill, { backgroundColor: c.surfaceSoft }]}>
                <MaterialCommunityIcons name="card-account-details-outline" size={fs(14)} color={c.textSub} />
                <Text style={{ color: c.textSub, fontSize: fs(12), fontWeight: '600' }}>{rutFormateado}</Text>
              </View>
            )}
            {!!me?.email && (
              <View style={[styles.metaPill, { backgroundColor: c.surfaceSoft }]}>
                <MaterialCommunityIcons name="email-outline" size={fs(14)} color={c.textSub} />
                <Text style={{ color: c.textSub, fontSize: fs(12), fontWeight: '600' }}>{me.email}</Text>
              </View>
            )}
          </View>

          <View
            style={[
              styles.kineBanner,
              {
                backgroundColor: infoKine.asignado ? c.accentBg : c.surfaceSoft,
                borderColor: infoKine.asignado ? c.primary : c.border,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={infoKine.asignado ? 'stethoscope' : 'account-clock-outline'}
              size={fs(18)}
              color={infoKine.asignado ? c.accentText : c.textSub}
            />
            <Text
              style={{
                color: infoKine.asignado ? c.accentText : c.textSub,
                fontSize: fs(13),
                fontWeight: '700',
              }}
            >
              {infoKine.asignado ? `Kinesiólogo: ${infoKine.nombre}` : 'Sin kinesiólogo asignado'}
            </Text>
          </View>
        </View>

        {/* Tarjeta 1: Comodidad y Accesibilidad */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={openPanel}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Comodidad y Accesibilidad: tamaño de letra, alto contraste y botones amplios"
          style={[
            styles.supportCard,
            {
              backgroundColor: c.surface,
              borderColor: c.border,
              borderWidth: bWidth,
              padding: padTarget,
            },
          ]}
        >
          <View style={[styles.iconBadge, { backgroundColor: c.accentBg }]}>
            <MaterialCommunityIcons name="wheelchair-accessibility" size={fs(20)} color={c.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.textMain, fontWeight: '700', fontSize: fs(15.5) }}>
              Comodidad y Accesibilidad
            </Text>
            <Text style={{ color: c.textSub, fontSize: fs(12), marginTop: 2 }}>
              Tamaño de letra, alto contraste y botones amplios
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={fs(22)} color={c.textSub} />
        </TouchableOpacity>

        {/* Tarjeta 2: Recordatorio Diario */}
        <View
          style={[
            styles.card,
            { backgroundColor: c.surface, borderColor: c.border, borderWidth: bWidth, padding: padTarget },
          ]}
        >
          <View style={styles.cardHeader}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => toggleSeccion('alarma')}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={`Recordatorio Diario, ${recordatorioActivo ? `activo a las ${horaRecordatorio}` : 'desactivado'}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
            >
              <View style={[styles.iconBadge, { backgroundColor: c.accentBg }]}>
                <MaterialCommunityIcons name="bell-ring-outline" size={fs(18)} color={c.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardTitle, { color: c.textMain, fontSize: fs(15.5) }]}>
                  Recordatorio Diario
                </Text>
                <Text style={[styles.cardSubtitle, { color: c.textSub, fontSize: fs(12) }]}>
                  {recordatorioActivo
                    ? `Activo a las ${horaRecordatorio} hrs (toca para cambiar)`
                    : 'Desactivado'}
                </Text>
              </View>
            </TouchableOpacity>

            <Switch
              value={recordatorioActivo}
              accessibilityLabel="Activar o desactivar recordatorio diario"
              onValueChange={(val) => {
                guardarRecordatorio(val, horaRecordatorio);
                if (val && seccionAbierta !== 'alarma') toggleSeccion('alarma');
              }}
              trackColor={{ false: c.border, true: c.primary }}
            />
          </View>

          {seccionAbierta === 'alarma' && (
            <View style={[styles.accordionBody, { borderTopColor: c.border }]}>
              {recordatorioActivo ? (
                <>
                  <View style={styles.themeGrid}>
                    {HORARIOS_SUGERIDOS.map((hora) => {
                      const activo = horaRecordatorio === hora;
                      return (
                        <TouchableOpacity
                          key={hora}
                          activeOpacity={0.75}
                          accessible={true}
                          accessibilityRole="button"
                          accessibilityLabel={`Fijar recordatorio a las ${hora} horas`}
                          onPress={() => guardarRecordatorio(true, hora)}
                          style={[
                            styles.themeOption,
                            {
                              backgroundColor: activo ? c.primary : c.surfaceSoft,
                              borderColor: activo ? c.primary : c.border,
                              paddingVertical: prefs.largeTargets ? 14 : 10,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              color: activo ? (isDark ? '#0F172A' : '#FFFFFF') : c.textMain,
                              fontWeight: '700',
                              fontSize: fs(12.5),
                            }}
                          >
                            {hora}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={abrirSelectorHora}
                    accessible={true}
                    accessibilityRole="button"
                    accessibilityLabel={`Personalizar hora exacta, actualmente ${horaRecordatorio}`}
                    style={[
                      styles.customTimeBtn,
                      {
                        backgroundColor: c.accentBg,
                        borderColor: c.primary,
                        paddingVertical: prefs.largeTargets ? 14 : 11,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons name="clock-edit-outline" size={fs(18)} color={c.primary} />
                    <Text style={{ color: c.accentText, fontWeight: '700', fontSize: fs(13) }}>
                      Personalizar hora exacta ({horaRecordatorio} hrs)
                    </Text>
                  </TouchableOpacity>
                </>
              ) : (
                <Text style={{ color: c.textSub, fontSize: fs(12.5) }}>
                  Activa el interruptor superior para configurar tu recordatorio diario.
                </Text>
              )}
            </View>
          )}
        </View>

        {/* Tarjeta 3: Apariencia */}
        <View
          style={[
            styles.card,
            { backgroundColor: c.surface, borderColor: c.border, borderWidth: bWidth, padding: padTarget },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => toggleSeccion('apariencia')}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={`Apariencia, tema actual ${labelTemaActual}`}
            style={styles.cardHeader}
          >
            <View style={[styles.iconBadge, { backgroundColor: c.accentBg }]}>
              <MaterialCommunityIcons name="palette-outline" size={fs(18)} color={c.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: c.textMain, fontSize: fs(15.5) }]}>Apariencia</Text>
              <Text style={[styles.cardSubtitle, { color: c.textSub, fontSize: fs(12) }]}>
                Tema: {labelTemaActual}
              </Text>
            </View>
            <MaterialCommunityIcons
              name={seccionAbierta === 'apariencia' ? 'chevron-up' : 'chevron-down'}
              size={fs(22)}
              color={c.textSub}
            />
          </TouchableOpacity>

          {seccionAbierta === 'apariencia' && (
            <View style={[styles.accordionBody, { borderTopColor: c.border }]}>
              <View style={styles.themeGrid}>
                {[
                  { id: 'light', label: 'Claro', icon: 'white-balance-sunny' },
                  { id: 'dark', label: 'Oscuro', icon: 'moon-waning-crescent' },
                  { id: 'system', label: 'Auto', icon: 'cellphone-cog' },
                ].map((opt) => {
                  const activo = mode === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      activeOpacity={0.75}
                      accessible={true}
                      accessibilityRole="button"
                      accessibilityLabel={`Cambiar tema a ${opt.label}`}
                      onPress={() => setMode(opt.id)}
                      style={[
                        styles.themeOption,
                        {
                          backgroundColor: activo ? c.primary : c.surfaceSoft,
                          borderColor: activo ? c.primary : c.border,
                          paddingVertical: prefs.largeTargets ? 14 : 10,
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={opt.icon}
                        size={fs(18)}
                        color={activo ? (isDark ? '#0F172A' : '#FFFFFF') : c.textSub}
                      />
                      <Text
                        style={{
                          color: activo ? (isDark ? '#0F172A' : '#FFFFFF') : c.textMain,
                          fontWeight: '700',
                          fontSize: fs(13),
                        }}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        </View>

        {/* Tarjeta 4: Seguridad */}
        <View
          style={[
            styles.card,
            { backgroundColor: c.surface, borderColor: c.border, borderWidth: bWidth, padding: padTarget },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => toggleSeccion('seguridad')}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Seguridad: cambiar contraseña de acceso"
            style={styles.cardHeader}
          >
            <View style={[styles.iconBadge, { backgroundColor: c.accentBg }]}>
              <MaterialCommunityIcons name="shield-lock-outline" size={fs(18)} color={c.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: c.textMain, fontSize: fs(15.5) }]}>Seguridad</Text>
              <Text style={[styles.cardSubtitle, { color: c.textSub, fontSize: fs(12) }]}>
                Cambiar contraseña de acceso
              </Text>
            </View>
            <MaterialCommunityIcons
              name={seccionAbierta === 'seguridad' ? 'chevron-up' : 'chevron-down'}
              size={fs(22)}
              color={c.textSub}
            />
          </TouchableOpacity>

          {seccionAbierta === 'seguridad' && (
            <View style={[styles.accordionBody, { borderTopColor: c.border, gap: 10 }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
                <TouchableOpacity
                  onPress={() => setVerClaves((v) => !v)}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel={verClaves ? 'Ocultar claves' : 'Mostrar claves'}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}
                >
                  <MaterialCommunityIcons
                    name={verClaves ? 'eye-off-outline' : 'eye-outline'}
                    size={fs(18)}
                    color={c.textSub}
                  />
                  <Text style={{ color: c.textSub, fontSize: fs(12), fontWeight: '600' }}>
                    {verClaves ? 'Ocultar claves' : 'Mostrar claves'}
                  </Text>
                </TouchableOpacity>
              </View>

              <TextInput
                mode="outlined"
                label="Contraseña actual"
                secureTextEntry={!verClaves}
                value={actual}
                onChangeText={setActual}
                outlineColor={c.border}
                activeOutlineColor={c.primary}
                textColor={c.textMain}
                style={{ backgroundColor: c.surfaceSoft }}
              />
              <TextInput
                mode="outlined"
                label="Nueva contraseña"
                secureTextEntry={!verClaves}
                value={nueva}
                onChangeText={setNueva}
                outlineColor={c.border}
                activeOutlineColor={c.primary}
                textColor={c.textMain}
                style={{ backgroundColor: c.surfaceSoft }}
              />
              <Button
                mode="contained"
                onPress={cambiar}
                loading={saving}
                disabled={saving || !actual || !nueva}
                buttonColor={c.primary}
                textColor={isDark ? '#0F172A' : '#FFFFFF'}
                style={{ borderRadius: 12, marginTop: 4 }}
                contentStyle={{ paddingVertical: prefs.largeTargets ? 8 : 4 }}
              >
                Actualizar Contraseña
              </Button>
            </View>
          )}
        </View>

        {/* Soporte */}
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={handleSupport}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Centro de Ayuda y Soporte"
          style={[
            styles.supportCard,
            {
              backgroundColor: c.surface,
              borderColor: c.border,
              borderWidth: bWidth,
              padding: padTarget,
            },
          ]}
        >
          <View style={[styles.iconBadge, { backgroundColor: c.accentBg }]}>
            <MaterialCommunityIcons name="help-circle-outline" size={fs(20)} color={c.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.textMain, fontWeight: '700', fontSize: fs(14.5) }}>
              Centro de Ayuda y Soporte
            </Text>
            <Text style={{ color: c.textSub, fontSize: fs(12.5) }}>
              Contacto directo con tu equipo kinesiológico
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={fs(22)} color={c.textSub} />
        </TouchableOpacity>

        {/* Cerrar Sesión */}
        <Button
          mode="outlined"
          icon="logout"
          onPress={logout}
          textColor={c.logoutText}
          style={[
            styles.logoutButton,
            { backgroundColor: c.logoutBg, borderColor: c.logoutBorder, borderWidth: bWidth },
          ]}
          contentStyle={{ paddingVertical: prefs.largeTargets ? 10 : 6 }}
        >
          Cerrar sesión
        </Button>
      </ScrollView>

      {/* Modal Selector de Hora Exacta */}
      <Modal
        visible={modalHoraVisible}
        transparent
        animationType={prefs.reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => setModalHoraVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            accessible={true}
            accessibilityViewIsModal={true}
            style={[
              styles.modalCard,
              { backgroundColor: c.surface, borderColor: c.border, borderWidth: bWidth },
            ]}
          >
            <Text style={[styles.modalTitle, { color: c.textMain, fontSize: fs(17) }]}>
              Elegir Hora de Recordatorio
            </Text>
            <Text style={[styles.modalSub, { color: c.textSub, fontSize: fs(12.5) }]}>
              Ajusta la hora exacta en formato 24 hrs
            </Text>

            <View style={styles.pickerRow}>
              <View style={styles.pickerCol}>
                <TouchableOpacity
                  onPress={() => setHoraTemp((h) => (h + 1) % 24)}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel="Subir una hora"
                  style={[
                    styles.stepBtn,
                    {
                      backgroundColor: c.surfaceSoft,
                      borderColor: c.border,
                      height: prefs.largeTargets ? 46 : 36,
                    },
                  ]}
                >
                  <MaterialCommunityIcons name="chevron-up" size={fs(24)} color={c.primary} />
                </TouchableOpacity>
                <View style={[styles.timeBox, { backgroundColor: c.accentBg, borderColor: c.primary }]}>
                  <Text style={{ color: c.primary, fontSize: fs(30), fontWeight: '900' }}>
                    {String(horaTemp).padStart(2, '0')}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setHoraTemp((h) => (h - 1 + 24) % 24)}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel="Bajar una hora"
                  style={[
                    styles.stepBtn,
                    {
                      backgroundColor: c.surfaceSoft,
                      borderColor: c.border,
                      height: prefs.largeTargets ? 46 : 36,
                    },
                  ]}
                >
                  <MaterialCommunityIcons name="chevron-down" size={fs(24)} color={c.primary} />
                </TouchableOpacity>
                <Text style={{ color: c.textSub, fontSize: fs(11), fontWeight: '600', marginTop: 4 }}>
                  Horas
                </Text>
              </View>

              <Text style={{ color: c.textMain, fontSize: fs(28), fontWeight: '900', marginBottom: 18 }}>
                :
              </Text>

              <View style={styles.pickerCol}>
                <TouchableOpacity
                  onPress={() => setMinutoTemp((m) => (m + 1) % 60)}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel="Subir un minuto"
                  style={[
                    styles.stepBtn,
                    {
                      backgroundColor: c.surfaceSoft,
                      borderColor: c.border,
                      height: prefs.largeTargets ? 46 : 36,
                    },
                  ]}
                >
                  <MaterialCommunityIcons name="chevron-up" size={fs(24)} color={c.primary} />
                </TouchableOpacity>
                <View style={[styles.timeBox, { backgroundColor: c.accentBg, borderColor: c.primary }]}>
                  <Text style={{ color: c.primary, fontSize: fs(30), fontWeight: '900' }}>
                    {String(minutoTemp).padStart(2, '0')}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setMinutoTemp((m) => (m - 1 + 60) % 60)}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel="Bajar un minuto"
                  style={[
                    styles.stepBtn,
                    {
                      backgroundColor: c.surfaceSoft,
                      borderColor: c.border,
                      height: prefs.largeTargets ? 46 : 36,
                    },
                  ]}
                >
                  <MaterialCommunityIcons name="chevron-down" size={fs(24)} color={c.primary} />
                </TouchableOpacity>
                <Text style={{ color: c.textSub, fontSize: fs(11), fontWeight: '600', marginTop: 4 }}>
                  Minutos
                </Text>
              </View>
            </View>

            <View style={[styles.themeGrid, { marginTop: 12 }]}>
              {[0, 15, 30, 45].map((min) => {
                const activo = minutoTemp === min;
                return (
                  <TouchableOpacity
                    key={min}
                    onPress={() => setMinutoTemp(min)}
                    accessible={true}
                    accessibilityRole="button"
                    accessibilityLabel={`Fijar ${min} minutos`}
                    style={[
                      styles.themeOption,
                      {
                        backgroundColor: activo ? c.primary : c.surfaceSoft,
                        borderColor: activo ? c.primary : c.border,
                        paddingVertical: prefs.largeTargets ? 11 : 7,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: activo ? (isDark ? '#0F172A' : '#FFFFFF') : c.textMain,
                        fontWeight: '700',
                        fontSize: fs(12),
                      }}
                    >
                      :{String(min).padStart(2, '0')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
              <Button
                mode="outlined"
                onPress={() => setModalHoraVisible(false)}
                textColor={c.textSub}
                style={{ flex: 1, borderRadius: 12, borderColor: c.border }}
              >
                Cancelar
              </Button>
              <Button
                mode="contained"
                onPress={confirmarHoraPersonalizada}
                buttonColor={c.primary}
                textColor={isDark ? '#0F172A' : '#FFFFFF'}
                style={{ flex: 1, borderRadius: 12 }}
              >
                Confirmar
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  mainWrapper: { flex: 1 },
  scrollPadding: { padding: 20, gap: 14 },
  topUtilityBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  utilityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1.2,
  },
  heroProfileCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
  },
  avatarCircle: {
    width: 74,
    height: 74,
    borderRadius: 24,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarInitials: { fontSize: 28, fontWeight: '900' },
  name: { fontSize: 20, fontWeight: '800', textAlign: 'center' },
  metaPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  kineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 14,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  accordionBody: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitle: { fontSize: 15.5, fontWeight: '700' },
  cardSubtitle: { fontSize: 12 },
  themeGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  themeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  customTimeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  supportCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
  },
  logoutButton: {
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', textAlign: 'center' },
  modalSub: { fontSize: 12.5, textAlign: 'center', marginTop: 4, marginBottom: 16 },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  pickerCol: { alignItems: 'center' },
  stepBtn: {
    width: 68,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 6,
  },
  timeBox: {
    width: 76,
    height: 64,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});