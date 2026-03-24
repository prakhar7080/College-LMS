import Batch from "../models/Batch.js";
import BatchEnrollment from "../models/BatchEnrollment.js";
import User from "../models/User.js";
import crypto from "crypto";

// Create a new batch
export const createBatch = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({ 
        success: false,
        message: "Batch name is required" 
      });
    }

    // Check if user is a teacher
    if (req.user.role !== "teacher" && req.user.role !== "admin") {
      return res.status(403).json({ 
        success: false,
        message: "Only teachers can create batches" 
      });
    }

    const batch = await Batch.create({
      name,
      description: description || "",
      teacher: req.user._id
    });

    res.status(201).json({
      success: true,
      message: "Batch created successfully",
      batch
    });
  } catch (error) {
    console.error("Create batch error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error creating batch",
      error: error.message 
    });
  }
};

// Get all batches for a teacher
export const getTeacherBatches = async (req, res) => {
  try {
    const batches = await Batch.find({ teacher: req.user._id })
      .populate("teacher", "name email phone")
      .sort({ createdAt: -1 });

    // Get student count for each batch
    const batchesWithCounts = await Promise.all(
      batches.map(async (batch) => {
        const studentCount = await BatchEnrollment.countDocuments({ batch: batch._id });
        return {
          ...batch.toObject(),
          studentCount
        };
      })
    );

    res.json({
      success: true,
      batches: batchesWithCounts
    });
  } catch (error) {
    console.error("Get teacher batches error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error fetching batches" 
    });
  }
};

// Get batch by ID with details
export const getBatchById = async (req, res) => {
  try {
    const { batchId } = req.params;

    const batch = await Batch.findById(batchId)
      .populate("teacher", "name email phone")
      .populate("classRepresentatives", "name email phone");

    if (!batch) {
      return res.status(404).json({ 
        success: false,
        message: "Batch not found" 
      });
    }

    // Check if user has access (teacher or enrolled student)
    const isTeacher = batch.teacher._id.toString() === req.user._id.toString();
    let isEnrolled = false;
    let isCR = false;

    if (!isTeacher) {
      const enrollment = await BatchEnrollment.findOne({
        student: req.user._id,
        batch: batchId
      });
      isEnrolled = !!enrollment;
    }

    if (batch.classRepresentatives?.length) {
      isCR = batch.classRepresentatives.some(
        (cr) => cr._id.toString() === req.user._id.toString()
      );
    }

    if (!isTeacher && !isEnrolled) {
      return res.status(403).json({ 
        success: false,
        message: "You don't have access to this batch" 
      });
    }

    const studentCount = await BatchEnrollment.countDocuments({ batch: batchId });

    res.json({
      success: true,
      batch: {
        ...batch.toObject(),
        studentCount,
        isTeacher,
        isEnrolled,
        isCR
      }
    });
  } catch (error) {
    console.error("Get batch by ID error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error fetching batch" 
    });
  }
};

// Update class representatives (max 2) by teacher
export const updateClassRepresentatives = async (req, res) => {
  try {
    const { batchId } = req.params;
    const { crIds } = req.body; // expecting array of student ids

    if (!Array.isArray(crIds)) {
      return res.status(400).json({ success: false, message: "crIds must be an array" });
    }
    const uniqueIds = [...new Set(crIds.filter(Boolean))];
    if (uniqueIds.length > 2) {
      return res.status(400).json({ success: false, message: "Only up to 2 CRs allowed" });
    }

    const batch = await Batch.findById(batchId);
    if (!batch) {
      return res.status(404).json({ success: false, message: "Batch not found" });
    }

    if (batch.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Only the batch teacher can set CRs" });
    }

    // Validate all provided students are enrolled
    const enrollments = await BatchEnrollment.find({
      batch: batchId,
      student: { $in: uniqueIds }
    }).lean();
    if (enrollments.length !== uniqueIds.length) {
      return res.status(400).json({ success: false, message: "All CRs must be enrolled students" });
    }

    batch.classRepresentatives = uniqueIds;
    await batch.save();

    const populated = await Batch.findById(batchId)
      .populate("classRepresentatives", "name email");

    res.json({
      success: true,
      message: "Class representatives updated",
      classRepresentatives: populated.classRepresentatives
    });
  } catch (error) {
    console.error("Update CRs error:", error);
    res.status(500).json({ success: false, message: "Server error updating CRs" });
  }
};

// Update batch
export const updateBatch = async (req, res) => {
  try {
    const { batchId } = req.params;
    const { name, description, isActive } = req.body;

    const batch = await Batch.findById(batchId);

    if (!batch) {
      return res.status(404).json({ 
        success: false,
        message: "Batch not found" 
      });
    }

    // Check if user is the teacher
    if (batch.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({ 
        success: false,
        message: "Only the batch teacher can update it" 
      });
    }

    if (name) batch.name = name;
    if (description !== undefined) batch.description = description;
    if (typeof isActive === "boolean") batch.isActive = isActive;

    await batch.save();

    res.json({
      success: true,
      message: "Batch updated successfully",
      batch
    });
  } catch (error) {
    console.error("Update batch error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error updating batch" 
    });
  }
};

