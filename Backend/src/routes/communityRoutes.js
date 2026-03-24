import express from "express";
import { getBatchMessages, postBatchMessage } from "../controllers/communityController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/batch/:batchId", authMiddleware, getBatchMessages);
router.post("/batch/:batchId", authMiddleware, postBatchMessage);

export default router;


