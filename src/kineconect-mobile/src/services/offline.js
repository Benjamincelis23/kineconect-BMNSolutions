import AsyncStorage from '@react-native-async-storage/async-storage';
import api from './api';

const QUEUE = 'feedback_queue';
let vaciandoPromise = null;

export const cacheSet = (k, v) => AsyncStorage.setItem(k, JSON.stringify(v)).catch(() => { });

export const cacheGet = async (k) => {
  try {
    const v = await AsyncStorage.getItem(k);
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
};

export async function contarPendientesCola() {
  const q = await cacheGet(QUEUE);
  return Array.isArray(q) ? q.length : 0;
}

// Devuelve 'enviado' o 'en_cola'. Solo encola si no hubo respuesta del servidor (sin señal).
export async function enviarFeedback(payload) {
  try {
    await api.post('/api/feedback/', payload);
    return 'enviado';
  } catch (e) {
    if (e.response && e.response.status !== 401) throw e;
    const q = await cacheGet(QUEUE);
    const lista = Array.isArray(q) ? q : [];
    lista.push(payload);
    await cacheSet(QUEUE, lista);
    return 'en_cola';
  }
}

export async function vaciarCola() {
  if (vaciandoPromise) return vaciandoPromise;

  vaciandoPromise = (async () => {
    const inicial = await cacheGet(QUEUE);
    if (!Array.isArray(inicial) || inicial.length === 0) return 0;

    const fallidos = [];
    for (const item of inicial) {
      try {
        await api.post('/api/feedback/', item);
      } catch (e) {
        if (!e.response || e.response.status === 401) {
          fallidos.push(item);
        }
      }
    }

    // Conserva cualquier reporte nuevo agregado mientras se ejecutaba el envío
    const actual = await cacheGet(QUEUE);
    const agregadosDuranteEnvio = Array.isArray(actual) ? actual.slice(inicial.length) : [];
    const colaFinal = [...fallidos, ...agregadosDuranteEnvio];

    await cacheSet(QUEUE, colaFinal);
    return colaFinal.length;
  })().finally(() => {
    vaciandoPromise = null;
  });

  return vaciandoPromise;
}