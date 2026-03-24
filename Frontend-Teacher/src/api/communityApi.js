import API from "./axiosInstance";

export const getBatchMessages = (batchId, studentId) =>
  API.get(`/community/batch/${batchId}`, {
    params: studentId ? { studentId } : {},
  });

export const postBatchMessage = (batchId, content, studentId) =>
  API.post(`/community/batch/${batchId}`, { content, studentId });

