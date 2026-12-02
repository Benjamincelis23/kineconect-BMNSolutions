import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { setSessionExpiredHandler } from '../services/api';

const USER_STORAGE_KEY = 'auth_user';

const normalizarUsuario = (data) => {
  if (!data) return null;
  return {
    ...data,
    debe_cambiar_password: Boolean(data.debe_cambiar_password),
  };
};

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [userToken, setUserToken] = useState(null);
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // 1. Función para cerrar sesión limpiando SecureStore y usuario en caché
  const logout = useCallback(async () => {
    try {
      await SecureStore.deleteItemAsync('access_token');
      await SecureStore.deleteItemAsync('refresh_token');
      await AsyncStorage.removeItem(USER_STORAGE_KEY);
    } catch (error) {
      console.error('Error borrando sesión segura:', error);
    } finally {
      setUserToken(null);
      setUser(null);
    }
  }, []);

  // Registrar el manejador para que Axios dispare el logout automático si expira el refresh token
  useEffect(() => {
    setSessionExpiredHandler(() => {
      void logout();
    });
  }, [logout]);

  // 2. Revisa si ya hay un token guardado al abrir la app y sincroniza /api/me/
  useEffect(() => {
    const checkToken = async () => {
      try {
        const token = await SecureStore.getItemAsync('access_token');
        if (!token) return;

        let cachedUser = null;
        try {
          const rawUser = await AsyncStorage.getItem(USER_STORAGE_KEY);
          if (rawUser) {
            cachedUser = normalizarUsuario(JSON.parse(rawUser));
          }
        } catch {
          cachedUser = null;
        }

        try {
          const { data } = await api.get('/api/me/');
          const me = normalizarUsuario(data);
          await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(me));
          setUser(me);
          setUserToken(token);
        } catch (meError) {
          const stillHasToken = await SecureStore.getItemAsync('access_token');
          if (stillHasToken) {
            // Si no hay conexión o hubo error temporal del servidor, conserva la última bandera conocida
            setUser(cachedUser || { debe_cambiar_password: false });
            setUserToken(stillHasToken);
          }
        }
      } catch (e) {
        console.log('Error leyendo el token seguro', e);
      } finally {
        setIsLoading(false);
      }
    };
    void checkToken();
  }, []);

  // 3. Función de login guardando tokens y datos del usuario
  const login = async (access, refresh, userData = null) => {
    try {
      await SecureStore.setItemAsync('access_token', access);
      if (refresh) {
        await SecureStore.setItemAsync('refresh_token', refresh);
      }

      let usuario = normalizarUsuario(userData);
      if (!usuario) {
        try {
          const { data } = await api.get('/api/me/');
          usuario = normalizarUsuario(data);
        } catch {
          usuario = { debe_cambiar_password: false };
        }
      }

      await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(usuario));
      setUser(usuario);
      setUserToken(access);
    } catch (error) {
      console.error('Error guardando tokens de forma segura:', error);
    }
  };

  // 4. Marca la contraseña como actualizada tras completar el cambio obligatorio
  const marcarPasswordCambiada = useCallback(() => {
    setUser((prev) => {
      const actualizado = { ...(prev || {}), debe_cambiar_password: false };
      AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(actualizado)).catch(() => {});
      return actualizado;
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        login,
        logout,
        marcarPasswordCambiada,
        userToken,
        user,
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// Hook personalizado para consumir el contexto fácilmente
export const useAuth = () => useContext(AuthContext);
