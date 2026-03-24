import API from "./axiosInstance.js";

export const getBatchMaterials = (batchId) => API.get(`/materials/batch/${batchId}`);
export const getMaterialById = (materialId) => API.get(`/materials/${materialId}`);
export const uploadMaterial = (batchId, formData) =>
  API.post(`/materials/batch/${batchId}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });


