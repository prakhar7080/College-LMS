import mongoose from "mongoose";

const classSessionSchema = new mongoose.Schema(
  {
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Batch",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
    },
    startTime: {
      type: Date,
      required: true,
    },
    endTime: {
      type: Date,
      required: true,
    },
    location: {
      type: String,
      default: "",
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

// Ensure endTime is after startTime
classSessionSchema.pre("save", function (next) {
  if (this.startTime && this.endTime && this.endTime <= this.startTime) {
    return next(new Error("End time must be after start time"));
  }
  return next();
});

classSessionSchema.index({ batch: 1, startTime: 1 });

const ClassSession = mongoose.model("ClassSession", classSessionSchema);
export default ClassSession;


