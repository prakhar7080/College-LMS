import Announcement from "../models/Announcement.js";
import Batch from "../models/Batch.js";
import BatchEnrollment from "../models/BatchEnrollment.js";

// Create announcement (Teacher only)
export const createAnnouncement = async (req, res) => {
  try {
    const { batchId } = req.params;
    const { title, content, isPinned } = req.body;

    if (!title || !content) {
      return res.status(400).json({
        success: false,
        message: "Title and content are required"
      });
    }

    const batch = await Batch.findById(batchId);
    if (!batch) {
      return res.status(404).json({
        success: false,
        message: "Batch not found"
      });
    }

    if (batch.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only the batch teacher can create announcements"
      });
    }

    const announcement = await Announcement.create({
      title,
      content,
      batch: batchId,
      createdBy: req.user._id,
      isPinned: isPinned || false
    });

    res.status(201).json({
      success: true,
      message: "Announcement created successfully",
      announcement
    });
  } catch (error) {
    console.error("Create announcement error:", error);
    res.status(500).json({
      success: false,
      message: "Server error creating announcement",
      error: error.message
    });
  }
};

// Get batch announcements
export const getBatchAnnouncements = async (req, res) => {
  try {
    const { batchId } = req.params;

    const batch = await Batch.findById(batchId);
    if (!batch) {
      return res.status(404).json({
        success: false,
        message: "Batch not found"
      });
    }

    // Check if user is teacher or enrolled student
    const isTeacher = batch.teacher.toString() === req.user._id.toString();
    const isEnrolled = await BatchEnrollment.exists({
      batch: batchId,
      student: req.user._id
    });

    if (!isTeacher && !isEnrolled) {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }

    const announcements = await Announcement.find({ batch: batchId })
      .populate("createdBy", "name")
      .sort({ isPinned: -1, createdAt: -1 })
      .lean();

    res.json({
      success: true,
      announcements
    });
  } catch (error) {
    console.error("Get announcements error:", error);
    res.status(500).json({
      success: false,
      message: "Server error fetching announcements",
      error: error.message
    });
  }
};

// Update announcement (Teacher only)
export const updateAnnouncement = async (req, res) => {
  try {
    const { announcementId } = req.params;
    const { title, content, isPinned } = req.body;

    const announcement = await Announcement.findById(announcementId);
    if (!announcement) {
      return res.status(404).json({
        success: false,
        message: "Announcement not found"
      });
    }

    const batch = await Batch.findById(announcement.batch);
    if (batch.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only the batch teacher can update announcements"
      });
    }

    if (title) announcement.title = title;
    if (content) announcement.content = content;
    if (isPinned !== undefined) announcement.isPinned = isPinned;

    await announcement.save();

    res.json({
      success: true,
      message: "Announcement updated successfully",
      announcement
    });
  } catch (error) {
    console.error("Update announcement error:", error);
    res.status(500).json({
      success: false,
      message: "Server error updating announcement",
      error: error.message
    });
  }
};

// Delete announcement (Teacher only)
export const deleteAnnouncement = async (req, res) => {
  try {
    const { announcementId } = req.params;

    const announcement = await Announcement.findById(announcementId);
    if (!announcement) {
      return res.status(404).json({
        success: false,
        message: "Announcement not found"
      });
    }

    const batch = await Batch.findById(announcement.batch);
    if (batch.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only the batch teacher can delete announcements"
      });
    }

    await Announcement.findByIdAndDelete(announcementId);

    res.json({
      success: true,
      message: "Announcement deleted successfully"
    });
  } catch (error) {
    console.error("Delete announcement error:", error);
    res.status(500).json({
      success: false,
      message: "Server error deleting announcement",
      error: error.message
    });
  }
};





