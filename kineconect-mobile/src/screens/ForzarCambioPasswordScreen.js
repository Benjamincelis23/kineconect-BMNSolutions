import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export default function ForzarCambioPasswordScreen() {
  const theme = useTheme();
  const isDark = theme.dark;
  const insets = useSafeAreaInsets();
  const { user, marcarPasswordCambiada, logout } = useAuth();

  const nuevaRef = useRef(null);
  const confirmarRef = useRef(null);

  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [mostrarClaves, setMostrarClaves] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const c = {
    bg: isDark ? '#070F1C' : '#F8FAFC',
    cardBg: isDark ? '#142033' : '#FFFFFF',
    cardBorder: isDark ? '#24344D' : '#E2E8F0',
    badgeBg: isDark ? '#082F49' : '#E0F2FE',
    badgeIcon: isDark ? '#38BDF8' : '#0284C7',
    title: isDark ? '#F8FAFC' : '#0F172A',
    subtitle: isDark ? '#94A3B8' : '#64748B',
    label: isDark ? '#E2E8F0' : '#334155',
    inputBg: isDark ? '#0D1726' : '#F8FAFC',
    inputBorder: isDark ? '#2A3B55' : '#CBD5E1',
    inputText: isDark ? '#F8FAFC' : '#0F172A',
    placeholder: isDark ? '#64748B' : '#94A3B8',
    accent: isDark ? '#38BDF8' : '#0284C7',
    buttonBg: '#0284C7',
    buttonText: '#FFFFFF',
    logoutBg: isDark ? 'rgba(239, 68, 68, 0.12)' : '#FEF2F2',
    logoutBorder: isDark ? 'rgba(239, 68, 68, 0.35)' : '#FECACA',
    logoutText: isDark ? '#FCA5A5' : '#DC2626',
    errorBg: isDark ? 'rgba(239, 68, 68, 0.14)' : '#FEF2F2',
    errorBorder: isDark ? 'rgba(239, 68, 68, 0.45)' : '#FECACA',
    errorText: isDark ? '#FCA5A5' : '#DC2626',
  };

  const guardarPassword = async () => {
    setErrorMsg('');

    if (!actual || !nueva || !confirmar) {
      setErrorMsg('Por favor completa todos los campos para continuar.');
      return;
    }
    if (actual === nueva) {
      setErrorMsg('La nueva contraseña debe ser diferente a la contraseña temporal.');
      return;
    }
    if (nueva !== confirmar) {
      setErrorMsg('La confirmación no coincide con la nueva contraseña.');
      return;
    }
    if (nueva.length < 8) {
      setErrorMsg('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }

    try {
      setLoading(true);
      await api.post('/api/cambiar-password/', { actual, nueva });
      marcarPasswordCambiada();
    } catch (error) {
      const detail = error?.response?.data?.detail;
      if (!error?.response) {
        setErrorMsg('No pudimos conectar con el servidor. Revisa tu conexión e inténtalo nuevamente.');
      } else if (detail) {
        setErrorMsg(detail);
      } else {
        setErrorMsg('No se pudo actualizar tu contraseña. Verifica la clave temporal e inténtalo de nuevo.');
      }
    } finally {
      setLoading(false);
    }
  };

  const nombreUsuario = user?.nombre_completo || user?.nombre || user?.username;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor: c.bg }]}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContainer,
          {
            paddingTop: Math.max(24, insets.top + 16),
            paddingBottom: Math.max(28, insets.bottom + 20),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.card, { backgroundColor: c.cardBg, borderColor: c.cardBorder }]}>
          <View style={styles.headerRow}>
            <View style={[styles.iconBadge, { backgroundColor: c.badgeBg }]}>
              <MaterialCommunityIcons name="shield-lock-outline" size={28} color={c.badgeIcon} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: c.title }]}>
                Actualiza tu contraseña temporal
              </Text>
              {!!nombreUsuario && (
                <Text style={[styles.userTag, { color: c.accent }]}>{nombreUsuario}</Text>
              )}
            </View>
          </View>

          <Text style={[styles.subtitle, { color: c.subtitle }]}>
            Por seguridad, en tu primer ingreso debes crear una contraseña personal antes de ver tus pautas de rehabilitación.
          </Text>

          {!!errorMsg && (
            <View style={[styles.errorBox, { backgroundColor: c.errorBg, borderColor: c.errorBorder }]}>
              <MaterialCommunityIcons name="alert-circle-outline" size={18} color={c.errorText} />
              <Text style={[styles.errorText, { color: c.errorText }]}>{errorMsg}</Text>
            </View>
          )}

          <View style={styles.toggleRow}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setMostrarClaves((prev) => !prev)}
              style={styles.toggleBtn}
            >
              <MaterialCommunityIcons
                name={mostrarClaves ? 'eye-off-outline' : 'eye-outline'}
                size={17}
                color={c.accent}
              />
              <Text style={[styles.toggleText, { color: c.accent }]}>
                {mostrarClaves ? 'Ocultar claves' : 'Mostrar claves'}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.label, { color: c.label }]}>Contraseña temporal (actual)</Text>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: c.inputBg, borderColor: c.inputBorder, color: c.inputText },
            ]}
            placeholder="Ingresa la clave enviada a tu correo"
            placeholderTextColor={c.placeholder}
            value={actual}
            onChangeText={(txt) => {
              setActual(txt);
              if (errorMsg) setErrorMsg('');
            }}
            secureTextEntry={!mostrarClaves}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
            onSubmitEditing={() => nuevaRef.current?.focus()}
          />

          <Text style={[styles.label, { color: c.label }]}>Nueva contraseña</Text>
          <TextInput
            ref={nuevaRef}
            style={[
              styles.input,
              { backgroundColor: c.inputBg, borderColor: c.inputBorder, color: c.inputText },
            ]}
            placeholder="Mínimo 8 caracteres"
            placeholderTextColor={c.placeholder}
            value={nueva}
            onChangeText={(txt) => {
              setNueva(txt);
              if (errorMsg) setErrorMsg('');
            }}
            secureTextEntry={!mostrarClaves}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
            onSubmitEditing={() => confirmarRef.current?.focus()}
          />

          <Text style={[styles.label, { color: c.label }]}>Confirmar nueva contraseña</Text>
          <TextInput
            ref={confirmarRef}
            style={[
              styles.input,
              {
                backgroundColor: c.inputBg,
                borderColor: c.inputBorder,
                color: c.inputText,
                marginBottom: 22,
              },
            ]}
            placeholder="Repite tu nueva contraseña"
            placeholderTextColor={c.placeholder}
            value={confirmar}
            onChangeText={(txt) => {
              setConfirmar(txt);
              if (errorMsg) setErrorMsg('');
            }}
            secureTextEntry={!mostrarClaves}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={guardarPassword}
          />

          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.button, { backgroundColor: c.buttonBg }, loading && { opacity: 0.7 }]}
            onPress={guardarPassword}
            disabled={loading}
          >
            <Text style={[styles.buttonText, { color: c.buttonText }]}>
              {loading ? 'Guardando...' : 'Guardar nueva contraseña'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            style={[
              styles.logoutBtn,
              { backgroundColor: c.logoutBg, borderColor: c.logoutBorder },
            ]}
            onPress={logout}
            disabled={loading}
          >
            <MaterialCommunityIcons name="logout" size={18} color={c.logoutText} />
            <Text style={[styles.logoutText, { color: c.logoutText }]}>Cerrar sesión</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  card: {
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 5,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  iconBadge: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    lineHeight: 24,
  },
  userTag: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 19,
    marginBottom: 18,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 6,
  },
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
  },
  toggleText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    marginBottom: 14,
  },
  button: {
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonText: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  logoutBtn: {
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
