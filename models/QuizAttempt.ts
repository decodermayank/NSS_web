import mongoose, { type Document, Schema } from "mongoose"

export interface IQuizAttempt extends Document {
  quizId: mongoose.Types.ObjectId
  userId?: mongoose.Types.ObjectId
  participantType: "nss_volunteer" | "external"
  nssUnit?: string
  name: string
  rollNo: string
  mobile: string
  email: string
  college: string
  preferredLanguage: "en" | "hi"
  startTime: Date
  submitTime?: Date
  timeTaken?: number // seconds
  score: number
  totalPoints: number
  percentage: number
  focusLosses: number
  status: "started" | "submitted"
  answers: Map<string, "a" | "b" | "c" | "d">
  createdAt: Date
  updatedAt: Date
}

const QuizAttemptSchema = new Schema<IQuizAttempt>(
  {
    quizId: { type: Schema.Types.ObjectId, ref: "Quiz", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    participantType: {
      type: String,
      enum: ["nss_volunteer", "external"],
      default: "external",
    },
    nssUnit: { type: String, default: "", trim: true },
    name: { type: String, required: true, trim: true },
    rollNo: { type: String, default: "-", trim: true },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    college: { type: String, default: "-", trim: true },
    preferredLanguage: { type: String, enum: ["en", "hi"], default: "en" },
    startTime: { type: Date, required: true, default: Date.now },
    submitTime: { type: Date },
    timeTaken: { type: Number, min: 0 },
    score: { type: Number, default: 0, min: 0 },
    totalPoints: { type: Number, default: 0, min: 0 },
    percentage: { type: Number, default: 0, min: 0, max: 100 },
    focusLosses: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ["started", "submitted"], default: "started" },
    answers: {
      type: Map,
      of: { type: String, enum: ["a", "b", "c", "d"] },
      default: () => new Map(),
    },
  },
  { timestamps: true }
)

// Enforce single attempt per email and mobile per quiz
QuizAttemptSchema.index({ quizId: 1, email: 1 }, { unique: true })
QuizAttemptSchema.index({ quizId: 1, mobile: 1 }, { unique: true })
// Fast leaderboard sort
QuizAttemptSchema.index({ quizId: 1, status: 1, score: -1, timeTaken: 1, submitTime: 1 })

export default mongoose.models.QuizAttempt ||
  mongoose.model<IQuizAttempt>("QuizAttempt", QuizAttemptSchema)
