import express from "express";
import {
  createSession,
  getBatchSessions,
  updateSession,
  deleteSession,
  getSessionAttendance,
  markAttendance,
  getMyAttendanceSummary,
} from "../controllers/attendanceController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

// Timetable / Sessions
router.post("/batch/:batchId/session", authMiddleware, createSession);
router.get("/batch/:batchId/sessions", authMiddleware, getBatchSessions);
router.put("/session/:sessionId", authMiddleware, updateSession);
router.delete("/session/:sessionId", authMiddleware, deleteSession);

// Attendance
router.get("/session/:sessionId/attendance", authMiddleware, getSessionAttendance);
router.post("/session/:sessionId/attendance", authMiddleware, markAttendance);

// Student summary
router.get("/batch/:batchId/summary", authMiddleware, getMyAttendanceSummary);

export default router;


