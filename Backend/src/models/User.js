// models/User.js
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
  },
  phone: {
    type: String,
    required: function() {
      return this.role === 'teacher';
    },
    default: '',
  },
  password: {
    type: String,
    required: true,
  },
  profilePicUrl: {
    type: String,
  },
  summary: {
    type: String,
    default: '',
  },
  // Profile enhancement fields
  rollNumber: {
    type: String,
    default: '',
  },
  admissionNumber: {
    type: String,
    default: '',
  },
  department: {
    type: String,
    default: '',
  },
  year: {
    type: String,
    enum: ['', '1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year'],
    default: '',
  },
  section: {
    type: String,
    default: '',
  },
  skills: {
    type: [String],
    default: [],
  },
  isEmailVerified: {
    type: Boolean,
    default: false,
  },
  otp: {
    code: { type: String },
    expiresAt: { type: Date },
    attempts: { type: Number, default: 0 },
    lastSent: { type: Date },
  },
  passwordReset: {
    code: { type: String },
    expiresAt: { type: Date },
    attempts: { type: Number, default: 0 },
    requestedAt: { type: Date },
  },
  preferences: {
    emailNotifications: {
      type: Boolean,
      default: true,
    },
  },
  role: {
    type: String,
    enum: ['student', 'teacher', 'admin'],
    default: 'student',
  },
}, { timestamps: true });

// Add any existing methods or pre-save hooks you have
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};
const User = mongoose.model('User', userSchema);
export default User;


