const mongoose = require('mongoose');

const STAGES = ['Applied', 'OA', 'Interview', 'Offer', 'Rejected'];

const prepTaskSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    done: { type: Boolean, default: false },
  },
  { _id: true }
);

const DEFAULT_PREP_TASKS = [
  { label: 'Tailor resume to job description', done: false },
  { label: 'Research company products & tech stack', done: false },
  { label: 'Review core DSA & system design patterns', done: false },
  { label: 'Prepare STAR behavioral examples', done: false },
];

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
    initialFollowUpDate: {
      type: Date,
      default: Date.now,
    },
    followUpDate: {
      type: Date,
      default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // +7 days default
    },
    prepTasks: {
      type: [prepTaskSchema],
      default: () => DEFAULT_PREP_TASKS,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
    coordinates: {
        lat: { type: Number, default: null },
        lng: { type: Number, default: null },
    },

  },
  { timestamps: true }
);

const Application = mongoose.model('Application', applicationSchema);
module.exports = Application;
module.exports.STAGES = STAGES;
