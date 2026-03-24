import express from "express";
import {
  createQuiz,
  getBatchQuizzes,
  getQuizById,
  updateQuiz,
  deleteQuiz,
  submitQuiz,
  getMyAttempts,
  getQuizStats,
  getQuizResult
} from "../controllers/quizController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

// Batch quiz routes
router.post("/batch/:batchId", authMiddleware, createQuiz);
router.get("/batch/:batchId", authMiddleware, getBatchQuizzes);

// Single quiz routes
router.get("/:quizId", authMiddleware, getQuizById);
router.put("/:quizId", authMiddleware, updateQuiz);
router.delete("/:quizId", authMiddleware, deleteQuiz);

// Quiz attempt routes
router.post("/:quizId/submit", authMiddleware, submitQuiz);
router.get("/:quizId/my-attempts", authMiddleware, getMyAttempts);
router.get("/:quizId/stats", authMiddleware, getQuizStats);
router.get("/:quizId/result/:attemptId", authMiddleware, getQuizResult);

export default router;


