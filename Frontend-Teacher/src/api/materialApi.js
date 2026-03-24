import API from "./axiosInstance.js";

export const uploadMaterial = (batchId, data) => {
  // If data is FormData (file upload), use multipart/form-data headers
  if (data instanceof FormData) {
    return API.post(`/materials/batch/${batchId}`, data, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  }
  // Otherwise, send as JSON
  return API.post(`/materials/batch/${batchId}`, data);
};
export const getBatchMaterials = (batchId) => API.get(`/materials/batch/${batchId}`);
export const getMaterialById = (materialId) => API.get(`/materials/${materialId}`);
export const updateMaterial = (materialId, data) => API.put(`/materials/${materialId}`, data);
export const deleteMaterial = (materialId) => API.delete(`/materials/${materialId}`);

