import ClassSession from "../models/ClassSession.js";
import AttendanceRecord from "../models/AttendanceRecord.js";
import Batch from "../models/Batch.js";
import BatchEnrollment from "../models/BatchEnrollment.js";

const isTeacherForBatch = async (batchId, userId) => {
  const batch = await Batch.findById(batchId).select("teacher");
  if (!batch) return { allowed: false, batch: null };
  const allowed = batch.teacher.toString() === userId.toString();
  return { allowed, batch };
};

// Create a class session (timetable entry) - Teacher only
export const createSession = async (req, res) => {
  try {
    const { batchId } = req.params;
    const { title, description, startTime, endTime, location } = req.body;

    if (!title || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        message: "Title, start time, and end time are required",
      });
    }

    const { allowed, batch } = await isTeacherForBatch(batchId, req.user._id);
    if (!batch) {
      return res.status(404).json({ success: false, message: "Batch not found" });
    }
    if (!allowed) {
      return res.status(403).json({ success: false, message: "Only the batch teacher can create sessions" });
    }

    const session = await ClassSession.create({
      batch: batchId,
      title: title.trim(),
      description: description?.trim() || "",
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      location: location?.trim() || "",
      createdBy: req.user._id,
    });

    res.status(201).json({ success: true, session });
  } catch (error) {
    console.error("Create session error:", error);
    res.status(500).json({ success: false, message: "Server error creating session", error: error.message });
  }
};

// Get all sessions for a batch (teacher or enrolled student)
export const getBatchSessions = async (req, res) => {
  try {
    const { batchId } = req.params;
    const batch = await Batch.findById(batchId);
    if (!batch) {
      return res.status(404).json({ success: false, message: "Batch not found" });
    }

    const isTeacher = batch.teacher.toString() === req.user._id.toString();
    const isEnrolled = await BatchEnrollment.exists({ batch: batchId, student: req.user._id });
    if (!isTeacher && !isEnrolled) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    const sessions = await ClassSession.find({ batch: batchId })
      .sort({ startTime: 1 })
      .lean();

    // For students, include their attendance status for each session
    if (!isTeacher) {
      const sessionIds = sessions.map((s) => s._id);
      const myRecords = await AttendanceRecord.find({
        session: { $in: sessionIds },
        student: req.user._id,
      })
        .select("session status")
        .lean();
      const recordMap = new Map(myRecords.map((r) => [r.session.toString(), r.status]));
      const sessionsWithStatus = sessions.map((s) => ({
        ...s,
        myStatus: recordMap.get(s._id.toString()) || "unmarked",
      }));
      return res.json({ success: true, sessions: sessionsWithStatus });
    }

    // For teachers, include counts
    const sessionIds = sessions.map((s) => s._id);
    const counts = await AttendanceRecord.aggregate([
      { $match: { session: { $in: sessionIds } } },
      { $group: { _id: "$session", counts: { $push: "$status" } } },
    ]);
    const countMap = new Map();
    counts.forEach((c) => {
      const tally = c.counts.reduce(
        (acc, status) => {
          acc[status] = (acc[status] || 0) + 1;
          return acc;
        },
        { present: 0, absent: 0, late: 0, excused: 0 }
      );
      countMap.set(c._id.toString(), tally);
    });

    const sessionsWithCounts = sessions.map((s) => ({
      ...s,
      attendanceCounts: countMap.get(s._id.toString()) || { present: 0, absent: 0, late: 0, excused: 0 },
    }));

    res.json({ success: true, sessions: sessionsWithCounts });
  } catch (error) {
    console.error("Get batch sessions error:", error);
    res.status(500).json({ success: false, message: "Server error fetching sessions", error: error.message });
  }
};

// Update a session (teacher only)
export const updateSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = await ClassSession.findById(sessionId);
    if (!session) {
      return res.status(404).json({ success: false, message: "Session not found" });
    }

    const { allowed } = await isTeacherForBatch(session.batch, req.user._id);
    if (!allowed) {
      return res.status(403).json({ success: false, message: "Only the batch teacher can update sessions" });
    }

    const { title, description, startTime, endTime, location } = req.body;
    if (title) session.title = title.trim();
    if (description !== undefined) session.description = description.trim();
    if (location !== undefined) session.location = location.trim();
    if (startTime) session.startTime = new Date(startTime);
    if (endTime) session.endTime = new Date(endTime);

    await session.save();
    res.json({ success: true, session });
  } catch (error) {
    console.error("Update session error:", error);
    res.status(500).json({ success: false, message: "Server error updating session", error: error.message });
  }
};

