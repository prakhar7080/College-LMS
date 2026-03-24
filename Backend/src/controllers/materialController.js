import Material from "../models/Material.js";
import Batch from "../models/Batch.js";
import BatchEnrollment from "../models/BatchEnrollment.js";

// Upload material to batch
// Types: note (PDF), assignment (PDF + dueDate), link (URL)
export const uploadMaterial = async (req, res) => {
  try {
    const { batchId } = req.params;
    const { title, description, type, linkUrl, dueDate } = req.body;
    const file = req.file; // From multer

    if (!title || !type) {
      return res.status(400).json({ 
        success: false,
        message: "Title and type are required" 
      });
    }

    // Validate type
    const validTypes = ["note", "assignment", "link"];
    if (!validTypes.includes(type)) {
      return res.status(400).json({ 
        success: false,
        message: "Invalid material type. Must be: note, assignment, or link" 
      });
    }

    // Validate based on type
    if (type === "note" || type === "assignment") {
      // PDF file is required for notes and assignments
      if (!file) {
        return res.status(400).json({ 
          success: false,
          message: `PDF file is required for ${type} type` 
        });
      }
    }

    if (type === "link") {
      // URL is required for links
      if (!linkUrl || !linkUrl.trim()) {
        return res.status(400).json({ 
          success: false,
          message: "URL is required for link type" 
        });
      }
      // Basic URL validation
      try {
        new URL(linkUrl);
      } catch {
        return res.status(400).json({ 
          success: false,
          message: "Please enter a valid URL" 
        });
      }
    }

    if (type === "assignment") {
      // Due date is required for assignments
      if (!dueDate) {
        return res.status(400).json({ 
          success: false,
          message: "Due date is required for assignments" 
        });
      }
      // Validate due date is in the future
      const dueDateObj = new Date(dueDate);
      if (isNaN(dueDateObj.getTime())) {
        return res.status(400).json({ 
          success: false,
          message: "Please enter a valid due date" 
        });
      }
    }

    const batch = await Batch.findById(batchId);

    if (!batch) {
      return res.status(404).json({ 
        success: false,
        message: "Batch not found" 
      });
    }

    const isTeacher = batch.teacher.toString() === req.user._id.toString();
    const isCR = batch.classRepresentatives?.some(
      (id) => id.toString() === req.user._id.toString()
    );

    // Permissions:
    // - Teacher: all types
    // - CR: only note/link (no assignment)
    if (!isTeacher && !isCR) {
      return res.status(403).json({
        success: false,
        message: "Only the batch teacher or CRs can upload materials"
      });
    }

    if (isCR && type === "assignment") {
      return res.status(403).json({
        success: false,
        message: "CRs cannot create assignments"
      });
    }

    // Prepare material data
    const materialData = {
      title,
      description: description || "",
      type,
      batch: batchId,
      uploadedBy: req.user._id
    };

    // Handle based on type
    if (type === "note" || type === "assignment") {
      // PDF file upload
      const fileUrl = `/api/uploads/materials/${file.filename}`;
      materialData.fileUrl = fileUrl;
      materialData.fileName = file.originalname;
      materialData.fileSize = file.size;
      materialData.mimeType = file.mimetype;
      
      if (type === "assignment" && dueDate) {
        materialData.dueDate = new Date(dueDate);
      }
    } else if (type === "link") {
      // Link URL
      materialData.linkUrl = linkUrl.trim();
    }

    const material = await Material.create(materialData);

    res.status(201).json({
      success: true,
      message: "Material uploaded successfully",
      material
    });
  } catch (error) {
    console.error("Upload material error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error uploading material",
      error: error.message 
    });
  }
};

// Get all materials in a batch
export const getBatchMaterials = async (req, res) => {
  try {
    const { batchId } = req.params;

    const batch = await Batch.findById(batchId);

    if (!batch) {
      return res.status(404).json({ 
        success: false,
        message: "Batch not found" 
      });
    }

    // Check if user has access (teacher or enrolled student)
    const isTeacher = batch.teacher.toString() === req.user._id.toString();
    let isEnrolled = false;

    if (!isTeacher) {
      const enrollment = await BatchEnrollment.findOne({
        student: req.user._id,
        batch: batchId
      });
      isEnrolled = !!enrollment;
    }

    if (!isTeacher && !isEnrolled) {
      return res.status(403).json({ 
        success: false,
        message: "You don't have access to this batch's materials" 
      });
    }

    const materials = await Material.find({ batch: batchId })
      .populate("uploadedBy", "name email")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      materials
    });
  } catch (error) {
    console.error("Get batch materials error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error fetching materials" 
    });
  }
};

// Get material by ID
export const getMaterialById = async (req, res) => {
  try {
    const { materialId } = req.params;

    const material = await Material.findById(materialId)
      .populate("uploadedBy", "name email")
      .populate({
        path: "batch",
        populate: {
          path: "teacher",
          select: "name email"
        }
      });

    if (!material) {
      return res.status(404).json({ 
        success: false,
        message: "Material not found" 
      });
    }

    // Check if user has access
    const batch = material.batch;
    const isTeacher = batch.teacher._id.toString() === req.user._id.toString();
    let isEnrolled = false;

    if (!isTeacher) {
      const enrollment = await BatchEnrollment.findOne({
        student: req.user._id,
        batch: batch._id
      });
      isEnrolled = !!enrollment;
    }

    if (!isTeacher && !isEnrolled) {
      return res.status(403).json({ 
        success: false,
        message: "You don't have access to this material" 
      });
    }

    res.json({
      success: true,
      material
    });
  } catch (error) {
    console.error("Get material by ID error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error fetching material" 
    });
  }
};

// Update material
export const updateMaterial = async (req, res) => {
  try {
    const { materialId } = req.params;
    const { title, description, linkUrl, dueDate } = req.body;

    const material = await Material.findById(materialId).populate("batch");

    if (!material) {
      return res.status(404).json({ 
        success: false,
        message: "Material not found" 
      });
    }

    // Check if user is the teacher
    const batch = material.batch;
    const isBatchTeacher = batch.teacher.toString() === req.user._id.toString();

    if (!isBatchTeacher) {
      return res.status(403).json({ 
        success: false,
        message: "Only the batch teacher can update materials" 
      });
    }

    if (title) material.title = title;
    if (description !== undefined) material.description = description;
    if (linkUrl && material.type === "link") material.linkUrl = linkUrl;
    if (dueDate && material.type === "assignment") material.dueDate = new Date(dueDate);

    await material.save();

    res.json({
      success: true,
      message: "Material updated successfully",
      material
    });
  } catch (error) {
    console.error("Update material error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error updating material" 
    });
  }
};

// Delete material
export const deleteMaterial = async (req, res) => {
  try {
    const { materialId } = req.params;

    const material = await Material.findById(materialId).populate("batch");

    if (!material) {
      return res.status(404).json({ 
        success: false,
        message: "Material not found" 
      });
    }

    // Check if user is the batch teacher
    const batch = material.batch;
    const isBatchTeacher = batch.teacher.toString() === req.user._id.toString();

    if (!isBatchTeacher) {
      return res.status(403).json({ 
        success: false,
        message: "Only the batch teacher can delete materials" 
      });
    }

    await Material.findByIdAndDelete(materialId);

    res.json({
      success: true,
      message: "Material deleted successfully"
    });
  } catch (error) {
    console.error("Delete material error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error deleting material" 
    });
  }
};
