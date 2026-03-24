import API from "./axiosInstance";

export const getSessions = async (batchId) =>
  API.get(`/attendance/batch/${batchId}/sessions`);

export const getMyAttendanceSummary = async (batchId) =>
  API.get(`/attendance/batch/${batchId}/summary`);


