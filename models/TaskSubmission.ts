import mongoose, { type Document, Schema } from "mongoose"

export interface IDeliverable {
  type: "image" | "document" | "link"
  url: string
  label: string
  uploadedAt: Date
}

export interface IRubricScores {
  completion: number // 0-100 raw score
  timeliness: number
  quality: number
  initiative: number
  teamwork: number
}

export interface ITaskSubmission extends Document {
  taskId: mongoose.Types.ObjectId
  eventId: mongoose.Types.ObjectId
  volunteerId: mongoose.Types.ObjectId
  applicationStatus: "applied" | "assigned" | "rejected" | "withdrawn"
  applicationNote?: string
  deliverables: IDeliverable[]
  submissionNote?: string
  submittedAt?: Date
  rubricScores?: IRubricScores
  finalScore?: number
  reviewStatus: "not_submitted" | "pending_review" | "approved" | "revision_required" | "rejected"
  reviewFeedback?: string
  reviewedBy?: mongoose.Types.ObjectId
  reviewedAt?: Date
  hoursAwarded: number
  pointsAwarded: number
  isLate: boolean
  extensionApproved: boolean
  createdAt: Date
  updatedAt: Date
}

const TaskSubmissionSchema = new Schema<ITaskSubmission>(
  {
    taskId: {
      type: Schema.Types.ObjectId,
      ref: "EventTask",
      required: true,
    },
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
    },
    volunteerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    applicationStatus: {
      type: String,
      enum: ["applied", "assigned", "rejected", "withdrawn"],
      default: "applied",
    },
    applicationNote: {
      type: String,
      trim: true,
    },
    deliverables: [
      {
        type: {
          type: String,
          enum: ["image", "document", "link"],
          required: true,
        },
        url: { type: String, required: true, trim: true },
        label: { type: String, trim: true, default: "Deliverable" },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    submissionNote: {
      type: String,
      trim: true,
    },
    submittedAt: {
      type: Date,
    },
    rubricScores: {
      completion: { type: Number, min: 0, max: 100 },
      timeliness: { type: Number, min: 0, max: 100 },
      quality: { type: Number, min: 0, max: 100 },
      initiative: { type: Number, min: 0, max: 100 },
      teamwork: { type: Number, min: 0, max: 100 },
    },
    finalScore: {
      type: Number,
      min: 0,
      max: 100,
    },
    reviewStatus: {
      type: String,
      enum: ["not_submitted", "pending_review", "approved", "revision_required", "rejected"],
      default: "not_submitted",
    },
    reviewFeedback: {
      type: String,
      trim: true,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    reviewedAt: {
      type: Date,
    },
    hoursAwarded: {
      type: Number,
      default: 0,
      min: 0,
    },
    pointsAwarded: {
      type: Number,
      default: 0,
      min: 0,
    },
    isLate: {
      type: Boolean,
      default: false,
    },
    extensionApproved: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
)

TaskSubmissionSchema.index({ taskId: 1, volunteerId: 1 }, { unique: true })
TaskSubmissionSchema.index({ volunteerId: 1, applicationStatus: 1, reviewStatus: 1 })
TaskSubmissionSchema.index({ reviewStatus: 1, submittedAt: -1 })

export default mongoose.models.TaskSubmission ||
  mongoose.model<ITaskSubmission>("TaskSubmission", TaskSubmissionSchema)
