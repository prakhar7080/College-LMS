import API from "./axiosInstance";

export const createSession = async (batchId, payload) =>
  API.post(`/attendance/batch/${batchId}/session`, payload);

export const getSessions = async (batchId) =>
  API.get(`/attendance/batch/${batchId}/sessions`);

export const updateSession = async (sessionId, payload) =>
  API.put(`/attendance/session/${sessionId}`, payload);

export const deleteSession = async (sessionId) =>
  API.delete(`/attendance/session/${sessionId}`);

export const getSessionAttendance = async (sessionId) =>
  API.get(`/attendance/session/${sessionId}/attendance`);

export const markAttendance = async (sessionId, records) =>
  API.post(`/attendance/session/${sessionId}/attendance`, { records });