// Delete a session (teacher only)
export const deleteSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = await ClassSession.findById(sessionId);
    if (!session) {
      return res.status(404).json({ success: false, message: "Session not found" });
    }

    const { allowed } = await isTeacherForBatch(session.batch, req.user._id);
    if (!allowed) {
      return res.status(403).json({ success: false, message: "Only the batch teacher can delete sessions" });
    }

    await AttendanceRecord.deleteMany({ session: sessionId });
    await ClassSession.findByIdAndDelete(sessionId);
    res.json({ success: true, message: "Session deleted" });
  } catch (error) {
    console.error("Delete session error:", error);
    res.status(500).json({ success: false, message: "Server error deleting session", error: error.message });
  }
};

// Get attendance for a session (teacher only)
export const getSessionAttendance = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = await ClassSession.findById(sessionId);
    if (!session) {
      return res.status(404).json({ success: false, message: "Session not found" });
    }

    const { allowed } = await isTeacherForBatch(session.batch, req.user._id);
    if (!allowed) {
      return res.status(403).json({ success: false, message: "Only the batch teacher can view attendance" });
    }

    const records = await AttendanceRecord.find({ session: sessionId })
      .populate("student", "name email")
      .lean();

    res.json({ success: true, attendance: records });
  } catch (error) {
    console.error("Get session attendance error:", error);
    res.status(500).json({ success: false, message: "Server error fetching attendance", error: error.message });
  }
};

// Mark attendance (teacher only) - bulk upsert
export const markAttendance = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { records } = req.body; // [{ studentId, status, note }]

    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ success: false, message: "No attendance records provided" });
    }

    const session = await ClassSession.findById(sessionId);
    if (!session) {
      return res.status(404).json({ success: false, message: "Session not found" });
    }

    const { allowed } = await isTeacherForBatch(session.batch, req.user._id);
    if (!allowed) {
      return res.status(403).json({ success: false, message: "Only the batch teacher can mark attendance" });
    }

    const validStatuses = ["present", "absent", "late", "excused"];
    const bulk = records.map((r) => ({
      updateOne: {
        filter: { session: sessionId, student: r.studentId },
        update: {
          $set: {
            session: sessionId,
            batch: session.batch,
            student: r.studentId,
            status: validStatuses.includes(r.status) ? r.status : "present",
            note: r.note || "",
            markedBy: req.user._id,
            markedAt: new Date(),
          },
        },
        upsert: true,
      },
    }));

    if (bulk.length > 0) {
      await AttendanceRecord.bulkWrite(bulk);
    }

    res.json({ success: true, message: "Attendance updated" });
  } catch (error) {
    console.error("Mark attendance error:", error);
    res.status(500).json({ success: false, message: "Server error marking attendance", error: error.message });
  }
};

// Student attendance summary for a batch
export const getMyAttendanceSummary = async (req, res) => {
  try {
    const { batchId } = req.params;

    const enrollment = await BatchEnrollment.findOne({ batch: batchId, student: req.user._id });
    const batch = await Batch.findById(batchId);
    if (!batch || !enrollment) {
      return res.status(403).json({ success: false, message: "Not enrolled in this batch" });
    }

    const sessions = await ClassSession.find({ batch: batchId }).select("_id startTime").lean();
    const sessionIds = sessions.map((s) => s._id);

    const records = await AttendanceRecord.find({
      session: { $in: sessionIds },
      student: req.user._id,
    })
      .select("status")
      .lean();

    const summary = { present: 0, absent: 0, late: 0, excused: 0 };
    records.forEach((r) => {
      summary[r.status] = (summary[r.status] || 0) + 1;
    });

    res.json({
      success: true,
      summary,
      totalSessions: sessions.length,
      attendedSessions: records.length,
    });
  } catch (error) {
    console.error("Attendance summary error:", error);
    res.status(500).json({ success: false, message: "Server error fetching attendance summary", error: error.message });
  }
};


