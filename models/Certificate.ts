import mongoose, { type Document, Schema } from "mongoose"
import { DEFAULT_CERTIFICATE_LAYOUT, type ICertificateLayoutConfig } from "./Quiz"

export interface ICertificate extends Document {
  certificateNumber: string
  sourceType: "quiz" | "event" | "volunteer_tenure"
  quizId?: mongoose.Types.ObjectId
  attemptId?: mongoose.Types.ObjectId
  eventId?: mongoose.Types.ObjectId
  userId?: mongoose.Types.ObjectId
  studentName: string
  collegeName?: string
  email?: string
  title: string
  score?: number
  totalPoints?: number
  percentage?: number
  showScore: boolean
  tenureMonths?: number
  templateUrl?: string
  layoutSnapshot?: ICertificateLayoutConfig
  issuedAt: Date
  downloadCount: number
  createdAt: Date
  updatedAt: Date
}

const CertificateSchema = new Schema<ICertificate>(
  {
    certificateNumber: { type: String, required: true, unique: true, trim: true },
    sourceType: {
      type: String,
      enum: ["quiz", "event", "volunteer_tenure"],
      default: "quiz",
    },
    quizId: { type: Schema.Types.ObjectId, ref: "Quiz", index: true },
    attemptId: { type: Schema.Types.ObjectId, ref: "QuizAttempt", index: true },
    eventId: { type: Schema.Types.ObjectId, ref: "Event", index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    studentName: { type: String, required: true, trim: true, maxlength: 200 },
    collegeName: { type: String, default: "", trim: true, maxlength: 255 },
    email: { type: String, default: "", lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    score: { type: Number },
    totalPoints: { type: Number },
    percentage: { type: Number },
    showScore: { type: Boolean, default: false },
    tenureMonths: { type: Number },
    templateUrl: { type: String, default: "" },
    layoutSnapshot: { type: Schema.Types.Mixed, default: () => DEFAULT_CERTIFICATE_LAYOUT },
    issuedAt: { type: Date, default: Date.now },
    downloadCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
)

CertificateSchema.index({ studentName: "text", certificateNumber: 1, email: 1 })

export default mongoose.models.Certificate ||
  mongoose.model<ICertificate>("Certificate", CertificateSchema)
