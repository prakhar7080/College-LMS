import API from "./axiosInstance.js";

export const joinBatch = (joinCode) => API.post("/batches/join", { joinCode });
export const getStudentBatches = () => API.get("/batches/student/batches");
export const getBatchById = (batchId) => API.get(`/batches/${batchId}`);





