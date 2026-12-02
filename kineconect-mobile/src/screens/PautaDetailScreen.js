import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Button, ProgressBar, Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import EmptyState from '../components/EmptyState';
import EvaModal from '../components/EvaModal';
import Skeleton from '../components/Skeleton';
import { API_URL } from '../constants/config';
import { useAccessibility } from '../context/AccessibilityContext';
import api from '../services/api';
import { cacheGet, cacheSet, enviarFeedback } from '../services/offline';

/* ───────────── Helpers ───────────── */

function norm(txt) {
  return String(txt ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function capitalizarOracion(texto) {
  const limpio = String(texto ?? '').trim();
  if (!limpio) return '';
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

function humanizarLenguajePaciente(texto) {
  if (!texto) return '';
  return String(texto)
    .replace(/\bel occipucio\b/gi, 'la nuca')
    .replace(/\bdel occipucio\b/gi, 'de la nuca')
    .replace(/\boccipucio\b/gi, 'nuca')
    .replace(/\ben sedente\b/gi, 'sentado')
    .replace(/\bsedente\b/gi, 'sentado')
    .replace(/\ben supino\b/gi, 'acostado boca arriba')
    .replace(/\bdecúbito supino\b/gi, 'acostado boca arriba')
    .replace(/\bdecúbito prono\b/gi, 'acostado boca abajo')
    .replace(/\bdecúbito lateral\b/gi, 'acostado de lado')
    .replace(/\bel esternocleidomastoideo\b/gi, 'los músculos laterales del cuello')
    .replace(/\bdel esternocleidomastoideo\b/gi, 'de los músculos laterales del cuello')
    .replace(/\besternocleidomastoideo\b/gi, 'músculos laterales del cuello')
    .replace(/\bmetacarpofalángica\b/gi, 'de los nudillos');
}

function formatearFechaHora(isoStr) {
  if (!isoStr) return '';
  const fecha = new Date(isoStr);
  if (Number.isNaN(fecha.getTime())) return '';
  return fecha.toLocaleString('es-CL', {
    timeZone: 'America/Santiago',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function capitalizarNombre(texto) {
  if (!texto || typeof texto !== 'string') return '';
  const limpio = texto.trim();
  if (!limpio) return '';
  return limpio
    .split(/\s+/)
    .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1).toLowerCase())
    .join(' ');
}

function resolverAutorKinesiologo(pauta, respuestaItem = null) {
  const nombrePaciente = norm(pauta?.paciente_nombre);
  const candidatos = [respuestaItem?.kinesiologo_nombre, pauta?.kinesiologo_nombre];
  for (const cand of candidatos) {
    const limpio = capitalizarNombre(cand);
    if (limpio && norm(limpio) !== 'kineconnect' && (!nombrePaciente || norm(limpio) !== nombrePaciente)) {
      return limpio;
    }
  }
  return 'tu Kinesiólogo';
}

function ordenarRespuestasRecientes(items = []) {
  return [...items].sort((a, b) => {
    const tA = new Date(a?.fecha_respuesta || a?.fecha_ejecucion || 0).getTime();
    const tB = new Date(b?.fecha_respuesta || b?.fecha_ejecucion || 0).getTime();
    return (Number.isNaN(tB) ? 0 : tB) - (Number.isNaN(tA) ? 0 : tA);
  });
}

function resolverMediaUrl(item, extra = {}) {
  const ej = item?.ejercicio && typeof item.ejercicio === 'object' ? item.ejercicio : {};
  const raw =
    item?.media_url ||
    item?.video ||
    item?.video_url ||
    ej?.media_url ||
    ej?.video ||
    ej?.video_url ||
    extra?.video ||
    extra?.media_url ||
    '';

  if (!raw || typeof raw !== 'string') return '';
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  const base = API_URL.replace(/\/+$/, '');
  return `${base}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function obtenerDescansoPorIntensidad(item, extra = {}) {
  const ej = item?.ejercicio && typeof item.ejercicio === 'object' ? item.ejercicio : {};
  const dificultadRaw = item?.dificultad || ej?.dificultad || extra?.dificultad || 'Básico';
  const dif = norm(dificultadRaw);

  let recomendado = 30;
  if (dif.includes('avanzad')) recomendado = 60;
  else if (dif.includes('intermedi')) recomendado = 45;

  const prescrito = Number(item?.tiempo_descanso_segundos ?? item?.descanso_seg ?? 0);
  const segundos = Number.isFinite(prescrito) && prescrito > 0 ? prescrito : recomendado;

  return { segundos, dificultad: dificultadRaw };
}

function parsearPasosClinicos(descripcion) {
  if (!descripcion) return [];
  const claves = ['Posición inicial:', 'Ejecución:', 'Ritmo y respiración:', 'Precaución postural:'];
  const texto = humanizarLenguajePaciente(String(descripcion));
  const bloques = [];

  claves.forEach((clave, idx) => {
    const pos = texto.indexOf(clave);
    if (pos === -1) return;
    let fin = texto.length;
    for (let j = idx + 1; j < claves.length; j++) {
      const nextPos = texto.indexOf(claves[j]);
      if (nextPos !== -1 && nextPos < fin) fin = nextPos;
    }
    const contenido = capitalizarOracion(texto.slice(pos + clave.length, fin));
    if (contenido) {
      bloques.push({ titulo: clave.replace(':', ''), contenido });
    }
  });

  if (bloques.length === 0 && texto.trim()) {
    bloques.push({ titulo: 'Cómo realizarlo', contenido: capitalizarOracion(texto) });
  }
  return bloques;
}

function iconoPaso(titulo) {
  const t = norm(titulo);
  if (t.includes('posicion')) return 'human-handsdown';
  if (t.includes('ejecucion')) return 'play-circle-outline';
  if (t.includes('ritmo')) return 'lungs';
  if (t.includes('precaucion')) return 'alert-outline';
  return 'information-outline';
}

function minutosEstimados(ejercicios) {
  const segs = ejercicios.reduce((acc, ej) => {
    const porSerie = ej.unidad === 'SEG' ? ej.repeticiones : ej.repeticiones * 3;
    return acc + ej.series * porSerie + Math.max(0, ej.series - 1) * ej.descanso;
  }, 0);
  return Math.max(1, Math.round(segs / 60));
}

function construirGuionVozEjercicio(ej) {
  if (!ej) return '';
  const dosis =
    ej.unidad === 'SEG'
      ? `${ej.series} ${ej.series === 1 ? 'serie' : 'series'} de ${ej.repeticiones} segundos`
      : `${ej.series} ${ej.series === 1 ? 'serie' : 'series'} de ${ej.repeticiones} repeticiones`;

  const pasosTexto =
    ej.pasos && ej.pasos.length > 0
      ? ej.pasos.map((p) => `${p.titulo}: ${p.contenido}`).join('. ')
      : 'Ejecuta el movimiento de forma lenta y controlada, sin dolor agudo.';

  return `${ej.nombre}. Zona ${ej.zona}. Dosificación: ${dosis}, con ${ej.descanso} segundos de descanso. ${pasosTexto}`;
}

async function hablarEnEspanol(texto, onDone) {
  if (!texto) return;
  try {
    await Speech.stop();
    const frases = String(texto)
      .split(/\.\s+/)
      .map((f) => f.trim())
      .filter(Boolean);

    if (frases.length === 0) {
      if (onDone) onDone();
      return;
    }

    let indice = 0;
    const hablarSiguiente = () => {
      if (indice >= frases.length) {
        if (onDone) onDone();
        return;
      }
      const fraseActual = frases[indice++];
      Speech.speak(fraseActual, {
        language: 'es-ES',
        rate: 0.95,
        pitch: 1.0,
        onDone: hablarSiguiente,
        onError: () => {
          Speech.speak(fraseActual, {
            rate: 0.95,
            onDone: hablarSiguiente,
            onError: onDone,
          });
        },
      });
    };

    hablarSiguiente();
  } catch {
    if (onDone) onDone();
  }
}

async function fetchTodosLosEjercicios() {
  const rutas = ['/api/ejercicios/', '/api/v1/ejercicios/'];
  for (const ruta of rutas) {
    try {
      const res = await api.get(ruta);
      const data = res?.data;
      if (Array.isArray(data)) return data;
      if (data && Array.isArray(data.results)) {
        const acumulados = [...data.results];
        let nextUrl = data.next;
        let guard = 0;
        while (nextUrl && guard < 10) {
          guard++;
          const segura = nextUrl.replace(/^http:\/\//i, 'https://');
          const pag = await api.get(segura);
          if (pag?.data && Array.isArray(pag.data.results)) {
            acumulados.push(...pag.data.results);
            nextUrl = pag.data.next;
          } else {
            break;
          }
        }
        return acumulados;
      }
    } catch {
      // Intenta la siguiente ruta disponible
    }
  }
  return [];
}

function VideoMedia({ uri, isDark, borderColor, primaryColor, fs }) {
  const [reproduciendo, setReproduciendo] = useState(false);

  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
  });

  useEffect(() => {
    setReproduciendo(false);
    try {
      player.pause();
      player.currentTime = 0;
    } catch {
      // Ignora si el reproductor aún está inicializando
    }
  }, [uri, player]);

  const alternarVideo = () => {
    Haptics.selectionAsync();
    if (reproduciendo) {
      player.pause();
      setReproduciendo(false);
    } else {
      player.play();
      setReproduciendo(true);
    }
  };

  return (
    <View style={styles.mediaWrapper}>
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={alternarVideo}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel={
          reproduciendo
            ? 'Pausar demostración visual del ejercicio'
            : 'Reproducir demostración visual del ejercicio'
        }
        style={[
          styles.mediaFrame,
          {
            backgroundColor: isDark ? '#09111E' : '#E2E8F0',
            borderColor,
          },
        ]}
      >
        <VideoView
          player={player}
          style={styles.media}
          nativeControls={false}
          allowsFullscreen={false}
          allowsPictureInPicture={false}
          contentFit="contain"
        />

        {!reproduciendo && (
          <View style={styles.mediaOverlay} pointerEvents="none">
            <View style={[styles.playCircleBtn, { backgroundColor: primaryColor }]}>
              <MaterialCommunityIcons name="play" size={32} color={isDark ? '#0F172A' : '#FFFFFF'} />
            </View>
            <View style={styles.mediaHintPill}>
              <Text style={{ color: '#F8FAFC', fontSize: fs(12.5), fontWeight: '800' }}>
                Ver demostración
              </Text>
            </View>
          </View>
        )}

        {reproduciendo && (
          <View style={styles.pauseCornerBadge} pointerEvents="none">
            <MaterialCommunityIcons name="pause" size={16} color="#F8FAFC" />
            <Text style={{ color: '#F8FAFC', fontSize: fs(11.5), fontWeight: '700' }}>Toca para pausar</Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
}

/* ───────────── Pantalla ───────────── */

export default function PautaDetailScreen({ route, navigation }) {
  const {
    id,
    pautaInicial = null,
    soloConsulta: soloConsultaParam = false,
    bloqueadaHoy: bloqueadaHoyParam = false,
  } = route.params;
  const theme = useTheme();
  const isDark = theme.dark;
  const { openPanel, fs, prefs } = useAccessibility();
  const insets = useSafeAreaInsets();

  const c = {
    bg: isDark ? '#0F172A' : '#F8FAFC',
    surface: isDark ? '#172033' : '#FFFFFF',
    surfaceSoft: isDark ? '#0B1220' : '#F1F5F9',
    border: prefs.highContrast
      ? (isDark ? '#38BDF8' : '#0284C7')
      : (isDark ? '#2A3A52' : '#E2E8F0'),
    textMain: isDark ? '#F8FAFC' : '#0F172A',
    textSub: isDark ? '#CBD5E1' : '#475569',
    accentBg: isDark ? 'rgba(56, 189, 248, 0.14)' : '#E0F2FE',
    accentText: isDark ? '#BAE6FD' : '#0369A1',
    primary: isDark ? '#38BDF8' : '#0284C7',
    success: '#10B981',
    successBg: isDark ? 'rgba(16, 185, 129, 0.16)' : '#D1FAE5',
    warning: '#F59E0B',
    warningBg: isDark ? 'rgba(245, 158, 11, 0.14)' : '#FEF3C7',
    danger: isDark ? '#FCA5A5' : '#DC2626',
    dangerBg: isDark ? 'rgba(239, 68, 68, 0.16)' : '#FEE2E2',
    dangerBorder: isDark ? 'rgba(239, 68, 68, 0.6)' : '#FCA5A5',
  };

  const bWidth = prefs.highContrast ? 2 : 1;

  const sombra = {
    shadowColor: '#000',
    shadowOpacity: isDark ? 0.35 : 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  };

  const scrollRef = useRef(null);

  const [pauta, setPauta] = useState(pautaInicial);
  const [catalogoMap, setCatalogoMap] = useState({});
  const [respuestasPauta, setRespuestasPauta] = useState([]);
  const [error, setError] = useState(false);
  const [metaCumplidaApi, setMetaCumplidaApi] = useState(Boolean(soloConsultaParam));
  const [completadaHoyApi, setCompletadaHoyApi] = useState(
    Boolean(bloqueadaHoyParam) || Boolean(pautaInicial?.completada_hoy),
  );

  const [seriesHechas, setSeriesHechas] = useState({});
  const [modoGuiado, setModoGuiado] = useState(false);
  const [indiceActual, setIndiceActual] = useState(0);
  const [leyendoVoz, setLeyendoVoz] = useState(false);

  // Temporizador de descanso entre series
  const [descansoRestante, setDescansoRestante] = useState(null);
  const [descansoTotal, setDescansoTotal] = useState(0);

  // Cuenta previa 3-2-1 y temporizador activo de ejecución (SEG)
  const [cuentaPrevia, setCuentaPrevia] = useState(null);
  const [tiempoEjecucionRestante, setTiempoEjecucionRestante] = useState(null);
  const [ejecucionTotal, setEjecucionTotal] = useState(0);
  const [ejecucionPausada, setEjecucionPausada] = useState(false);

  // Modal de cierre / emergencia y modal oscuro de confirmación final
  const [evaOpen, setEvaOpen] = useState(false);
  const [detencionPorDolor, setDetencionPorDolor] = useState(false);
  const [sending, setSending] = useState(false);
  const [resultadoCierre, setResultadoCierre] = useState(null);

  const detenerVoz = useCallback(() => {
    try {
      Speech.stop();
    } catch {
      // Ignora si no había lectura activa
    }
    setLeyendoVoz(false);
  }, []);

  useEffect(() => {
    return () => {
      try {
        Speech.stop();
      } catch {
        // Limpieza al desmontar pantalla
      }
    };
  }, []);

  const cargar = useCallback(async () => {
    setError(false);
    try {
      const [resPauta, listaEj, resMe, resFb] = await Promise.all([
        api.get(`/api/pautas/${id}/`),
        fetchTodosLosEjercicios(),
        api.get('/api/me/').catch(() => null),
        api.get(`/api/v1/feedback/?pauta=${id}`).catch(() => ({ data: [] })),
      ]);

      setPauta(resPauta.data);
      cacheSet(`pauta_${id}`, resPauta.data);

      const rawFb = resFb?.data?.results ?? resFb?.data ?? [];
      const filtradas = Array.isArray(rawFb)
        ? ordenarRespuestasRecientes(
            rawFb.filter(
              (item) =>
                Number(item?.pauta) === Number(id) &&
                item?.respuesta_kinesiologo &&
                String(item.respuesta_kinesiologo).trim().length > 0,
            ),
          )
        : [];
      setRespuestasPauta(filtradas);
      cacheSet(`pauta_feedback_${id}`, filtradas);

      if (resPauta?.data) {
        if (resPauta.data.completada_hoy != null) {
          setCompletadaHoyApi(Boolean(resPauta.data.completada_hoy));
        }
        if (resPauta.data.sesiones_semana != null) {
          const metaP = Math.max(1, Number(resPauta.data.frecuencia_semanal || resPauta.data.meta_semanal || 3));
          setMetaCumplidaApi(Number(resPauta.data.sesiones_semana) >= metaP);
        }
      } else if (resMe?.data) {
        const meta = Math.max(1, Number(resMe.data.meta_semanal || 3));
        const sem = Number(resMe.data.sesiones_semana || 0);
        setMetaCumplidaApi(sem >= meta);
      }

      if (listaEj.length > 0) {
        const mapa = {};
        listaEj.forEach((ej) => {
          if (ej.id) mapa[`id_${ej.id}`] = ej;
          if (ej.nombre) mapa[`nom_${norm(ej.nombre)}`] = ej;
        });
        setCatalogoMap(mapa);
        cacheSet('catalogo_ejercicios_map_v2', mapa);
      } else {
        const cachedMap = await cacheGet('catalogo_ejercicios_map_v2');
        if (cachedMap) setCatalogoMap(cachedMap);
      }
    } catch {
      const [cachedPauta, cachedMap, cachedFb, homeCache] = await Promise.all([
        cacheGet(`pauta_${id}`),
        cacheGet('catalogo_ejercicios_map_v2'),
        cacheGet(`pauta_feedback_${id}`),
        cacheGet('home'),
      ]);
      if (cachedMap) setCatalogoMap(cachedMap);
      if (Array.isArray(cachedFb)) setRespuestasPauta(ordenarRespuestasRecientes(cachedFb));

      const pautaDesdeHome = Array.isArray(homeCache?.pautas)
        ? homeCache.pautas.find((item) => Number(item?.id) === Number(id))
        : null;
      const respaldo = cachedPauta || pautaInicial || pautaDesdeHome;

      if (respaldo) {
        setPauta(respaldo);
        if (respaldo.completada_hoy) setCompletadaHoyApi(true);
      } else {
        setError(true);
      }
    }
  }, [id, pautaInicial]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const ejercicios = useMemo(() => {
    const rawList = pauta?.ejercicios_detalle || pauta?.ejercicios || [];
    return rawList.map((item, idx) => {
      const ejObj = item.ejercicio && typeof item.ejercicio === 'object' ? item.ejercicio : {};
      const ejId = typeof item.ejercicio === 'number' ? item.ejercicio : item.ejercicio_id || ejObj.id;
      const nombre = item.nombre || item.ejercicio_nombre || ejObj.nombre || 'Ejercicio terapéutico';

      const extra = (ejId && catalogoMap[`id_${ejId}`]) || catalogoMap[`nom_${norm(nombre)}`] || {};

      const series = Math.max(1, Number(item.series || 3));
      const repeticiones = Math.max(1, Number(item.repeticiones || 10));
      const unidad = String(item.unidad_medida || 'REPS').toUpperCase() === 'SEG' ? 'SEG' : 'REPS';
      const zona = item.zona_cuerpo || item.zona || ejObj.zona_cuerpo || extra.zona_cuerpo || 'General';
      const descripcion = item.descripcion || ejObj.descripcion || extra.descripcion || '';
      const mediaUrl = resolverMediaUrl(item, extra);
      const { segundos, dificultad } = obtenerDescansoPorIntensidad(item, extra);

      return {
        key: String(item.id ?? idx),
        nombre,
        series,
        repeticiones,
        unidad,
        zona,
        pasos: parsearPasosClinicos(descripcion),
        mediaUrl,
        descanso: segundos,
        dificultad,
      };
    });
  }, [pauta, catalogoMap]);

  // Efecto para temporizador de descanso con aviso de voz en los últimos 3 segundos
  useEffect(() => {
    if (descansoRestante === null) return;
    if (descansoRestante <= 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      hablarEnEspanol('Descanso terminado. Continúa cuando estés listo.');
      setDescansoRestante(null);
      return;
    }
    if (descansoRestante === 3) {
      hablarEnEspanol('Tres, dos, uno');
    }
    const timer = setTimeout(() => setDescansoRestante((prev) => (prev !== null ? prev - 1 : null)), 1000);
    return () => clearTimeout(timer);
  }, [descansoRestante]);

  // Efecto para cuenta previa 3, 2, 1 hablada antes de iniciar el sostén
  useEffect(() => {
    if (cuentaPrevia === null) return;
    if (cuentaPrevia <= 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      hablarEnEspanol('Comienza');
      const ejActual = ejercicios[indiceActual];
      setCuentaPrevia(null);
      if (ejActual) {
        setEjecucionTotal(ejActual.repeticiones);
        setTiempoEjecucionRestante(ejActual.repeticiones);
        setEjecucionPausada(false);
      }
      return;
    }
    const palabras = { 3: 'Tres', 2: 'Dos', 1: 'Uno' };
    if (palabras[cuentaPrevia]) {
      hablarEnEspanol(palabras[cuentaPrevia]);
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const timer = setTimeout(() => setCuentaPrevia((prev) => (prev !== null ? prev - 1 : null)), 1000);
    return () => clearTimeout(timer);
  }, [cuentaPrevia, ejercicios, indiceActual]);

  // Efecto para temporizador de ejecución por tiempo (SEG) con aviso hablado final
  useEffect(() => {
    if (tiempoEjecucionRestante === null || ejecucionPausada) return;
    if (tiempoEjecucionRestante <= 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      hablarEnEspanol('Serie completada.');
      setTiempoEjecucionRestante(null);
      setEjecucionPausada(false);
      const ejActual = ejercicios[indiceActual];
      if (ejActual) {
        completarSiguienteSerie(ejActual);
      }
      return;
    }
    if (tiempoEjecucionRestante === 3) {
      hablarEnEspanol('Tres, dos, uno');
    }
    const timer = setTimeout(() => {
      setTiempoEjecucionRestante((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [tiempoEjecucionRestante, ejecucionPausada, ejercicios, indiceActual]);

  // Limpia temporizadores y lectura de voz al cambiar de ejercicio o salir de vista guiada
  useEffect(() => {
    detenerVoz();
    setDescansoRestante(null);
    setDescansoTotal(0);
    setCuentaPrevia(null);
    setTiempoEjecucionRestante(null);
    setEjecucionPausada(false);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [indiceActual, modoGuiado, detenerVoz]);

  if (error) {
    return (
      <View style={[styles.screen, { backgroundColor: c.bg, paddingBottom: insets.bottom }]}>
        <EmptyState icon="wifi-off" title="No pudimos cargar la pauta" onRetry={cargar} />
      </View>
    );
  }

  if (!pauta) {
    return (
      <View style={[styles.screen, { backgroundColor: c.bg }]}>
        <ScrollView
          contentContainerStyle={[
            styles.container,
            { paddingTop: 16, paddingBottom: Math.max(56, insets.bottom + 32) },
          ]}
        >
          <Skeleton height={90} />
          <Skeleton height={240} />
        </ScrollView>
      </View>
    );
  }

  const bloqueadaHastaManana = Boolean(bloqueadaHoyParam) || completadaHoyApi;
  const metaSemanalPauta = Math.max(1, Number(pauta?.frecuencia_semanal || pauta?.meta_semanal || 3));
  const esSoloConsulta = Boolean(soloConsultaParam) || metaCumplidaApi || bloqueadaHastaManana;

  const totalEjercicios = ejercicios.length;
  const totalSeries = ejercicios.reduce((acc, ej) => acc + ej.series, 0);
  const seriesCompletadas = ejercicios.reduce((acc, ej) => acc + (seriesHechas[ej.key]?.length || 0), 0);
  const ejerciciosCompletados = ejercicios.filter((ej) => (seriesHechas[ej.key]?.length || 0) >= ej.series).length;
  const rutinaCompleta = totalEjercicios > 0 && ejerciciosCompletados === totalEjercicios;
  const progresoGlobal = totalSeries > 0 ? seriesCompletadas / totalSeries : 0;

  const alternarLecturaEjercicio = (ej) => {
    if (leyendoVoz) {
      detenerVoz();
      return;
    }
    const guion = construirGuionVozEjercicio(ej);
    setLeyendoVoz(true);
    Haptics.selectionAsync();
    hablarEnEspanol(guion, () => setLeyendoVoz(false));
  };

  const iniciarDescanso = (seg) => {
    detenerVoz();
    setDescansoTotal(seg);
    setDescansoRestante(seg);
    hablarEnEspanol(`Descansa ${seg} segundos`);
  };

  const iniciarCronometroEjercicio = () => {
    if (esSoloConsulta) return;
    detenerVoz();
    setDescansoRestante(null);
    setEjecucionPausada(false);
    setCuentaPrevia(3);
  };

  function completarSiguienteSerie(ej) {
    if (esSoloConsulta) return;
    const actuales = seriesHechas[ej.key] || [];
    if (actuales.length >= ej.series) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const siguienteIdx = actuales.length;
    const nuevas = [...actuales, siguienteIdx];
    setSeriesHechas((prev) => ({ ...prev, [ej.key]: nuevas }));

    const esUltimaSerieFinal = nuevas.length >= ej.series && indiceActual === totalEjercicios - 1;
    if (!esUltimaSerieFinal && ej.descanso > 0) {
      iniciarDescanso(ej.descanso);
    }
    if (nuevas.length >= ej.series && indiceActual < totalEjercicios - 1) {
      setTimeout(() => {
        setIndiceActual((prev) => Math.min(totalEjercicios - 1, prev + 1));
      }, 450);
    }
  }

  const abrirEvaluacionNormal = () => {
    if (esSoloConsulta) return;
    detenerVoz();
    setDescansoRestante(null);
    setCuentaPrevia(null);
    setTiempoEjecucionRestante(null);
    setDetencionPorDolor(false);
    setEvaOpen(true);
  };

  const abrirFlujoEmergenciaDolor = () => {
    if (esSoloConsulta) return;
    detenerVoz();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    setDescansoRestante(null);
    setCuentaPrevia(null);
    setTiempoEjecucionRestante(null);
    setDetencionPorDolor(true);
    setEvaOpen(true);
  };

  const solicitarFinalizarRutina = () => {
    if (esSoloConsulta) return;
    if (seriesCompletadas === 0) {
      Alert.alert(
        'Aún no registras series',
        'Completa al menos una serie antes de finalizar la sesión, o usa el botón inferior si sentiste dolor agudo.',
      );
      return;
    }
    if (!rutinaCompleta) {
      const faltantes = totalSeries - seriesCompletadas;
      Alert.alert(
        'Tienes series pendientes',
        `Aún te faltan ${faltantes} ${faltantes === 1 ? 'serie' : 'series'} por completar. ¿Deseas finalizar la rutina de todas formas?`,
        [
          { text: 'Seguir entrenando', style: 'cancel' },
          { text: 'Finalizar igual', onPress: abrirEvaluacionNormal },
        ],
      );
      return;
    }
    abrirEvaluacionNormal();
  };

  const enviar = async (nivel, comentario) => {
    const evaNivel = Number(nivel);
    const esEmergencia = detencionPorDolor;
    const ejActual = ejercicios[indiceActual] || ejercicios[0];

    setSending(true);
    try {
      const resumen = `Series: ${seriesCompletadas}/${totalSeries} (${ejerciciosCompletados}/${totalEjercicios} ejercicios).`;
      const prefijoEmergencia =
        esEmergencia && ejActual
          ? `[DETENCIÓN POR DOLOR AGUDO en Ej. ${indiceActual + 1}: ${ejActual.nombre}] `
          : '';
      const cuerpoTexto = `${prefijoEmergencia}${(comentario || '').trim()}`.trim();
      const comentarioFinal = cuerpoTexto ? `${cuerpoTexto} | ${resumen}` : resumen;
      const sesionCompletadaFinal = esEmergencia ? false : rutinaCompleta;

      const estado = await enviarFeedback({
        pauta: pauta.id,
        nivel_dolor: evaNivel,
        comentario: comentarioFinal,
        completado: sesionCompletadaFinal,
      });

      setEvaOpen(false);
      setDetencionPorDolor(false);

      if (sesionCompletadaFinal) {
        setCompletadaHoyApi(true);
        cacheSet(`pauta_${id}`, { ...pauta, completada_hoy: true });
      }

      const estadoEnvioTexto =
        estado === 'enviado'
          ? 'Tu kinesiólogo ya recibió este reporte.'
          : 'Sin conexión: se enviará automáticamente en cuanto recuperes señal.';

      const resumenLogro = `${seriesCompletadas}/${totalSeries} series · ${ejerciciosCompletados}/${totalEjercicios} ejercicios`;

      if (esEmergencia || evaNivel >= 7) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        setResultadoCierre({
          tipo: 'alerta',
          titulo: `Sesión Detenida · Alerta Clínica (EVA ${evaNivel}/10)`,
          resumen: resumenLogro,
          mensaje: `Registramos la detención en "${ejActual?.nombre || 'tu ejercicio'}". ${estadoEnvioTexto}\n\nSuspende los ejercicios por hoy. Recuerda que KineConnect realiza seguimiento asincrónico y no reemplaza atención médica de urgencia 24/7.`,
          boton: 'Entendido',
        });
      } else if (evaNivel >= 6) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        setResultadoCierre({
          tipo: 'advertencia',
          titulo: `Dolor Elevado Registrado (EVA ${evaNivel}/10)`,
          resumen: resumenLogro,
          mensaje: `Se envió una alerta clínica para revisar la carga de tu pauta. ${estadoEnvioTexto}\n\nEvita forzar repeticiones adicionales hoy si persiste la molestia.`,
          boton: 'Entendido',
        });
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setResultadoCierre({
          tipo: 'exito',
          titulo: '¡Rutina completada!',
          resumen: resumenLogro,
          mensaje:
            estado === 'enviado'
              ? '¡Excelente trabajo! Tu sesión diaria quedó registrada y tu kinesiólogo ya puede ver tu progreso.'
              : '¡Excelente trabajo! Guardamos tu sesión y se enviará automáticamente en cuanto recuperes señal.',
          boton: 'Volver a Inicio',
        });
      }
    } catch (err) {
      const data = err?.response?.data;
      let detalle = 'No se pudo registrar el feedback. Revisa tu conexión e inténtalo de nuevo.';
      if (typeof data === 'string' && data.trim() && !data.trim().startsWith('<')) {
        detalle = data.slice(0, 220);
      } else if (Array.isArray(data) && data[0]) {
        detalle = String(data[0]);
      } else if (data && typeof data === 'object') {
        const primerValor = data.detail || data.non_field_errors || Object.values(data)[0];
        if (Array.isArray(primerValor) && primerValor[0]) {
          detalle = String(primerValor[0]);
        } else if (typeof primerValor === 'string') {
          detalle = primerValor;
        }
      }
      Alert.alert('No se pudo enviar el reporte', detalle);
    } finally {
      setSending(false);
    }
  };

  const renderModalCierreOscuro = () => {
    if (!resultadoCierre) return null;
    const esAlerta = resultadoCierre.tipo === 'alerta';
    const esAdv = resultadoCierre.tipo === 'advertencia';
    const colorIcono = esAlerta ? c.danger : esAdv ? c.warning : c.success;
    const bgIcono = esAlerta ? c.dangerBg : esAdv ? c.warningBg : c.successBg;
    const nombreIcono = esAlerta ? 'alert-octagon' : esAdv ? 'alert-circle-outline' : 'trophy';

    return (
      <Modal
        visible={Boolean(resultadoCierre)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setResultadoCierre(null);
          navigation.goBack();
        }}
      >
        <View style={styles.cierreBackdrop}>
          <View
            accessible={true}
            accessibilityViewIsModal={true}
            style={[
              styles.cierreCard,
              {
                backgroundColor: isDark ? '#111b2e' : c.surface,
                borderColor: colorIcono,
                borderWidth: 2,
              },
            ]}
          >
            <View style={[styles.cierreIconCircle, { backgroundColor: bgIcono }]}>
              <MaterialCommunityIcons name={nombreIcono} size={40} color={colorIcono} />
            </View>

            <Text style={{ color: c.textMain, fontSize: fs(20), fontWeight: '900', textAlign: 'center' }}>
              {resultadoCierre.titulo}
            </Text>

            {!!resultadoCierre.resumen && (
              <View style={[styles.resumenLogroPill, { backgroundColor: bgIcono, borderColor: colorIcono }]}>
                <MaterialCommunityIcons name="check-decagram" size={16} color={colorIcono} />
                <Text style={{ color: colorIcono, fontSize: fs(13), fontWeight: '800' }}>
                  {resultadoCierre.resumen}
                </Text>
              </View>
            )}

            <Text
              style={{
                color: c.textSub,
                fontSize: fs(14.5),
                lineHeight: fs(21),
                textAlign: 'center',
              }}
            >
              {resultadoCierre.mensaje}
            </Text>

            <Button
              mode="contained"
              onPress={() => {
                setResultadoCierre(null);
                navigation.goBack();
              }}
              buttonColor={esAlerta ? c.danger : esAdv ? c.warning : c.success}
              textColor="#FFFFFF"
              style={{ width: '100%', borderRadius: 14, marginTop: 4 }}
              contentStyle={{ paddingVertical: 6 }}
              labelStyle={{ fontWeight: '800', fontSize: fs(15) }}
            >
              {resultadoCierre.boton}
            </Button>
          </View>
        </View>
      </Modal>
    );
  };

  const renderBannerSoloConsulta = () => {
    if (!esSoloConsulta) return null;

    if (bloqueadaHastaManana && !metaCumplidaApi) {
      return (
        <View
          style={[
            styles.readOnlyBanner,
            { backgroundColor: c.warningBg, borderColor: c.warning, borderWidth: bWidth },
          ]}
        >
          <MaterialCommunityIcons name="calendar-check-outline" size={fs(21)} color={c.warning} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.warning, fontSize: fs(13.5), fontWeight: '800' }}>
              Sesión de hoy completada · Disponible mañana
            </Text>
            <Text style={{ color: c.textSub, fontSize: fs(12.5), marginTop: 2, lineHeight: fs(18) }}>
              Ya cumpliste tu entrenamiento de hoy (meta: {metaSemanalPauta}{' '}
              {metaSemanalPauta === 1 ? 'vez' : 'veces'} por semana). Puedes repasar la técnica cuando quieras.
            </Text>
          </View>
        </View>
      );
    }

    return (
      <View
        style={[
          styles.readOnlyBanner,
          { backgroundColor: c.successBg, borderColor: c.success, borderWidth: bWidth },
        ]}
      >
        <MaterialCommunityIcons name="eye-check-outline" size={fs(20)} color={c.success} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.success, fontSize: fs(13.5), fontWeight: '800' }}>
            Modo repaso · Meta semanal cumplida ({metaSemanalPauta}/{metaSemanalPauta})
          </Text>
          <Text style={{ color: c.textSub, fontSize: fs(12.5), marginTop: 2, lineHeight: fs(18) }}>
            Puedes revisar las indicaciones y la técnica. El registro de nuevas sesiones queda pausado hasta tu próximo
            ciclo.
          </Text>
        </View>
      </View>
    );
  };

  /* ═════════ VISTA GUIADA ═════════ */
  if (modoGuiado && totalEjercicios > 0) {
    const ej = ejercicios[indiceActual] || ejercicios[0];
    const hechas = seriesHechas[ej.key] || [];
    const ejTerminado = hechas.length >= ej.series;
    const esPorTiempo = ej.unidad === 'SEG';
    const etiquetaUnidad = esPorTiempo ? 'Segundos' : 'Repeticiones';
    const sufijoUnidad = esPorTiempo ? 'seg' : 'reps';
    const textoBoton = isDark ? '#0F172A' : '#FFFFFF';
    const cronometroActivo = cuentaPrevia !== null || tiempoEjecucionRestante !== null || descansoRestante !== null;

    return (
      <View style={[styles.screen, { backgroundColor: c.bg }]}>
        {/* Header sticky con botón unificado ♿ Accesibilidad */}
        <View
          style={[
            styles.stickyHeader,
            { backgroundColor: c.surface, borderBottomColor: c.border, borderBottomWidth: bWidth },
          ]}
        >
          <View style={styles.topRow}>
            <TouchableOpacity
              onPress={() => {
                detenerVoz();
                setDescansoRestante(null);
                setCuentaPrevia(null);
                setTiempoEjecucionRestante(null);
                setModoGuiado(false);
              }}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Volver a la lista de ejercicios de la pauta"
              style={[
                styles.pillBtn,
                {
                  backgroundColor: c.surfaceSoft,
                  borderColor: c.border,
                  borderWidth: bWidth,
                  paddingVertical: prefs.largeTargets ? 9 : 6,
                },
              ]}
            >
              <MaterialCommunityIcons name="format-list-bulleted" size={fs(16)} color={c.primary} />
              <Text style={{ color: c.textMain, fontWeight: '700', fontSize: fs(13) }}>Lista</Text>
            </TouchableOpacity>

            <Text style={{ color: c.textMain, fontWeight: '800', fontSize: fs(13.5) }}>
              Ejercicio {indiceActual + 1} de {totalEjercicios}
            </Text>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TouchableOpacity
                onPress={openPanel}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel="Abrir opciones de accesibilidad"
                style={[
                  styles.pillBtn,
                  {
                    backgroundColor: c.surfaceSoft,
                    borderColor: c.border,
                    borderWidth: bWidth,
                    paddingHorizontal: 10,
                    paddingVertical: prefs.largeTargets ? 9 : 6,
                  },
                ]}
              >
                <MaterialCommunityIcons name="wheelchair-accessibility" size={fs(16)} color={c.primary} />
                <Text style={{ color: c.textMain, fontWeight: '800', fontSize: fs(12.5) }}>Accesibilidad</Text>
              </TouchableOpacity>

              <Text style={{ color: rutinaCompleta ? c.success : c.primary, fontWeight: '800', fontSize: fs(13) }}>
                {esSoloConsulta ? 'Repaso' : `${Math.round(progresoGlobal * 100)}%`}
              </Text>
            </View>
          </View>

          {!esSoloConsulta && (
            <ProgressBar
              progress={progresoGlobal}
              color={rutinaCompleta ? c.success : c.primary}
              style={{ height: 6, borderRadius: 3, backgroundColor: c.border, marginTop: 8 }}
            />
          )}
        </View>

        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.container, { paddingBottom: Math.max(56, insets.bottom + 32) }]}
        >
          {renderBannerSoloConsulta()}

          <View
            style={[
              styles.mainCard,
              sombra,
              { backgroundColor: c.surface, borderColor: c.border, borderWidth: bWidth },
            ]}
          >
            {/* 1. Título, dosificación y botón grande de Lectura por Voz */}
            <View style={{ padding: 18, paddingBottom: 14 }}>
              <View style={[styles.zonaChip, { backgroundColor: c.accentBg }]}>
                <MaterialCommunityIcons name="human" size={fs(14)} color={c.primary} />
                <Text style={{ color: c.primary, fontSize: fs(12.5), fontWeight: '700' }}>
                  {ej.zona} · Nivel {ej.dificultad}
                </Text>
              </View>

              <Text
                accessibilityRole="header"
                style={{
                  color: c.textMain,
                  fontSize: fs(21.5),
                  fontWeight: '800',
                  marginTop: 10,
                  lineHeight: fs(28),
                }}
              >
                {ej.nombre}
              </Text>

              {/* Botón grande de lectura por voz (Text-to-Speech) */}
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => alternarLecturaEjercicio(ej)}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={
                  leyendoVoz
                    ? 'Detener lectura por voz de las instrucciones'
                    : 'Escuchar instrucciones completas del ejercicio en voz alta'
                }
                style={[
                  styles.voiceBtn,
                  {
                    backgroundColor: leyendoVoz ? c.warningBg : c.accentBg,
                    borderColor: leyendoVoz ? c.warning : c.primary,
                    borderWidth: 1.5,
                    paddingVertical: prefs.largeTargets ? 15 : 12,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={leyendoVoz ? 'stop-circle-outline' : 'volume-high'}
                  size={fs(22)}
                  color={leyendoVoz ? c.warning : c.primary}
                />
                <Text
                  style={{
                    color: leyendoVoz ? c.warning : c.accentText,
                    fontSize: fs(14.5),
                    fontWeight: '800',
                  }}
                >
                  {leyendoVoz ? 'Detener lectura por voz' : 'Escuchar instrucciones'}
                </Text>
              </TouchableOpacity>

              <View
                accessible={true}
                accessibilityLabel={`Dosificación: ${ej.series} series, ${ej.repeticiones} ${etiquetaUnidad}, ${ej.descanso} segundos de descanso`}
                style={[
                  styles.metricsStrip,
                  { backgroundColor: c.surfaceSoft, borderColor: c.border, borderWidth: bWidth },
                ]}
              >
                <View style={styles.metricCol}>
                  <Text style={{ color: c.primary, fontSize: fs(20), fontWeight: '900' }}>{ej.series}</Text>
                  <Text style={{ color: c.textSub, fontSize: fs(12), fontWeight: '700' }}>Series</Text>
                </View>
                <View style={[styles.metricDivider, { backgroundColor: c.border }]} />
                <View style={styles.metricCol}>
                  <Text style={{ color: c.primary, fontSize: fs(20), fontWeight: '900' }}>{ej.repeticiones}</Text>
                  <Text style={{ color: c.textSub, fontSize: fs(12), fontWeight: '700' }}>{etiquetaUnidad}</Text>
                </View>
                <View style={[styles.metricDivider, { backgroundColor: c.border }]} />
                <View style={styles.metricCol}>
                  <Text style={{ color: c.primary, fontSize: fs(20), fontWeight: '900' }}>{ej.descanso}s</Text>
                  <Text style={{ color: c.textSub, fontSize: fs(12), fontWeight: '700' }}>Descanso</Text>
                </View>
              </View>
            </View>

            {/* 2. Video (solo si existe URL real, limpio y sin bandas negras) */}
            {!!ej.mediaUrl && (
              <VideoMedia
                uri={ej.mediaUrl}
                isDark={isDark}
                borderColor={c.border}
                primaryColor={c.primary}
                fs={fs}
              />
            )}

            {/* 3. Instrucciones con tipografía de alto contraste */}
            <View style={[styles.stepsContainer, { borderTopWidth: bWidth, borderTopColor: c.border }]}>
              <Text
                accessibilityRole="header"
                style={{
                  color: c.textMain,
                  fontWeight: '800',
                  fontSize: fs(16),
                  marginBottom: 2,
                }}
              >
                Cómo realizar este ejercicio
              </Text>
              {ej.pasos.length > 0 ? (
                ej.pasos.map((p, i) => {
                  const esPrecaucion = norm(p.titulo).includes('precaucion');
                  return (
                    <View
                      key={i}
                      accessible={true}
                      accessibilityLabel={`${p.titulo}: ${p.contenido}`}
                      style={[
                        styles.stepRow,
                        esPrecaucion && {
                          backgroundColor: c.warningBg,
                          borderRadius: 12,
                          padding: 12,
                          marginHorizontal: -4,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.stepIcon,
                          { backgroundColor: esPrecaucion ? 'rgba(245, 158, 11, 0.2)' : c.accentBg },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={iconoPaso(p.titulo)}
                          size={fs(18)}
                          color={esPrecaucion ? c.warning : c.primary}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{
                            color: esPrecaucion ? c.warning : c.textMain,
                            fontWeight: '800',
                            fontSize: fs(14.5),
                            marginBottom: 3,
                          }}
                        >
                          {p.titulo}
                        </Text>
                        <Text style={{ color: c.textMain, fontSize: fs(15), lineHeight: fs(22.5) }}>
                          {p.contenido}
                        </Text>
                      </View>
                    </View>
                  );
                })
              ) : (
                <Text style={{ color: c.textSub, fontSize: fs(15), lineHeight: fs(22.5) }}>
                  Ejecuta el movimiento de forma lenta y controlada, sin dolor agudo.
                </Text>
              )}
            </View>

            {/* 4. Registro de series abajo */}
            {!esSoloConsulta && (
              <View
                style={[
                  styles.seriesBlock,
                  { backgroundColor: c.surfaceSoft, borderTopColor: c.border, borderTopWidth: bWidth },
                ]}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <Text style={{ color: c.textMain, fontWeight: '800', fontSize: fs(15.5) }}>Tus series</Text>
                  <Text style={{ color: ejTerminado ? c.success : c.primary, fontWeight: '800', fontSize: fs(13.5) }}>
                    {hechas.length} de {ej.series}
                  </Text>
                </View>

                <View style={styles.seriesDotsRow}>
                  {Array.from({ length: ej.series }).map((_, sIdx) => {
                    const done = hechas.includes(sIdx);
                    return (
                      <View
                        key={sIdx}
                        accessible={true}
                        accessibilityLabel={`Serie ${sIdx + 1} de ${ej.series}, ${done ? 'completada' : 'pendiente'}`}
                        style={[
                          styles.serieDot,
                          {
                            backgroundColor: done ? c.successBg : c.surface,
                            borderColor: done ? c.success : c.border,
                            borderWidth: bWidth,
                            paddingVertical: prefs.largeTargets ? 12 : 9,
                          },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={done ? 'check-circle' : 'circle-outline'}
                          size={fs(15)}
                          color={done ? c.success : c.textSub}
                        />
                        <Text style={{ color: done ? c.success : c.textSub, fontWeight: '700', fontSize: fs(12.5) }}>
                          Serie {sIdx + 1}
                        </Text>
                      </View>
                    );
                  })}
                </View>

                {descansoRestante !== null ? (
                  <View style={[styles.restActionBox, { backgroundColor: c.accentBg, borderColor: c.primary }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <MaterialCommunityIcons name="timer-sand" size={fs(24)} color={c.primary} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: c.textMain, fontWeight: '800', fontSize: fs(16) }}>
                          Descanso · {descansoRestante}s
                        </Text>
                        <Text style={{ color: c.textSub, fontSize: fs(12.5), lineHeight: fs(17) }}>
                          Respira profundo antes de la siguiente serie
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => {
                          detenerVoz();
                          setDescansoRestante(null);
                        }}
                        accessible={true}
                        accessibilityRole="button"
                        accessibilityLabel="Saltar tiempo de descanso y continuar ahora"
                        style={[
                          styles.skipRestBtn,
                          {
                            backgroundColor: c.surface,
                            borderColor: c.primary,
                            paddingVertical: prefs.largeTargets ? 11 : 8,
                          },
                        ]}
                      >
                        <Text style={{ color: c.primary, fontWeight: '800', fontSize: fs(12.5) }}>Saltar</Text>
                      </TouchableOpacity>
                    </View>
                    <ProgressBar
                      progress={descansoTotal > 0 ? descansoRestante / descansoTotal : 0}
                      color={c.primary}
                      style={{ height: 5, borderRadius: 3, backgroundColor: c.border }}
                    />
                  </View>
                ) : cuentaPrevia !== null ? (
                  <View style={[styles.restActionBox, { backgroundColor: c.warningBg, borderColor: c.warning }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <MaterialCommunityIcons name="run-fast" size={fs(26)} color={c.warning} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: c.warning, fontWeight: '900', fontSize: fs(19) }}>
                          Prepárate · {cuentaPrevia}s
                        </Text>
                        <Text style={{ color: c.textSub, fontSize: fs(12.5) }}>
                          Adopta la posición inicial antes de sostener
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => {
                          setCuentaPrevia(null);
                          setEjecucionTotal(ej.repeticiones);
                          setTiempoEjecucionRestante(ej.repeticiones);
                          setEjecucionPausada(false);
                          hablarEnEspanol('Comienza');
                        }}
                        accessible={true}
                        accessibilityRole="button"
                        accessibilityLabel="Saltar cuenta regresiva y empezar ahora"
                        style={[
                          styles.skipRestBtn,
                          {
                            backgroundColor: c.surface,
                            borderColor: c.warning,
                            paddingVertical: prefs.largeTargets ? 11 : 8,
                          },
                        ]}
                      >
                        <Text style={{ color: c.warning, fontWeight: '800', fontSize: fs(12.5) }}>Empezar ya</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : tiempoEjecucionRestante !== null ? (
                  <View style={[styles.restActionBox, { backgroundColor: c.surface, borderColor: c.primary }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <MaterialCommunityIcons name="timer-outline" size={fs(26)} color={c.primary} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: c.primary, fontWeight: '900', fontSize: fs(19) }}>
                          Mantén · {tiempoEjecucionRestante}s
                        </Text>
                        <Text style={{ color: c.textSub, fontSize: fs(12.5) }}>
                          Serie {hechas.length + 1} de {ej.series} ({ej.repeticiones} seg)
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => setEjecucionPausada((prev) => !prev)}
                        accessible={true}
                        accessibilityRole="button"
                        accessibilityLabel={ejecucionPausada ? 'Reanudar cronómetro' : 'Pausar cronómetro'}
                        style={[
                          styles.skipRestBtn,
                          {
                            backgroundColor: c.accentBg,
                            borderColor: c.primary,
                            paddingVertical: prefs.largeTargets ? 11 : 8,
                          },
                        ]}
                      >
                        <Text style={{ color: c.primary, fontWeight: '800', fontSize: fs(12.5) }}>
                          {ejecucionPausada ? 'Reanudar' : 'Pausar'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <ProgressBar
                      progress={ejecucionTotal > 0 ? (ejecucionTotal - tiempoEjecucionRestante) / ejecucionTotal : 0}
                      color={c.success}
                      style={{ height: 6, borderRadius: 3, backgroundColor: c.border }}
                    />
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => {
                        setTiempoEjecucionRestante(null);
                        setEjecucionPausada(false);
                        completarSiguienteSerie(ej);
                      }}
                      accessible={true}
                      accessibilityRole="button"
                      accessibilityLabel="Completar serie ahora"
                      style={[
                        styles.completeNowBtn,
                        {
                          backgroundColor: c.successBg,
                          borderColor: c.success,
                          paddingVertical: prefs.largeTargets ? 12 : 9,
                        },
                      ]}
                    >
                      <MaterialCommunityIcons name="check-circle-outline" size={fs(16)} color={c.success} />
                      <Text style={{ color: c.success, fontSize: fs(13), fontWeight: '800' }}>
                        Completar serie ahora
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : !ejTerminado ? (
                  esPorTiempo ? (
                    <View style={{ gap: 8 }}>
                      <Button
                        mode="contained"
                        icon="timer-play-outline"
                        onPress={iniciarCronometroEjercicio}
                        accessibilityLabel={`Iniciar cronómetro para serie ${hechas.length + 1} de ${ej.series}, ${ej.repeticiones} segundos`}
                        buttonColor={c.primary}
                        textColor={textoBoton}
                        style={{ borderRadius: 14 }}
                        contentStyle={{ paddingVertical: prefs.largeTargets ? 10 : 6 }}
                        labelStyle={{ fontWeight: '800', fontSize: fs(14) }}
                      >
                        Iniciar serie {hechas.length + 1} ({ej.repeticiones} seg)
                      </Button>
                      <TouchableOpacity
                        onPress={() => completarSiguienteSerie(ej)}
                        accessible={true}
                        accessibilityRole="button"
                        accessibilityLabel={`Marcar serie ${hechas.length + 1} como lista sin cronómetro`}
                        style={{ alignSelf: 'center', paddingVertical: 6 }}
                      >
                        <Text style={{ color: c.textSub, fontSize: fs(12.5), fontWeight: '700' }}>
                          Ya la completé · Marcar serie lista
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <Button
                      mode="contained"
                      icon="check"
                      onPress={() => completarSiguienteSerie(ej)}
                      accessibilityLabel={`Completar serie ${hechas.length + 1} de ${ej.series}, ${ej.repeticiones} ${sufijoUnidad}`}
                      buttonColor={c.primary}
                      textColor={textoBoton}
                      style={{ borderRadius: 14 }}
                      contentStyle={{ paddingVertical: prefs.largeTargets ? 10 : 6 }}
                      labelStyle={{ fontWeight: '800', fontSize: fs(14) }}
                    >
                      Completar serie {hechas.length + 1} ({ej.repeticiones} {sufijoUnidad})
                    </Button>
                  )
                ) : (
                  <View
                    accessible={true}
                    accessibilityLabel="Ejercicio completado"
                    style={[
                      styles.doneBox,
                      { backgroundColor: c.successBg, borderColor: c.success, borderWidth: bWidth },
                    ]}
                  >
                    <MaterialCommunityIcons name="check-circle" size={fs(20)} color={c.success} />
                    <Text style={{ color: c.success, fontWeight: '800', fontSize: fs(14) }}>
                      ¡Ejercicio completado!
                    </Text>
                  </View>
                )}
              </View>
            )}
          </View>

          {/* Navegación entre ejercicios */}
          <View style={styles.footerNav}>
            <Button
              mode="outlined"
              disabled={indiceActual === 0}
              onPress={() => setIndiceActual((p) => Math.max(0, p - 1))}
              accessibilityLabel="Ir al ejercicio anterior"
              style={{ flex: 1, borderRadius: 12, borderColor: c.border, borderWidth: bWidth }}
              contentStyle={{ paddingVertical: prefs.largeTargets ? 6 : 2 }}
              labelStyle={{ fontSize: fs(14), fontWeight: '700' }}
              textColor={c.textMain}
            >
              Anterior
            </Button>

            {indiceActual < totalEjercicios - 1 ? (
              <Button
                mode={ejTerminado || esSoloConsulta ? 'contained' : 'outlined'}
                onPress={() => setIndiceActual((p) => Math.min(totalEjercicios - 1, p + 1))}
                accessibilityLabel="Ir al siguiente ejercicio"
                buttonColor={ejTerminado || esSoloConsulta ? c.primary : undefined}
                textColor={ejTerminado || esSoloConsulta ? textoBoton : c.textMain}
                style={{ flex: 1, borderRadius: 12, borderColor: c.border, borderWidth: bWidth }}
                contentStyle={{ paddingVertical: prefs.largeTargets ? 6 : 2 }}
                labelStyle={{ fontSize: fs(14), fontWeight: '700' }}
              >
                Siguiente
              </Button>
            ) : esSoloConsulta ? (
              <Button
                mode="contained"
                onPress={() => setModoGuiado(false)}
                accessibilityLabel="Volver a la lista de ejercicios"
                buttonColor={c.primary}
                textColor={textoBoton}
                style={{ flex: 1, borderRadius: 12 }}
                contentStyle={{ paddingVertical: prefs.largeTargets ? 6 : 2 }}
                labelStyle={{ fontSize: fs(14), fontWeight: '700' }}
              >
                Volver a la lista
              </Button>
            ) : (
              <Button
                mode={rutinaCompleta ? 'contained' : 'outlined'}
                disabled={seriesCompletadas === 0 || cronometroActivo}
                onPress={solicitarFinalizarRutina}
                accessibilityLabel="Finalizar rutina y reportar cómo te sentiste"
                buttonColor={rutinaCompleta ? c.success : undefined}
                textColor={rutinaCompleta ? '#FFFFFF' : c.textSub}
                style={{ flex: 1, borderRadius: 12, borderColor: c.border, borderWidth: bWidth }}
                contentStyle={{ paddingVertical: prefs.largeTargets ? 6 : 2 }}
                labelStyle={{ fontSize: fs(14), fontWeight: '700' }}
              >
                Finalizar rutina
              </Button>
            )}
          </View>

          {/* Botón de Emergencia por Dolor Agudo */}
          {!esSoloConsulta && (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={abrirFlujoEmergenciaDolor}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Detener sesión por dolor agudo y avisar al kinesiólogo"
              style={[
                styles.painStopBtn,
                {
                  backgroundColor: c.dangerBg,
                  borderColor: c.dangerBorder,
                  paddingVertical: prefs.largeTargets ? 16 : 13,
                },
              ]}
            >
              <MaterialCommunityIcons name="alert-octagon" size={fs(20)} color={c.danger} />
              <Text style={{ color: c.danger, fontWeight: '800', fontSize: fs(13.5) }}>
                ¿Dolor agudo? Detener sesión y reportar
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        <EvaModal
          visible={evaOpen}
          onDismiss={() => {
            setEvaOpen(false);
            setDetencionPorDolor(false);
          }}
          onSubmit={enviar}
          sending={sending}
          modoEmergencia={detencionPorDolor}
          ejercicioActual={ej.nombre}
        />

        {renderModalCierreOscuro()}
      </View>
    );
  }

  /* ═════════ VISTA RESUMEN DE PAUTA ═════════ */
  const autorRespuestaPauta = resolverAutorKinesiologo(pauta, respuestasPauta[0]);
  const autorIndicacionPauta = resolverAutorKinesiologo(pauta);
  const textoBotonPrincipal = isDark ? '#0F172A' : '#FFFFFF';

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.container, { paddingTop: 16, paddingBottom: Math.max(56, insets.bottom + 32) }]}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.textMain, fontSize: fs(24), fontWeight: '800' }}>{pauta.titulo || 'Tu sesión'}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              <View style={[styles.metaChip, { backgroundColor: c.surface, borderColor: c.border, borderWidth: bWidth }]}>
                <MaterialCommunityIcons name="dumbbell" size={fs(14)} color={c.primary} />
                <Text style={{ color: c.textSub, fontSize: fs(12.5), fontWeight: '700' }}>
                  {totalEjercicios} {totalEjercicios === 1 ? 'ejercicio' : 'ejercicios'}
                </Text>
              </View>
              <View style={[styles.metaChip, { backgroundColor: c.surface, borderColor: c.border, borderWidth: bWidth }]}>
                <MaterialCommunityIcons name="layers-outline" size={fs(14)} color={c.primary} />
                <Text style={{ color: c.textSub, fontSize: fs(12.5), fontWeight: '700' }}>{totalSeries} series</Text>
              </View>
              {totalEjercicios > 0 && (
                <View
                  style={[styles.metaChip, { backgroundColor: c.surface, borderColor: c.border, borderWidth: bWidth }]}
                >
                  <MaterialCommunityIcons name="clock-outline" size={fs(14)} color={c.primary} />
                  <Text style={{ color: c.textSub, fontSize: fs(12.5), fontWeight: '700' }}>
                    ≈ {minutosEstimados(ejercicios)} min
                  </Text>
                </View>
              )}
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={openPanel}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Abrir opciones de accesibilidad"
            style={[
              styles.pillBtn,
              {
                backgroundColor: c.surface,
                borderColor: c.border,
                borderWidth: bWidth,
                paddingHorizontal: 11,
                paddingVertical: 8,
              },
            ]}
          >
            <MaterialCommunityIcons name="wheelchair-accessibility" size={18} color={c.primary} />
            <Text style={{ color: c.textMain, fontSize: fs(12.5), fontWeight: '800' }}>Accesibilidad</Text>
          </TouchableOpacity>
        </View>

        {!!pauta.notas && (
          <View
            style={[
              styles.indicacionBox,
              { backgroundColor: c.accentBg, borderColor: c.primary, borderWidth: bWidth },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                <MaterialCommunityIcons name="stethoscope" size={fs(17)} color={c.primary} />
                <Text numberOfLines={1} style={{ color: c.primary, fontSize: fs(13), fontWeight: '800', flex: 1 }}>
                  Indicación de {autorIndicacionPauta}
                </Text>
              </View>
              {!!pauta.actualizado_en && (
                <Text style={{ color: c.textSub, fontSize: fs(11.5), fontWeight: '600' }}>
                  {new Date(pauta.actualizado_en).toLocaleDateString('es-CL', { timeZone: 'America/Santiago' })}
                </Text>
              )}
            </View>
            <Text style={{ color: c.textMain, fontSize: fs(14.5), lineHeight: fs(21) }}>{pauta.notas}</Text>
          </View>
        )}

        {respuestasPauta.length > 0 && (
          <View
            style={[
              styles.kineReplyBox,
              { backgroundColor: c.surface, borderColor: c.border, borderWidth: bWidth },
            ]}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                <MaterialCommunityIcons name="message-text-outline" size={fs(17)} color={c.primary} />
                <Text numberOfLines={1} style={{ color: c.primary, fontSize: fs(13), fontWeight: '800', flex: 1 }}>
                  Comentario reciente de {autorRespuestaPauta}
                </Text>
              </View>
              {!!formatearFechaHora(respuestasPauta[0].fecha_respuesta || respuestasPauta[0].fecha_ejecucion) && (
                <Text style={{ color: c.textSub, fontSize: fs(11.5), fontWeight: '600' }}>
                  {formatearFechaHora(respuestasPauta[0].fecha_respuesta || respuestasPauta[0].fecha_ejecucion)}
                </Text>
              )}
            </View>
            <Text style={{ color: c.textMain, fontSize: fs(14.5), lineHeight: fs(21) }}>
              {String(respuestasPauta[0].respuesta_kinesiologo).trim()}
            </Text>
          </View>
        )}

        {renderBannerSoloConsulta()}

        {!esSoloConsulta && (
          <View
            style={[
              styles.summaryBox,
              sombra,
              {
                backgroundColor: c.surface,
                borderColor: rutinaCompleta ? c.success : c.border,
                borderWidth: bWidth,
              },
            ]}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
              <Text style={{ color: c.textMain, fontWeight: '700', fontSize: fs(14.5) }}>Progreso de hoy</Text>
              <Text style={{ color: rutinaCompleta ? c.success : c.primary, fontWeight: '800', fontSize: fs(13.5) }}>
                {seriesCompletadas}/{totalSeries} series
              </Text>
            </View>
            <ProgressBar
              progress={progresoGlobal}
              color={rutinaCompleta ? c.success : c.primary}
              style={{ height: 8, borderRadius: 4, backgroundColor: c.surfaceSoft }}
            />
          </View>
        )}

        <Button
          mode="contained"
          icon={esSoloConsulta ? 'book-open-variant' : 'play'}
          onPress={() => {
            const pendiente = ejercicios.findIndex((ej) => (seriesHechas[ej.key]?.length || 0) < ej.series);
            setIndiceActual(!esSoloConsulta && pendiente >= 0 ? pendiente : 0);
            setModoGuiado(true);
          }}
          buttonColor={c.primary}
          textColor={textoBotonPrincipal}
          style={{ borderRadius: 14, marginTop: 2 }}
          contentStyle={{ paddingVertical: prefs.largeTargets ? 10 : 6 }}
          labelStyle={{ fontWeight: '800', fontSize: fs(15.5) }}
        >
          {esSoloConsulta
            ? 'Repasar rutina y técnica'
            : seriesCompletadas > 0
              ? 'Continuar sesión'
              : 'Comenzar sesión guiada'}
        </Button>

        {totalEjercicios > 0 && (
          <Text style={{ color: c.textMain, fontSize: fs(16.5), fontWeight: '800', marginTop: 6 }}>Ejercicios</Text>
        )}

        {ejercicios.map((ej, index) => {
          const hechas = seriesHechas[ej.key]?.length || 0;
          const listo = !esSoloConsulta && hechas >= ej.series;
          const sufijo = ej.unidad === 'SEG' ? 'seg' : 'reps';
          return (
            <TouchableOpacity
              key={ej.key}
              activeOpacity={0.75}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={`Ejercicio ${index + 1}: ${ej.nombre}. ${ej.series} series por ${ej.repeticiones} ${sufijo}. ${listo ? 'Completado' : `${hechas} de ${ej.series} series hechas`}`}
              onPress={() => {
                setIndiceActual(index);
                setModoGuiado(true);
              }}
              style={[
                styles.listCard,
                sombra,
                {
                  backgroundColor: c.surface,
                  borderColor: listo ? c.success : c.border,
                  borderWidth: prefs.highContrast ? 2 : 1.5,
                  padding: prefs.largeTargets ? 18 : 14,
                },
              ]}
            >
              <View
                style={[
                  styles.listNumber,
                  { backgroundColor: listo ? c.successBg : c.accentBg },
                ]}
              >
                {listo ? (
                  <MaterialCommunityIcons name="check" size={fs(18)} color={c.success} />
                ) : (
                  <Text style={{ color: c.primary, fontWeight: '800', fontSize: fs(14) }}>{index + 1}</Text>
                )}
              </View>

              <View style={{ flex: 1 }}>
                <Text numberOfLines={2} style={{ color: c.textMain, fontWeight: '700', fontSize: fs(15.5) }}>
                  {ej.nombre}
                </Text>
                <Text style={{ color: c.textSub, fontSize: fs(13), marginTop: 3 }}>
                  {ej.series} {ej.series === 1 ? 'serie' : 'series'} × {ej.repeticiones} {sufijo} · {ej.descanso}s
                  descanso
                </Text>
                <Text style={{ color: c.textSub, fontSize: fs(12), marginTop: 1, opacity: 0.85 }}>{ej.zona}</Text>
              </View>

              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <View style={[styles.badgeStatus, { backgroundColor: listo ? c.successBg : c.accentBg }]}>
                  <Text style={{ color: listo ? c.success : c.accentText, fontWeight: '700', fontSize: fs(12) }}>
                    {esSoloConsulta ? 'Ver guía' : listo ? 'Listo' : `${hechas}/${ej.series}`}
                  </Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={fs(18)} color={c.textSub} />
              </View>
            </TouchableOpacity>
          );
        })}

        {!esSoloConsulta && seriesCompletadas > 0 && (
          <Button
            mode={rutinaCompleta ? 'contained' : 'outlined'}
            style={{ marginTop: 8, borderRadius: 14, borderColor: c.border, borderWidth: bWidth }}
            contentStyle={{ paddingVertical: prefs.largeTargets ? 10 : 6 }}
            labelStyle={{ fontSize: fs(14.5), fontWeight: '700' }}
            buttonColor={rutinaCompleta ? c.success : undefined}
            textColor={rutinaCompleta ? '#FFFFFF' : c.textMain}
            onPress={solicitarFinalizarRutina}
          >
            Finalizar y enviar evaluación
          </Button>
        )}
      </ScrollView>

      <EvaModal
        visible={evaOpen}
        onDismiss={() => {
          setEvaOpen(false);
          setDetencionPorDolor(false);
        }}
        onSubmit={enviar}
        sending={sending}
        modoEmergencia={detencionPorDolor}
      />

      {renderModalCierreOscuro()}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  stickyHeader: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  container: { padding: 16, gap: 12, paddingBottom: 56 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  readOnlyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  indicacionBox: {
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 14,
    padding: 13,
    gap: 6,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  mainCard: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  zonaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  voiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 14,
    paddingHorizontal: 16,
    marginTop: 12,
  },
  mediaWrapper: {
    paddingHorizontal: 18,
    paddingBottom: 16,
  },
  mediaFrame: {
    width: '100%',
    height: 230,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  media: {
    width: '100%',
    height: '100%',
  },
  mediaOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(9, 17, 30, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  playCircleBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  mediaHintPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.3)',
  },
  pauseCornerBadge: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  stepsContainer: { padding: 18, gap: 15 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  stepIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  metricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 11,
    marginTop: 14,
  },
  metricCol: { flex: 1, alignItems: 'center' },
  metricDivider: { width: 1, height: 28 },
  seriesBlock: {
    padding: 18,
    gap: 12,
    borderTopWidth: 1,
  },
  seriesDotsRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  serieDot: {
    flex: 1,
    minWidth: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  restActionBox: {
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  skipRestBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  completeNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
    borderWidth: 1.5,
    paddingHorizontal: 12,
  },
  doneBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  footerNav: { flexDirection: 'row', gap: 10, marginTop: 2 },
  painStopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  summaryBox: { padding: 14, borderRadius: 16, borderWidth: 1 },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  listNumber: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeStatus: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  kineReplyBox: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 6,
  },
  cierreBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  cierreCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 22,
    padding: 24,
    alignItems: 'center',
    gap: 14,
  },
  cierreIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumenLogroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
});