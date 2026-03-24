import express from "express";
import { submitContact } from "../controllers/supportController.js";

const router = express.Router();

// Contact form submission (public)
router.post("/contact", submitContact);

export default router;





