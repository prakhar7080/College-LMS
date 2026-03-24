import mongoose from "mongoose";
import crypto from "crypto";

const batchSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      default: ""
    },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    joinCode: {
      type: String,
      required: false, // Will be auto-generated in pre-save hook
      unique: true,
      uppercase: true
    },
    isActive: {
      type: Boolean,
      default: true
    },
    classRepresentatives: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
      }
    ]
  },
  { timestamps: true }
);

// Limit to max 2 CRs
batchSchema.pre("save", function(next) {
  if (this.classRepresentatives && this.classRepresentatives.length > 2) {
    return next(new Error("A maximum of 2 class representatives are allowed."));
  }
  next();
});

// Generate unique join code before saving
batchSchema.pre("save", async function(next) {
  // Only generate joinCode for new documents that don't have one
  if (!this.isNew || this.joinCode) {
    return next();
  }
  
  const BatchModel = this.constructor;
  let code;
  let isUnique = false;
  let attempts = 0;
  const maxAttempts = 10;
  
  while (!isUnique && attempts < maxAttempts) {
    // Generate 6-character alphanumeric code
    code = crypto.randomBytes(3).toString("hex").toUpperCase().substring(0, 6);
    const existing = await BatchModel.findOne({ joinCode: code });
    if (!existing) {
      isUnique = true;
    }
    attempts++;
  }
  
  if (!isUnique) {
    return next(new Error("Failed to generate unique join code after multiple attempts"));
  }
  
  this.joinCode = code;
  next();
});

const Batch = mongoose.model("Batch", batchSchema);
export default Batch;

