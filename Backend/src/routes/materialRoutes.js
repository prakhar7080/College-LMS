import express from "express";
import {
  uploadMaterial,
  getBatchMaterials,
  getMaterialById,
  updateMaterial,
  deleteMaterial
} from "../controllers/materialController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { upload } from "../utils/upload.js";

const router = express.Router();

// Upload material - multer middleware for file uploads (file is optional)
router.post("/batch/:batchId", authMiddleware, upload.single('file'), uploadMaterial);

router.get("/batch/:batchId", authMiddleware, getBatchMaterials);
router.get("/:materialId", authMiddleware, getMaterialById);
router.put("/:materialId", authMiddleware, updateMaterial);
router.delete("/:materialId", authMiddleware, deleteMaterial);

export default router;

