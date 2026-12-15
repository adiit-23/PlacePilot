const mongoose = require('mongoose');

const STAGES = ['Applied', 'OA', 'Interview', 'Offer', 'Rejected'];

const applicationSchema = new mongoose.Schema(
  {
    company: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      maxlength: [100, 'Company name cannot exceed 100 characters'],
    },
    role: {
      type: String,
      required: [true, 'Role title is required'],
      trim: true,
      maxlength: [100, 'Role title cannot exceed 100 characters'],
    },
    status: {
      type: String,
      enum: {
        values: STAGES,
        message: '{VALUE} is not a valid pipeline stage',
      },
      default: 'Applied',
    },
    compensation: {
      type: Number,
      min: [0, 'Compensation cannot be negative'],
      default: 0,
    },
    location: {
      type: String,
      trim: true,
      default: 'Remote',
    },
    appliedDate: {
      type: Date,
      default: Date.now,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Application', applicationSchema);
