import express from "express";
import {
  createBatch,
  getTeacherBatches,
  getBatchById,
  updateBatch,
  deleteBatch,
  joinBatch,
  getStudentBatches,
  getBatchStudents,
  regenerateJoinCode,
  updateClassRepresentatives
} from "../controllers/batchController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

// Teacher routes
router.post("/", authMiddleware, createBatch);
router.get("/teacher", authMiddleware, getTeacherBatches);
router.get("/teacher/:batchId/students", authMiddleware, getBatchStudents);
router.get("/:batchId", authMiddleware, getBatchById);
router.put("/:batchId", authMiddleware, updateBatch);
router.delete("/:batchId", authMiddleware, deleteBatch);
router.post("/:batchId/regenerate-code", authMiddleware, regenerateJoinCode);
router.put("/:batchId/cr", authMiddleware, updateClassRepresentatives);

// Student routes
router.post("/join", authMiddleware, joinBatch);
router.get("/student/batches", authMiddleware, getStudentBatches);

export default router;


