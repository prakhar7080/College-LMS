import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";
import "./config/env.js";

import authRoutes from "./routes/authRoutes.js";
import batchRoutes from "./routes/batchRoutes.js";
import materialRoutes from "./routes/materialRoutes.js";
import quizRoutes from "./routes/quizRoutes.js";
import announcementRoutes from "./routes/announcementRoutes.js";
import supportRoutes from "./routes/supportRoutes.js";
import communityRoutes from "./routes/communityRoutes.js";
import submissionRoutes from "./routes/submissionRoutes.js";
import attendanceRoutes from "./routes/attendanceRoutes.js";

const app = express();

// CORS configuration
const defaultOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:5174",
  "http://127.0.0.1:5174"
];

const envOrigins = [
  process.env.FRONTEND_URL,
  ...(process.env.FRONTEND_URLS?.split(",") || [])
].filter(Boolean).map((origin) => origin.trim());

const allowedOrigins = Array.from(new Set([...defaultOrigins, ...envOrigins]));

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) {
      return callback(null, true);
    }
    
    // Check if origin is in allowed list
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    
    console.warn(`CORS blocked origin: ${origin}`);
    return callback(new Error("Not allowed by CORS"));
  },
  credentials: true
}));

// Middleware
app.use(express.json());

// Serve static files (uploaded PDFs)
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

app.use("/api/uploads/materials", express.static(path.join(__dirname, "../uploads/materials")));
app.use("/api/uploads/submissions", express.static(path.join(__dirname, "../uploads/submissions")));

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/batches", batchRoutes);
app.use("/api/materials", materialRoutes);
app.use("/api/quizzes", quizRoutes);
app.use("/api/announcements", announcementRoutes);
app.use("/api/support", supportRoutes);
app.use("/api/community", communityRoutes);
app.use("/api/submissions", submissionRoutes);
app.use("/api/attendance", attendanceRoutes);

// Health check
app.get("/", (req, res) => {
  res.send("College LMS API is running...");
});

export default app;

