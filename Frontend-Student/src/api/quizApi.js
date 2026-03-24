import API from "./axiosInstance";

// Get all quizzes for a batch
export const getBatchQuizzes = async (batchId) => {
  const res = await API.get(`/quizzes/batch/${batchId}`);
  return res.data;
};

// Get quiz by ID (for taking the quiz)
export const getQuizById = async (quizId) => {
  const res = await API.get(`/quizzes/${quizId}`);
  return res.data;
};

// Submit quiz attempt
export const submitQuiz = async (quizId, answers, timeTaken = null) => {
  const res = await API.post(`/quizzes/${quizId}/submit`, { answers, timeTaken });
  return res.data;
};

// Get my attempts for a quiz
export const getMyAttempts = async (quizId) => {
  const res = await API.get(`/quizzes/${quizId}/my-attempts`);
  return res.data;
};

// Get quiz result with detailed answers
export const getQuizResult = async (quizId, attemptId) => {
  const res = await API.get(`/quizzes/${quizId}/result/${attemptId}`);
  return res.data;
};


