import API from "./axiosInstance.js";

export const submitAssignment = (materialId, formData) => 
  API.post(`/submissions/assignment/${materialId}`, formData, {
    headers: { "Content-Type": "multipart/form-data" }
  });

export const getMySubmission = (materialId) => 
  API.get(`/submissions/assignment/${materialId}/my-submission`);




