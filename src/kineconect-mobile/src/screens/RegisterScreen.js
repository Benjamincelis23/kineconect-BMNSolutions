import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import {
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { Button, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import KineConnectLogo from '../components/KineConnectLogo';
import api from '../services/api';

function extraerDetalleError(err) {
    const data = err?.response?.data;
    if (!err?.response) {
        return 'No pudimos conectar con el servidor. Revisa tu internet e inténtalo de nuevo.';
    }
    if (typeof data === 'string' && data.trim() && !data.trim().startsWith('<')) {
        return data.slice(0, 200);
    }
    if (data && typeof data === 'object') {
        const primero = data.detail || data.non_field_errors || Object.values(data)[0];
        if (Array.isArray(primero) && primero[0]) return String(primero[0]);
        if (typeof primero === 'string') return primero;
    }
    return 'Hubo un problema al enviar la solicitud. Verifica tus datos.';
}

export default function RegisterScreen({ navigation }) {
    const theme = useTheme();
    const isDark = theme.dark;
    const insets = useSafeAreaInsets();

    const [f, setF] = useState({ rut: '', nombre: '', apellido: '', email: '', telefono: '' });
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [enviadoOk, setEnviadoOk] = useState(false);

    const set = (k) => (v) => {
        setF((prev) => ({ ...prev, [k]: v }));
        if (errorMsg) setErrorMsg('');
    };

    const c = {
        bg: isDark ? '#070F1C' : '#F8FAFC',
        logoCardBg: isDark ? '#0F1B2E' : '#FFFFFF',
        logoCardBorder: isDark ? '#1E293B' : '#E2E8F0',
        cardBg: isDark ? '#142033' : '#FFFFFF',
        cardBorder: isDark ? '#24344D' : '#E2E8F0',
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
        success: '#10B981',
        errorBg: isDark ? 'rgba(239, 68, 68, 0.14)' : '#FEF2F2',
        errorBorder: isDark ? 'rgba(239, 68, 68, 0.45)' : '#FECACA',
        errorText: isDark ? '#FCA5A5' : '#DC2626',
    };

    const enviar = async () => {
        setErrorMsg('');
        const rutLimpio = f.rut.trim().replace(/\./g, '').replace(/-/g, '').toUpperCase();
        const nombreLimpio = f.nombre.trim();
        const apellidoLimpio = f.apellido.trim();
        const emailLimpio = f.email.trim().toLowerCase();
        const telefonoLimpio = f.telefono.trim();

        if (!rutLimpio || !nombreLimpio || !apellidoLimpio || !emailLimpio) {
            setErrorMsg('Completa tu RUT, nombre, apellido y correo electrónico.');
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpio)) {
            setErrorMsg('Ingresa un correo electrónico válido.');
            return;
        }

        try {
            setLoading(true);
            await api.post('/api/v1/registro/', {
                rut: rutLimpio,
                nombre: nombreLimpio,
                apellido: apellidoLimpio,
                email: emailLimpio,
                telefono: telefonoLimpio,
            });
            setEnviadoOk(true);
        } catch (e) {
            setErrorMsg(extraerDetalleError(e));
        } finally {
            setLoading(false);
        }
    };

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
                <View style={styles.headerContainer}>
                    <View
                        style={[
                            styles.logoCard,
                            { backgroundColor: c.logoCardBg, borderColor: c.logoCardBorder },
                        ]}
                    >
                        <KineConnectLogo variant={isDark ? 'dark' : 'light'} iconSize={58} fontSize={26} />
                    </View>
                </View>

                <View
                    style={[
                        styles.formCard,
                        { backgroundColor: c.cardBg, borderColor: c.cardBorder },
                    ]}
                >
                    <Text style={[styles.cardTitle, { color: c.title }]}>Solicitar acceso</Text>
                    <Text style={[styles.cardSubtitle, { color: c.subtitle }]}>
                        Completa tus datos para que tu kinesiólogo habilite tu cuenta.
                    </Text>

                    {!!errorMsg && (
                        <View style={[styles.errorBox, { backgroundColor: c.errorBg, borderColor: c.errorBorder }]}>
                            <MaterialCommunityIcons name="alert-circle-outline" size={18} color={c.errorText} />
                            <Text style={[styles.errorText, { color: c.errorText }]}>{errorMsg}</Text>
                        </View>
                    )}

                    <Text style={[styles.label, { color: c.label }]}>RUT</Text>
                    <TextInput
                        style={[styles.input, { backgroundColor: c.inputBg, borderColor: c.inputBorder, color: c.inputText }]}
                        placeholder="Ej: 12345678-9"
                        placeholderTextColor={c.placeholder}
                        value={f.rut}
                        onChangeText={set('rut')}
                        autoCapitalize="characters"
                        autoCorrect={false}
                    />

                    <Text style={[styles.label, { color: c.label }]}>Nombre</Text>
                    <TextInput
                        style={[styles.input, { backgroundColor: c.inputBg, borderColor: c.inputBorder, color: c.inputText }]}
                        placeholder="Tu nombre"
                        placeholderTextColor={c.placeholder}
                        value={f.nombre}
                        onChangeText={set('nombre')}
                    />

                    <Text style={[styles.label, { color: c.label }]}>Apellido</Text>
                    <TextInput
                        style={[styles.input, { backgroundColor: c.inputBg, borderColor: c.inputBorder, color: c.inputText }]}
                        placeholder="Tu apellido"
                        placeholderTextColor={c.placeholder}
                        value={f.apellido}
                        onChangeText={set('apellido')}
                    />

                    <Text style={[styles.label, { color: c.label }]}>Correo electrónico</Text>
                    <TextInput
                        style={[styles.input, { backgroundColor: c.inputBg, borderColor: c.inputBorder, color: c.inputText }]}
                        placeholder="correo@ejemplo.cl"
                        placeholderTextColor={c.placeholder}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        value={f.email}
                        onChangeText={set('email')}
                    />

                    <Text style={[styles.label, { color: c.label }]}>Teléfono (opcional)</Text>
                    <TextInput
                        style={[styles.input, { backgroundColor: c.inputBg, borderColor: c.inputBorder, color: c.inputText, marginBottom: 22 }]}
                        placeholder="+56 9 1234 5678"
                        placeholderTextColor={c.placeholder}
                        keyboardType="phone-pad"
                        value={f.telefono}
                        onChangeText={set('telefono')}
                    />

                    <TouchableOpacity
                        activeOpacity={0.85}
                        style={[styles.button, { backgroundColor: c.buttonBg }, loading && { opacity: 0.7 }]}
                        onPress={enviar}
                        disabled={loading}
                    >
                        <Text style={[styles.buttonText, { color: c.buttonText }]}>
                            {loading ? 'Enviando solicitud...' : 'Enviar solicitud'}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={0.75}
                        style={styles.backButton}
                        onPress={() => navigation.goBack()}
                        disabled={loading}
                    >
                        <Text style={[styles.backButtonText, { color: c.accent }]}>Volver al inicio de sesión</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>

            <Modal
                visible={enviadoOk}
                transparent
                animationType="fade"
                onRequestClose={() => {
                    setEnviadoOk(false);
                    navigation.goBack();
                }}
            >
                <View style={styles.modalBackdrop}>
                    <View style={[styles.modalCard, { backgroundColor: c.cardBg, borderColor: c.cardBorder }]}>
                        <MaterialCommunityIcons name="check-circle-outline" size={36} color={c.success} />
                        <Text style={{ color: c.title, fontSize: 18, fontWeight: '800', textAlign: 'center' }}>
                            Solicitud enviada
                        </Text>
                        <Text style={{ color: c.subtitle, fontSize: 14, lineHeight: 20, textAlign: 'center' }}>
                            Recibirás tus credenciales por correo electrónico cuando tu kinesiólogo apruebe tu acceso.
                        </Text>
                        <Button
                            mode="contained"
                            onPress={() => {
                                setEnviadoOk(false);
                                navigation.goBack();
                            }}
                            buttonColor={c.success}
                            textColor="#FFFFFF"
                            style={{ borderRadius: 12, marginTop: 6, width: '100%' }}
                        >
                            Volver al login
                        </Button>
                    </View>
                </View>
            </Modal>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    scrollContainer: {
        flexGrow: 1,
        justifyContent: 'center',
        paddingHorizontal: 22,
    },
    headerContainer: {
        alignItems: 'center',
        marginBottom: 20,
    },
    logoCard: {
        paddingHorizontal: 22,
        paddingVertical: 14,
        borderRadius: 18,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    formCard: {
        borderRadius: 22,
        padding: 22,
        borderWidth: 1,
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.14,
        shadowRadius: 14,
        elevation: 5,
    },
    cardTitle: {
        fontSize: 20,
        fontWeight: '800',
        marginBottom: 4,
    },
    cardSubtitle: {
        fontSize: 13,
        lineHeight: 18,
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
    label: {
        fontSize: 13,
        fontWeight: '700',
        marginBottom: 6,
    },
    input: {
        borderWidth: 1,
        borderRadius: 14,
        paddingHorizontal: 15,
        paddingVertical: 12,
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
        fontSize: 16,
        fontWeight: '700',
        letterSpacing: 0.3,
    },
    backButton: {
        paddingTop: 16,
        paddingBottom: 4,
        alignItems: 'center',
    },
    backButtonText: {
        fontSize: 14,
        fontWeight: '700',
    },
    modalBackdrop: {
        flex: 1,
        backgroundColor: 'rgba(2, 6, 23, 0.78)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 22,
    },
    modalCard: {
        width: '100%',
        maxWidth: 360,
        borderRadius: 22,
        borderWidth: 1,
        padding: 22,
        alignItems: 'center',
        gap: 10,
    },
});