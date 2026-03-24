import mongoose from "mongoose";

const materialSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      default: ""
    },
    type: {
      type: String,
      enum: ["note", "assignment", "link"],
      required: true
    },
    // For PDF files (notes and assignments)
    fileUrl: {
      type: String,
      default: ""
    },
    fileName: {
      type: String,
      default: ""
    },
    fileSize: {
      type: Number,
      default: 0
    },
    mimeType: {
      type: String,
      default: ""
    },
    // For link type materials
    linkUrl: {
      type: String,
      default: ""
    },
    // For assignments - due date
    dueDate: {
      type: Date,
      default: null
    },
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Batch",
      required: true
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    }
  },
  { timestamps: true }
);

const Material = mongoose.model("Material", materialSchema);
export default Material;
