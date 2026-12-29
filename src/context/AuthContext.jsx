import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

// Configurar axios para enviar cookies con cada petición.
// En mismo dominio (Vercel) o desarrollo local (proxy de Vite) usa rutas relativas '/api/...'.
// Si el backend se despliega en otro dominio (ej. Cloudflare Pages + Railway), definir VITE_API_URL.
axios.defaults.withCredentials = true;
axios.defaults.baseURL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

// Endpoints donde un 401 es una respuesta esperada y no una sesión caducada
const AUTH_ENDPOINTS_WITHOUT_EXPIRY = ['/api/auth/login', '/api/auth/me'];

const AuthContext = createContext();

// El hook vive junto al Provider para no cambiar los imports existentes; solo afecta el Fast Refresh de este archivo.
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const userRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Interceptor global: ante un 401 con sesión activa, limpia la sesión y redirige a /login
  useEffect(() => {
    const interceptorId = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        const status = error.response?.status;
        const url = error.config?.url || '';
        const isAuthEndpoint = AUTH_ENDPOINTS_WITHOUT_EXPIRY.some((endpoint) => url.includes(endpoint));

        if (status === 401 && !isAuthEndpoint && userRef.current) {
          userRef.current = null;
          setUser(null);
          setSessionExpired(true);
          navigate('/login', { replace: true });
        }

        return Promise.reject(error);
      }
    );

    return () => axios.interceptors.response.eject(interceptorId);
  }, [navigate]);

  useEffect(() => {
    // Al cargar la app, verificar si hay una sesión activa
    const checkAuth = async () => {
      try {
        const response = await axios.get('/api/auth/me');
        setUser(response.data.user);
      } catch {
        // Si hay error (ej. 401), significa que no hay sesión o el token expiró
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, []);

  const login = async (username, password) => {
    try {
      const response = await axios.post('/api/auth/login', { username, password });
      setUser(response.data.user);
      setSessionExpired(false);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.error || 'Error al iniciar sesión'
      };
    }
  };

  const logout = async () => {
    try {
      await axios.post('/api/auth/logout');
    } catch (error) {
      console.error("Error al cerrar sesión", error);
    } finally {
      setUser(null);
    }
  };

  const clearSessionExpired = useCallback(() => setSessionExpired(false), []);
  const updateUser = useCallback((nextUser) => {
    setUser(prev => ({ ...(prev || {}), ...nextUser }));
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUser, loading, sessionExpired, clearSessionExpired }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
