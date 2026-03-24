import express from "express";
import {
  submitAssignment,
  getAssignmentSubmissions,
  getMySubmission,
  gradeSubmission
} from "../controllers/submissionController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { submissionUpload } from "../utils/upload.js";

const router = express.Router();

// Submit assignment (student)
router.post("/assignment/:materialId", authMiddleware, submissionUpload.single('file'), submitAssignment);

// Get all submissions for an assignment (teacher)
router.get("/assignment/:materialId", authMiddleware, getAssignmentSubmissions);

// Get my submission (student)
router.get("/assignment/:materialId/my-submission", authMiddleware, getMySubmission);

// Grade submission (teacher)
router.put("/:submissionId/grade", authMiddleware, gradeSubmission);

export default router;

