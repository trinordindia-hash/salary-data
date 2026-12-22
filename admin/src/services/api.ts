import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('admin-token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || '';
    if (error.response?.status === 401 && !requestUrl.endsWith('/auth/login')) {
      localStorage.removeItem('admin-token');
      if (window.location.pathname !== '/login' && window.location.pathname !== '/reset-password') {
        window.location.replace('/login?session=expired');
      }
    }
    return Promise.reject(error);
  }
);

export default api;
