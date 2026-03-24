import API from "./axiosInstance";

// Create quiz for a batch
export const createQuiz = async (batchId, quizData) => {
  const res = await API.post(`/quizzes/batch/${batchId}`, quizData);
  return res.data;
};

// Get all quizzes for a batch
export const getBatchQuizzes = async (batchId) => {
  const res = await API.get(`/quizzes/batch/${batchId}`);
  return res.data;
};

// Get quiz by ID
export const getQuizById = async (quizId) => {
  const res = await API.get(`/quizzes/${quizId}`);
  return res.data;
};

// Update quiz
export const updateQuiz = async (quizId, quizData) => {
  const res = await API.put(`/quizzes/${quizId}`, quizData);
  return res.data;
};

// Delete quiz
export const deleteQuiz = async (quizId) => {
  const res = await API.delete(`/quizzes/${quizId}`);
  return res.data;
};

// Get quiz statistics
export const getQuizStats = async (quizId) => {
  const res = await API.get(`/quizzes/${quizId}/stats`);
  return res.data;
};





