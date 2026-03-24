import API from "./axiosInstance.js";

export const getAssignmentSubmissions = (materialId) => 
  API.get(`/submissions/assignment/${materialId}`);

export const gradeSubmission = (submissionId, grade, feedback) => 
  API.put(`/submissions/${submissionId}/grade`, { grade, feedback });




