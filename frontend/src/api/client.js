import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5001/api',
  timeout: 8000,
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.error ||
      error.message ||
      'Unable to reach backend server';
    return Promise.reject(new Error(message));
  }
);

export const fetchApplications = (params) =>
  api.get('/applications', { params }).then((res) => res.data);

export const fetchStats = () =>
  api.get('/applications/stats').then((res) => res.data.data);

export const createApplication = (payload) =>
  api.post('/applications', payload).then((res) => res.data.data);

export const updateApplication = (id, payload) =>
  api.patch(`/applications/${id}`, payload).then((res) => res.data.data);

export const deleteApplication = (id) =>
  api.delete(`/applications/${id}`).then((res) => res.data);
