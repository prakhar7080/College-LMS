import express from "express";
import {
  createAnnouncement,
  getBatchAnnouncements,
  updateAnnouncement,
  deleteAnnouncement
} from "../controllers/announcementController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

// Batch announcement routes
router.post("/batch/:batchId", authMiddleware, createAnnouncement);
router.get("/batch/:batchId", authMiddleware, getBatchAnnouncements);

// Single announcement routes
router.put("/:announcementId", authMiddleware, updateAnnouncement);
router.delete("/:announcementId", authMiddleware, deleteAnnouncement);

export default router;





