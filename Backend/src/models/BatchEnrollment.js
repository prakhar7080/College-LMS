import mongoose from "mongoose";

const batchEnrollmentSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Batch",
      required: true
    }
  },
  { timestamps: true }
);

// Ensure one enrollment per student per batch
batchEnrollmentSchema.index({ student: 1, batch: 1 }, { unique: true });

const BatchEnrollment = mongoose.model("BatchEnrollment", batchEnrollmentSchema);
export default BatchEnrollment;


