import API from "./axiosInstance.js";

export const createBatch = (data) => API.post("/batches", data);
export const getTeacherBatches = () => API.get("/batches/teacher");
export const getBatchById = (batchId) => API.get(`/batches/${batchId}`);
export const updateBatch = (batchId, data) => API.put(`/batches/${batchId}`, data);
export const deleteBatch = (batchId) => API.delete(`/batches/${batchId}`);
export const getBatchStudents = (batchId) => API.get(`/batches/teacher/${batchId}/students`);
export const regenerateJoinCode = (batchId) => API.post(`/batches/${batchId}/regenerate-code`);
export const updateClassRepresentatives = (batchId, crIds) =>
  API.put(`/batches/${batchId}/cr`, { crIds });


