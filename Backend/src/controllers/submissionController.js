import AssignmentSubmission from "../models/AssignmentSubmission.js";
import Material from "../models/Material.js";
import Batch from "../models/Batch.js";
import BatchEnrollment from "../models/BatchEnrollment.js";

// Submit assignment (Student only)
export const submitAssignment = async (req, res) => {
  try {
    const { materialId } = req.params;
    const file = req.file; // From multer

    const assignment = await Material.findById(materialId).populate("batch");

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Assignment not found"
      });
    }

    if (assignment.type !== "assignment") {
      return res.status(400).json({
        success: false,
        message: "This material is not an assignment"
      });
    }

    // Verify student is enrolled
    const isEnrolled = await BatchEnrollment.exists({
      batch: assignment.batch._id,
      student: req.user._id
    });

    if (!isEnrolled) {
      return res.status(403).json({
        success: false,
        message: "You must be enrolled in this batch to submit assignments"
      });
    }

    if (!file) {
      return res.status(400).json({
        success: false,
        message: "File is required for submission"
      });
    }

    // Check if due date has passed
    const isLate = assignment.dueDate && new Date() > new Date(assignment.dueDate);

    // Check for existing submission (optional - can allow multiple submissions)
    // For now, we'll allow multiple submissions but show the latest one
    const fileUrl = `/api/uploads/submissions/${file.filename}`;

    const submission = await AssignmentSubmission.create({
      assignment: materialId,
      student: req.user._id,
      batch: assignment.batch._id,
      fileUrl,
      fileName: file.originalname,
      fileSize: file.size,
      mimeType: file.mimetype,
      isLate,
      submittedAt: new Date()
    });

    res.status(201).json({
      success: true,
      message: isLate ? "Assignment submitted (late submission)" : "Assignment submitted successfully",
      submission
    });
  } catch (error) {
    console.error("Submit assignment error:", error);
    res.status(500).json({
      success: false,
      message: "Server error submitting assignment",
      error: error.message
    });
  }
};

// Get all submissions for an assignment (Teacher only)
export const getAssignmentSubmissions = async (req, res) => {
  try {
    const { materialId } = req.params;

    const assignment = await Material.findById(materialId).populate("batch");

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Assignment not found"
      });
    }

    if (assignment.type !== "assignment") {
      return res.status(400).json({
        success: false,
        message: "This material is not an assignment"
      });
    }

    // Verify user is the teacher
    const batch = assignment.batch;
    if (batch.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only the batch teacher can view submissions"
      });
    }

    const submissions = await AssignmentSubmission.find({ assignment: materialId })
      .populate("student", "name email phone")
      .populate("gradedBy", "name email")
      .sort({ submittedAt: -1 })
      .lean();

    // Get all enrolled students
    const enrolledStudents = await BatchEnrollment.find({ batch: batch._id })
      .populate("student", "name email phone")
      .lean();

    const studentIdsWithSubmissions = new Set(submissions.map(s => s.student._id.toString()));
    
    // Mark which students haven't submitted
    const studentsWithoutSubmission = enrolledStudents
      .filter(e => !studentIdsWithSubmissions.has(e.student._id.toString()))
      .map(e => ({
        student: e.student,
        hasSubmitted: false
      }));

    res.json({
      success: true,
      assignment: {
        _id: assignment._id,
        title: assignment.title,
        dueDate: assignment.dueDate
      },
      submissions,
      studentsWithoutSubmission,
      stats: {
        total: enrolledStudents.length,
        submitted: submissions.length,
        pending: enrolledStudents.length - submissions.length,
        graded: submissions.filter(s => s.grade !== null).length,
        pendingGrading: submissions.filter(s => s.grade === null).length
      }
    });
  } catch (error) {
    console.error("Get submissions error:", error);
    res.status(500).json({
      success: false,
      message: "Server error fetching submissions",
      error: error.message
    });
  }
};

// Get student's submission for an assignment
export const getMySubmission = async (req, res) => {
  try {
    const { materialId } = req.params;

    const assignment = await Material.findById(materialId);

    if (!assignment || assignment.type !== "assignment") {
      return res.status(404).json({
        success: false,
        message: "Assignment not found"
      });
    }

    const submission = await AssignmentSubmission.findOne({
      assignment: materialId,
      student: req.user._id
    })
      .populate("gradedBy", "name email")
      .sort({ submittedAt: -1 })
      .lean();

    res.json({
      success: true,
      submission: submission || null,
      assignment: {
        _id: assignment._id,
        title: assignment.title,
        dueDate: assignment.dueDate
      }
    });
  } catch (error) {
    console.error("Get my submission error:", error);
    res.status(500).json({
      success: false,
      message: "Server error fetching submission",
      error: error.message
    });
  }
};

// Grade a submission (Teacher only)
export const gradeSubmission = async (req, res) => {
  try {
    const { submissionId } = req.params;
    const { grade, feedback } = req.body;

    if (grade === undefined || grade === null) {
      return res.status(400).json({
        success: false,
        message: "Grade is required"
      });
    }

    if (grade < 0 || grade > 100) {
      return res.status(400).json({
        success: false,
        message: "Grade must be between 0 and 100"
      });
    }

    const submission = await AssignmentSubmission.findById(submissionId)
      .populate({
        path: "assignment",
        populate: { path: "batch" }
      });

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: "Submission not found"
      });
    }

    // Verify user is the teacher
    const batch = submission.assignment.batch;
    if (batch.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only the batch teacher can grade submissions"
      });
    }

    submission.grade = grade;
    submission.feedback = feedback || "";
    submission.gradedBy = req.user._id;
    submission.gradedAt = new Date();

    await submission.save();

    res.json({
      success: true,
      message: "Submission graded successfully",
      submission
    });
  } catch (error) {
    console.error("Grade submission error:", error);
    res.status(500).json({
      success: false,
      message: "Server error grading submission",
      error: error.message
    });
  }
};