// Delete batch
export const deleteBatch = async (req, res) => {
  try {
    const { batchId } = req.params;

    const batch = await Batch.findById(batchId);

    if (!batch) {
      return res.status(404).json({ 
        success: false,
        message: "Batch not found" 
      });
    }

    // Check if user is the teacher
    if (batch.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({ 
        success: false,
        message: "Only the batch teacher can delete it" 
      });
    }

    // Delete all enrollments and materials associated with this batch
    await BatchEnrollment.deleteMany({ batch: batchId });
    // Note: Materials will be deleted via cascade or separately

    await Batch.findByIdAndDelete(batchId);

    res.json({
      success: true,
      message: "Batch deleted successfully"
    });
  } catch (error) {
    console.error("Delete batch error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error deleting batch" 
    });
  }
};

// Join batch with code
export const joinBatch = async (req, res) => {
  try {
    const { joinCode } = req.body;

    if (!joinCode) {
      return res.status(400).json({ 
        success: false,
        message: "Join code is required" 
      });
    }

    const batch = await Batch.findOne({ 
      joinCode: joinCode.toUpperCase(),
      isActive: true 
    });

    if (!batch) {
      return res.status(404).json({ 
        success: false,
        message: "Invalid or inactive batch code" 
      });
    }

    // Check if already enrolled
    const existingEnrollment = await BatchEnrollment.findOne({
      student: req.user._id,
      batch: batch._id
    });

    if (existingEnrollment) {
      return res.status(400).json({ 
        success: false,
        message: "You are already enrolled in this batch" 
      });
    }

    // Create enrollment
    const enrollment = await BatchEnrollment.create({
      student: req.user._id,
      batch: batch._id
    });

    res.status(201).json({
      success: true,
      message: "Successfully joined batch",
      batch: await Batch.findById(batch._id).populate("teacher", "name email phone"),
      enrollment
    });
  } catch (error) {
    console.error("Join batch error:", error);
    if (error.code === 11000) {
      return res.status(400).json({ 
        success: false,
        message: "You are already enrolled in this batch" 
      });
    }
    res.status(500).json({ 
      success: false,
      message: "Server error joining batch" 
    });
  }
};

// Get all batches a student is enrolled in
export const getStudentBatches = async (req, res) => {
  try {
    const enrollments = await BatchEnrollment.find({ student: req.user._id })
      .populate({
        path: "batch",
        populate: {
          path: "teacher",
          select: "name email phone"
        }
      })
      .sort({ createdAt: -1 });

    const batches = enrollments
      .filter(enrollment => enrollment.batch && enrollment.batch.isActive)
      .map(enrollment => enrollment.batch);

    res.json({
      success: true,
      batches
    });
  } catch (error) {
    console.error("Get student batches error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error fetching batches" 
    });
  }
};

// Get students in a batch (teacher only)
export const getBatchStudents = async (req, res) => {
  try {
    const { batchId } = req.params;

    const batch = await Batch.findById(batchId);

    if (!batch) {
      return res.status(404).json({ 
        success: false,
        message: "Batch not found" 
      });
    }

    // Check if user is the teacher
    if (batch.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({ 
        success: false,
        message: "Only the batch teacher can view students" 
      });
    }

    const enrollments = await BatchEnrollment.find({ batch: batchId })
      .populate("student", "name email phone profilePicUrl")
      .sort({ createdAt: -1 });

    const students = enrollments.map(enrollment => enrollment.student);

    res.json({
      success: true,
      students
    });
  } catch (error) {
    console.error("Get batch students error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error fetching students" 
    });
  }
};

// Regenerate join code
export const regenerateJoinCode = async (req, res) => {
  try {
    const { batchId } = req.params;

    const batch = await Batch.findById(batchId);

    if (!batch) {
      return res.status(404).json({ 
        success: false,
        message: "Batch not found" 
      });
    }

    // Check if user is the teacher
    if (batch.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({ 
        success: false,
        message: "Only the batch teacher can regenerate the join code" 
      });
    }

    // Generate new code
    let code;
    let isUnique = false;
    while (!isUnique) {
      code = crypto.randomBytes(3).toString("hex").toUpperCase().substring(0, 6);
      const existing = await Batch.findOne({ joinCode: code });
      if (!existing || existing._id.toString() === batchId) isUnique = true;
    }

    batch.joinCode = code;
    await batch.save();

    res.json({
      success: true,
      message: "Join code regenerated successfully",
      batch
    });
  } catch (error) {
    console.error("Regenerate join code error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error regenerating join code" 
    });
  }
};

