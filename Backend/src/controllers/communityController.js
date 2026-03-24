import Batch from "../models/Batch.js";
import BatchEnrollment from "../models/BatchEnrollment.js";
import BatchMessage from "../models/BatchMessage.js";

// Get messages for a batch
export const getBatchMessages = async (req, res) => {
  try {
    const { batchId } = req.params;
    const { studentId } = req.query;

    const batch = await Batch.findById(batchId);
    if (!batch) {
      return res.status(404).json({ success: false, message: "Batch not found" });
    }

    // Auth check: teacher or enrolled student
    const isTeacher = batch.teacher.toString() === req.user._id.toString();
    let isEnrolled = false;
    if (!isTeacher) {
      const enrollment = await BatchEnrollment.findOne({ student: req.user._id, batch: batchId });
      isEnrolled = !!enrollment;
    }
    if (!isTeacher && !isEnrolled) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    // Determine target student for the thread
    let targetStudentId = studentId;
    if (!isTeacher) {
      targetStudentId = req.user._id.toString();
    }
    if (isTeacher && !targetStudentId) {
      return res.status(400).json({ success: false, message: "studentId is required for teacher view" });
    }

    // Verify the student is enrolled
    const studentEnroll = await BatchEnrollment.findOne({ student: targetStudentId, batch: batchId });
    if (!studentEnroll) {
      return res.status(404).json({ success: false, message: "Student not enrolled in this batch" });
    }

    const messages = await BatchMessage.find({ batch: batchId, student: targetStudentId })
      .populate("sender", "name email role")
      .sort({ createdAt: 1 }); // oldest to newest

    res.json({ success: true, messages });
  } catch (error) {
    console.error("Get batch messages error:", error);
    res.status(500).json({ success: false, message: "Server error fetching messages" });
  }
};

// Post a new message
export const postBatchMessage = async (req, res) => {
  try {
    const { batchId } = req.params;
    const { content, studentId } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: "Message content is required" });
    }

    if (content.length > 2000) {
      return res.status(400).json({ success: false, message: "Message too long (max 2000 chars)" });
    }

    const batch = await Batch.findById(batchId);
    if (!batch) {
      return res.status(404).json({ success: false, message: "Batch not found" });
    }

    // Auth check: teacher or enrolled student
    const isTeacher = batch.teacher.toString() === req.user._id.toString();
    let isEnrolled = false;
    if (!isTeacher) {
      const enrollment = await BatchEnrollment.findOne({ student: req.user._id, batch: batchId });
      isEnrolled = !!enrollment;
    }
    if (!isTeacher && !isEnrolled) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    // Determine the student thread
    let targetStudentId = studentId;
    if (!isTeacher) {
      targetStudentId = req.user._id.toString();
    }
    if (isTeacher && !targetStudentId) {
      return res.status(400).json({ success: false, message: "studentId is required for teacher messages" });
    }

    // Verify student enrollment
    const studentEnroll = await BatchEnrollment.findOne({ student: targetStudentId, batch: batchId });
    if (!studentEnroll) {
      return res.status(404).json({ success: false, message: "Student not enrolled in this batch" });
    }

    const message = await BatchMessage.create({
      batch: batchId,
      sender: req.user._id,
      senderRole: isTeacher ? "teacher" : "student",
      student: targetStudentId,
      content: content.trim()
    });

    const populated = await message.populate("sender", "name email role");

    res.status(201).json({
      success: true,
      message: "Message posted",
      data: populated
    });
  } catch (error) {
    console.error("Post batch message error:", error);
    res.status(500).json({ success: false, message: "Server error posting message" });
  }
};


