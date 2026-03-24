import API from "./axiosInstance";

// Student doesn't need to pass studentId; backend uses their ID
export const getBatchMessages = (batchId) => API.get(`/community/batch/${batchId}`);
export const postBatchMessage = (batchId, content) =>
  API.post(`/community/batch/${batchId}`, { content });

