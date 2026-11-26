import axios from 'axios';

// Use environment variable if set, otherwise default to relative path '/api/v1'
// When running Vite locally, the dev server proxies '/api' to 'http://localhost:8000'
// In production, Nginx proxies '/api' to the backend container
const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('kisan_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => Promise.reject(error));

export default api;
