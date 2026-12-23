import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

if (import.meta.env.DEV) {
  console.log('[API] baseURL: /api (proxied to http://localhost:5000)');
}

export default api;
