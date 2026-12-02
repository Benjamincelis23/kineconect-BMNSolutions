import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { useCallback, useState } from 'react';
import {
  LayoutAnimation,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native';
import { Button, Text, TextInput, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import api from '../services/api';
import { cacheGet, cacheSet } from '../services/offline';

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

const GENERO_LABELS = {
  femenino: 'Femenino',
  masculino: 'Masculino',
  no_binario: 'No binario',
  otro: 'Otro',
  prefiero_no_decir: 'Prefiero no decir',
};

function formatearRutChileno(rutRaw) {
  if (!rutRaw) return '';
  const limpio = String(rutRaw).replace(/[^0-9kK]/g, '').toUpperCase();
  if (limpio.length < 2) return limpio;
  const cuerpo = limpio.slice(0, -1);
  const dv = limpio.slice(-1);
  let cuerpoConPuntos = '';
  for (let i = 0; i < cuerpo.length; i++) {
    if (i > 0 && (cuerpo.length - i) % 3 === 0) cuerpoConPuntos += '.';
    cuerpoConPuntos += cuerpo[i];
  }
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

function resolverGenero(me) {
  if (!me) return '';
  if (me.genero_display) return String(me.genero_display).trim();
  if (me.genero && GENERO_LABELS[me.genero]) return GENERO_LABELS[me.genero];
  if (me.genero) return capitalizarTexto(String(me.genero).replace(/_/g, ' '));
  return '';
}

function resolverKinesiologo(me, pautas = []) {
  const k = me?.kinesiologo;
  const pautaConKine = Array.isArray(pautas)
    ? pautas.find((p) => p?.kinesiologo_nombre || p?.kinesiologo)
    : null;

  if (!k && !me?.kinesiologo_nombre && !pautaConKine) {
    return { asignado: false, nombre: '' };
  }

  let nombre = '';
  if (typeof k === 'string') {
    nombre = k.trim();
  } else if (k && typeof k === 'object') {
    const full = `${k.first_name || ''} ${k.last_name || ''}`.trim();
    nombre = (k.nombre_completo || k.nombre || full || k.username || '').trim();
  }
  if (!nombre) {
    nombre = String(me?.kinesiologo_nombre || pautaConKine?.kinesiologo_nombre || '').trim();
  }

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

  const [me, setMe] = useState(null);
  const [pautasCache, setPautasCache] = useState([]);
  const [recordatorioActivo, setRecordatorioActivo] = useState(true);
  const [horaRecordatorio, setHoraRecordatorio] = useState('18:30');
  const [seccionAbierta, setSeccionAbierta] = useState(null);

  const [modalHoraVisible, setModalHoraVisible] = useState(false);
  const [horaTemp, setHoraTemp] = useState(18);
  const [minutoTemp, setMinutoTemp] = useState(30);

  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [verClaves, setVerClaves] = useState(false);
  const [saving, setSaving] = useState(false);
  const [avisoModal, setAvisoModal] = useState(null);

  const toggleSeccion = (key) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSeccionAbierta((prev) => (prev === key ? null : key));
  };

  useFocusEffect(
    useCallback(() => {
      void (async () => {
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

        const homeCache = await cacheGet('home');
        if (Array.isArray(homeCache?.pautas)) {
          setPautasCache(homeCache.pautas);
        }

        try {
          const resMe = await api.get('/api/me/');
          setMe(resMe.data);
          await cacheSet('me', resMe.data);
        } catch {
          const cachedMe = await cacheGet('me');
          const respaldo = cachedMe || homeCache?.me;
          if (respaldo) setMe(respaldo);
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
        setAvisoModal({
          titulo: 'Permiso de notificaciones',
          mensaje: 'Activa las notificaciones en los ajustes de tu teléfono para recibir el aviso diario.',
          tipo: 'warning',
        });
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
      setAvisoModal({
        titulo: 'Campos incompletos',
        mensaje: 'Por favor completa ambos campos de contraseña.',
        tipo: 'warning',
      });
      return;
    }
    if (nueva.length < 6) {
      setAvisoModal({
        titulo: 'Contraseña muy corta',
        mensaje: 'La nueva contraseña debe tener al menos 6 caracteres.',
        tipo: 'warning',
      });
      return;
    }
    if (actual === nueva) {
      setAvisoModal({
        titulo: 'Sin cambios',
        mensaje: 'La nueva contraseña debe ser diferente a la contraseña actual.',
        tipo: 'warning',
      });
      return;
    }

    setSaving(true);
    try {
      await api.post('/api/cambiar-password/', { actual, nueva });
      setActual('');
      setNueva('');
      setSeccionAbierta(null);
      setAvisoModal({
        titulo: 'Contraseña actualizada',
        mensaje: 'Tu contraseña de acceso fue actualizada correctamente.',
        tipo: 'success',
      });
    } catch (e) {
      setAvisoModal({
        titulo: 'No se pudo actualizar',
        mensaje: e.response?.data?.detail || 'Verifica tu contraseña actual e inténtalo nuevamente.',
        tipo: 'danger',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSupport = () => {
    setAvisoModal({
      titulo: 'Centro de Ayuda',
      mensaje: 'Comunícate con tu centro kinesiológico al +56 9 1234 5678 o al correo soporte@kineconect.cl',
      tipo: 'info',
    });
  };

  const c = {
    bg: isDark ? '#0F172A' : '#F8FAFC',
    surface: isDark ? '#1E293B' : '#FFFFFF',
    surfaceSoft: isDark ? '#0B1220' : '#F1F5F9',
    border: isDark ? '#334155' : '#E2E8F0',
    textMain: isDark ? '#F8FAFC' : '#0F172A',
    textSub: isDark ? '#94A3B8' : '#64748B',
    accentBg: isDark ? '#082F49' : '#E0F2FE',
    accentText: isDark ? '#38BDF8' : '#0369A1',
    primary: isDark ? '#38BDF8' : '#0284C7',
    success: '#10B981',
    successBg: isDark ? '#064E3B' : '#ECFDF5',
    successText: isDark ? '#6EE7B7' : '#047857',
    warning: '#F59E0B',
    danger: isDark ? '#FCA5A5' : '#DC2626',
    logoutBg: isDark ? '#450A0A' : '#FEF2F2',
    logoutBorder: isDark ? '#7F1D1D' : '#FECACA',
    logoutText: isDark ? '#F87171' : '#DC2626',
  };

  const nombreCompleto = me
    ? capitalizarTexto(`${me.nombre || ''} ${me.apellido || ''}`) || 'Paciente'
    : 'Cargando...';
  const rutFormateado = formatearRutChileno(me?.rut);
  const generoTexto = resolverGenero(me);
  const edadTexto =
    me?.edad !== null && me?.edad !== undefined && me?.edad !== ''
      ? `${me.edad} años`
      : '';
  const iniciales = nombreCompleto
    .split(' ')
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');

  const infoKine = resolverKinesiologo(me, pautasCache);
  const labelTemaActual = mode === 'light' ? 'Claro' : mode === 'dark' ? 'Oscuro' : 'Auto';

  const colorAviso =
    avisoModal?.tipo === 'danger'
      ? c.danger
      : avisoModal?.tipo === 'warning'
        ? c.warning
        : avisoModal?.tipo === 'success'
          ? c.success
          : c.primary;

  return (
    <View style={[styles.mainWrapper, { paddingTop: insets.top, backgroundColor: c.bg }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollPadding,
          { paddingBottom: Math.max(96, insets.bottom + 72) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Tarjeta Hero del Paciente */}
        <View style={[styles.heroProfileCard, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={[styles.avatarCircle, { backgroundColor: c.accentBg, borderColor: c.primary }]}>
            <Text style={[styles.avatarInitials, { color: c.primary }]}>{iniciales || 'P'}</Text>
          </View>

          <Text style={[styles.name, { color: c.textMain }]}>{nombreCompleto}</Text>

          <View style={styles.metaPillsRow}>
            {!!rutFormateado && (
              <View style={[styles.metaPill, { backgroundColor: c.surfaceSoft }]}>
                <MaterialCommunityIcons name="card-account-details-outline" size={14} color={c.textSub} />
                <Text style={{ color: c.textSub, fontSize: 12, fontWeight: '600' }}>{rutFormateado}</Text>
              </View>
            )}
            {!!me?.email && (
              <View style={[styles.metaPill, { backgroundColor: c.surfaceSoft }]}>
                <MaterialCommunityIcons name="email-outline" size={14} color={c.textSub} />
                <Text style={{ color: c.textSub, fontSize: 12, fontWeight: '600' }}>{me.email}</Text>
              </View>
            )}
            {!!generoTexto && (
              <View style={[styles.metaPill, { backgroundColor: c.surfaceSoft }]}>
                <MaterialCommunityIcons name="account-heart-outline" size={14} color={c.primary} />
                <Text style={{ color: c.textSub, fontSize: 12, fontWeight: '600' }}>
                  Género: {generoTexto}
                </Text>
              </View>
            )}
            {!!edadTexto && (
              <View style={[styles.metaPill, { backgroundColor: c.surfaceSoft }]}>
                <MaterialCommunityIcons name="calendar-account-outline" size={14} color={c.primary} />
                <Text style={{ color: c.textSub, fontSize: 12, fontWeight: '600' }}>
                  Edad: {edadTexto}
                </Text>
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
              size={18}
              color={infoKine.asignado ? c.accentText : c.textSub}
            />
            <Text style={{ color: infoKine.asignado ? c.accentText : c.textSub, fontSize: 13, fontWeight: '700' }}>
              {infoKine.asignado ? `Kinesiólogo: ${infoKine.nombre}` : 'Sin kinesiólogo asignado'}
            </Text>
          </View>
        </View>

        {/* Tarjeta 1: Recordatorio Diario */}
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={styles.cardHeader}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => toggleSeccion('alarma')}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
            >
              <View style={[styles.iconBadge, { backgroundColor: c.accentBg }]}>
                <MaterialCommunityIcons name="bell-ring-outline" size={18} color={c.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardTitle, { color: c.textMain }]}>Recordatorio Diario</Text>
                <Text style={[styles.cardSubtitle, { color: c.textSub }]}>
                  {recordatorioActivo ? `Activo a las ${horaRecordatorio} hrs (toca para cambiar)` : 'Desactivado'}
                </Text>
              </View>
            </TouchableOpacity>

            <Switch
              value={recordatorioActivo}
              onValueChange={(val) => {
                void guardarRecordatorio(val, horaRecordatorio);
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
                          onPress={() => guardarRecordatorio(true, hora)}
                          style={[
                            styles.themeOption,
                            {
                              backgroundColor: activo ? c.primary : c.surfaceSoft,
                              borderColor: activo ? c.primary : c.border,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              color: activo ? (isDark ? '#0F172A' : '#FFFFFF') : c.textMain,
                              fontWeight: '700',
                              fontSize: 12.5,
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
                    style={[
                      styles.customTimeBtn,
                      { backgroundColor: c.accentBg, borderColor: c.primary },
                    ]}
                  >
                    <MaterialCommunityIcons name="clock-edit-outline" size={18} color={c.primary} />
                    <Text style={{ color: c.accentText, fontWeight: '700', fontSize: 13 }}>
                      Personalizar hora exacta ({horaRecordatorio} hrs)
                    </Text>
                  </TouchableOpacity>
                </>
              ) : (
                <Text style={{ color: c.textSub, fontSize: 12.5 }}>
                  Activa el interruptor superior para configurar tu recordatorio diario.
                </Text>
              )}
            </View>
          )}
        </View>

        {/* Tarjeta 2: Apariencia */}
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => toggleSeccion('apariencia')}
            style={styles.cardHeader}
          >
            <View style={[styles.iconBadge, { backgroundColor: c.accentBg }]}>
              <MaterialCommunityIcons name="palette-outline" size={18} color={c.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: c.textMain }]}>Apariencia</Text>
              <Text style={[styles.cardSubtitle, { color: c.textSub }]}>
                Tema: {labelTemaActual}
              </Text>
            </View>
            <MaterialCommunityIcons
              name={seccionAbierta === 'apariencia' ? 'chevron-up' : 'chevron-down'}
              size={22}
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
                      onPress={() => setMode(opt.id)}
                      style={[
                        styles.themeOption,
                        {
                          backgroundColor: activo ? c.primary : c.surfaceSoft,
                          borderColor: activo ? c.primary : c.border,
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={opt.icon}
                        size={18}
                        color={activo ? (isDark ? '#0F172A' : '#FFFFFF') : c.textSub}
                      />
                      <Text
                        style={{
                          color: activo ? (isDark ? '#0F172A' : '#FFFFFF') : c.textMain,
                          fontWeight: '700',
                          fontSize: 13,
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

        {/* Tarjeta 3: Seguridad */}
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => toggleSeccion('seguridad')}
            style={styles.cardHeader}
          >
            <View style={[styles.iconBadge, { backgroundColor: c.accentBg }]}>
              <MaterialCommunityIcons name="shield-lock-outline" size={18} color={c.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: c.textMain }]}>Seguridad</Text>
              <Text style={[styles.cardSubtitle, { color: c.textSub }]}>Cambiar contraseña de acceso</Text>
            </View>
            <MaterialCommunityIcons
              name={seccionAbierta === 'seguridad' ? 'chevron-up' : 'chevron-down'}
              size={22}
              color={c.textSub}
            />
          </TouchableOpacity>

          {seccionAbierta === 'seguridad' && (
            <View style={[styles.accordionBody, { borderTopColor: c.border, gap: 10 }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
                <TouchableOpacity
                  onPress={() => setVerClaves((v) => !v)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}
                >
                  <MaterialCommunityIcons
                    name={verClaves ? 'eye-off-outline' : 'eye-outline'}
                    size={18}
                    color={c.textSub}
                  />
                  <Text style={{ color: c.textSub, fontSize: 12, fontWeight: '600' }}>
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
                contentStyle={{ paddingVertical: 4 }}
              >
                Actualizar Contraseña
              </Button>
            </View>
          )}
        </View>

        {/* Tarjeta 4: Privacidad y Protección de Datos Clínicos */}
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => toggleSeccion('privacidad')}
            style={styles.cardHeader}
          >
            <View style={[styles.iconBadge, { backgroundColor: c.successBg }]}>
              <MaterialCommunityIcons name="shield-check-outline" size={18} color={c.success} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: c.textMain }]}>Privacidad y Datos Clínicos</Text>
              <Text style={[styles.cardSubtitle, { color: c.textSub }]}>
                Resguardo legal y confidencialidad médica
              </Text>
            </View>
            <MaterialCommunityIcons
              name={seccionAbierta === 'privacidad' ? 'chevron-up' : 'chevron-down'}
              size={22}
              color={c.textSub}
            />
          </TouchableOpacity>

          {seccionAbierta === 'privacidad' && (
            <View style={[styles.accordionBody, { borderTopColor: c.border, gap: 10 }]}>
              <View style={[styles.privacyBox, { backgroundColor: c.surfaceSoft, borderColor: c.border }]}>
                <Text style={{ color: c.textMain, fontSize: 12.5, fontWeight: '700', marginBottom: 4 }}>
                  Protección de Datos Personales y Sensibles
                </Text>
                <Text style={{ color: c.textSub, fontSize: 12, lineHeight: 18 }}>
                  Tus datos personales, identidad de género y registros clínicos (dolor EVA, esfuerzo Borg y adherencia) están protegidos bajo la Ley N° 19.628 sobre Protección de la Vida Privada y la Ley N° 21.719 de Protección de Datos Personales.
                </Text>
              </View>

              <View style={styles.privacyBulletRow}>
                <MaterialCommunityIcons name="account-lock-outline" size={16} color={c.primary} />
                <Text style={{ color: c.textSub, fontSize: 12, flex: 1, lineHeight: 17 }}>
                  Acceso segmentado: únicamente tu kinesiólogo asignado puede revisar tus pautas y reportes.
                </Text>
              </View>

              <View style={styles.privacyBulletRow}>
                <MaterialCommunityIcons name="heart-pulse" size={16} color={c.success} />
                <Text style={{ color: c.textSub, fontSize: 12, flex: 1, lineHeight: 17 }}>
                  Atención inclusiva y equitativa: tu identidad de género se respeta sin condicionar ni restringir tus tratamientos kinésicos.
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Soporte */}
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={handleSupport}
          style={[styles.supportCard, { backgroundColor: c.surface, borderColor: c.border }]}
        >
          <View style={[styles.iconBadge, { backgroundColor: c.accentBg }]}>
            <MaterialCommunityIcons name="help-circle-outline" size={20} color={c.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.textMain, fontWeight: '700', fontSize: 14.5 }}>
              Centro de Ayuda y Soporte
            </Text>
            <Text style={{ color: c.textSub, fontSize: 12.5 }}>
              Contacto directo con tu equipo kinesiológico
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={22} color={c.textSub} />
        </TouchableOpacity>

        {/* Cerrar Sesión */}
        <Button
          mode="outlined"
          icon="logout"
          onPress={logout}
          textColor={c.logoutText}
          style={[styles.logoutButton, { backgroundColor: c.logoutBg, borderColor: c.logoutBorder }]}
          contentStyle={{ paddingVertical: 6 }}
        >
          Cerrar sesión
        </Button>
      </ScrollView>

      {/* Modal Selector de Hora Exacta */}
      <Modal
        visible={modalHoraVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalHoraVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[styles.modalTitle, { color: c.textMain }]}>Elegir Hora de Recordatorio</Text>
            <Text style={[styles.modalSub, { color: c.textSub }]}>
              Ajusta la hora exacta en formato 24 hrs
            </Text>

            <View style={styles.pickerRow}>
              <View style={styles.pickerCol}>
                <TouchableOpacity
                  onPress={() => setHoraTemp((h) => (h + 1) % 24)}
                  style={[styles.stepBtn, { backgroundColor: c.surfaceSoft, borderColor: c.border }]}
                >
                  <MaterialCommunityIcons name="chevron-up" size={24} color={c.primary} />
                </TouchableOpacity>
                <View style={[styles.timeBox, { backgroundColor: c.accentBg, borderColor: c.primary }]}>
                  <Text style={{ color: c.primary, fontSize: 30, fontWeight: '900' }}>
                    {String(horaTemp).padStart(2, '0')}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setHoraTemp((h) => (h - 1 + 24) % 24)}
                  style={[styles.stepBtn, { backgroundColor: c.surfaceSoft, borderColor: c.border }]}
                >
                  <MaterialCommunityIcons name="chevron-down" size={24} color={c.primary} />
                </TouchableOpacity>
                <Text style={{ color: c.textSub, fontSize: 11, fontWeight: '600', marginTop: 4 }}>Horas</Text>
              </View>

              <Text style={{ color: c.textMain, fontSize: 28, fontWeight: '900', marginBottom: 18 }}>:</Text>

              <View style={styles.pickerCol}>
                <TouchableOpacity
                  onPress={() => setMinutoTemp((m) => (m + 1) % 60)}
                  style={[styles.stepBtn, { backgroundColor: c.surfaceSoft, borderColor: c.border }]}
                >
                  <MaterialCommunityIcons name="chevron-up" size={24} color={c.primary} />
                </TouchableOpacity>
                <View style={[styles.timeBox, { backgroundColor: c.accentBg, borderColor: c.primary }]}>
                  <Text style={{ color: c.primary, fontSize: 30, fontWeight: '900' }}>
                    {String(minutoTemp).padStart(2, '0')}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setMinutoTemp((m) => (m - 1 + 60) % 60)}
                  style={[styles.stepBtn, { backgroundColor: c.surfaceSoft, borderColor: c.border }]}
                >
                  <MaterialCommunityIcons name="chevron-down" size={24} color={c.primary} />
                </TouchableOpacity>
                <Text style={{ color: c.textSub, fontSize: 11, fontWeight: '600', marginTop: 4 }}>Minutos</Text>
              </View>
            </View>

            <View style={[styles.themeGrid, { marginTop: 12 }]}>
              {[0, 15, 30, 45].map((min) => {
                const activo = minutoTemp === min;
                return (
                  <TouchableOpacity
                    key={min}
                    onPress={() => setMinutoTemp(min)}
                    style={[
                      styles.themeOption,
                      {
                        backgroundColor: activo ? c.primary : c.surfaceSoft,
                        borderColor: activo ? c.primary : c.border,
                        paddingVertical: 7,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: activo ? (isDark ? '#0F172A' : '#FFFFFF') : c.textMain,
                        fontWeight: '700',
                        fontSize: 12,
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

      {/* Modal de Avisos Oscuro */}
      <Modal
        visible={Boolean(avisoModal)}
        transparent
        animationType="fade"
        onRequestClose={() => setAvisoModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: c.surface, borderColor: c.border, gap: 10 }]}>
            <Text style={{ color: colorAviso, fontSize: 17, fontWeight: '800' }}>
              {avisoModal?.titulo}
            </Text>
            <Text style={{ color: c.textMain, fontSize: 14, lineHeight: 20 }}>
              {avisoModal?.mensaje}
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 6 }}>
              <Button
                mode="contained"
                onPress={() => setAvisoModal(null)}
                buttonColor={colorAviso}
                textColor={isDark ? '#0F172A' : '#FFFFFF'}
                style={{ borderRadius: 12 }}
              >
                Entendido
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
  privacyBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  privacyBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 2,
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