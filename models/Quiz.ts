import mongoose, { type Document, Schema } from "mongoose"
import {
  DEFAULT_CERTIFICATE_LAYOUT,
  type ICertificateLayoutConfig,
  type ITextElementConfig,
} from "@/lib/certificateLayout"

export { DEFAULT_CERTIFICATE_LAYOUT, type ICertificateLayoutConfig, type ITextElementConfig }

export interface IQuizQuestion {
  _id?: mongoose.Types.ObjectId
  questionText: string
  questionTextHi?: string
  optionA: string
  optionB: string
  optionC: string
  optionD: string
  optionAHi?: string
  optionBHi?: string
  optionCHi?: string
  optionDHi?: string
  correctOption: "a" | "b" | "c" | "d"
  points: number
}

export interface IQuiz extends Document {
  title: string
  slug: string
  description: string
  durationMins: number
  startTime: Date
  endTime: Date
  status: "draft" | "active" | "completed"
  regFields: string[]
  confirmationMsg?: string
  lbSettings: string[]
  shuffleQuestions: boolean
  shuffleOptions: boolean
  preventDuplicateEmail: boolean
  preventDuplicateMobile: boolean
  bannerUrl?: string
  questions: IQuizQuestion[]
  // Certificate policy
  certMode: "instant" | "after_end" | "manual" | "disabled"
  certCriteriaType: "percentage" | "score" | "participation"
  certMinPercentage: number
  certMinScore: number
  certTitle: string
  certPrefix: string
  certShowScore: boolean
  certTemplateUrl: string
  certLayout: ICertificateLayoutConfig
  createdBy?: mongoose.Types.ObjectId
  createdAt: Date
  updatedAt: Date
}

const QuizQuestionSchema = new Schema<IQuizQuestion>(
  {
    questionText: { type: String, required: true, trim: true },
    questionTextHi: { type: String, default: "", trim: true },
    optionA: { type: String, required: true, trim: true },
    optionB: { type: String, required: true, trim: true },
    optionC: { type: String, required: true, trim: true },
    optionD: { type: String, required: true, trim: true },
    optionAHi: { type: String, default: "", trim: true },
    optionBHi: { type: String, default: "", trim: true },
    optionCHi: { type: String, default: "", trim: true },
    optionDHi: { type: String, default: "", trim: true },
    correctOption: { type: String, enum: ["a", "b", "c", "d"], required: true },
    points: { type: Number, default: 1, min: 1 },
  },
  { _id: true }
)

const QuizSchema = new Schema<IQuiz>(
  {
    title: { type: String, required: true, trim: true, maxlength: 255 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: "", trim: true },
    durationMins: { type: Number, default: 10, min: 1, max: 300 },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    status: { type: String, enum: ["draft", "active", "completed"], default: "draft" },
    regFields: {
      type: [String],
      default: ["name", "rollNo", "mobile", "email", "college", "preferredLanguage"],
    },
    confirmationMsg: { type: String, default: "" },
    lbSettings: {
      type: [String],
      default: ["rank", "name", "college", "time", "score", "questions", "participants"],
    },
    shuffleQuestions: { type: Boolean, default: true },
    shuffleOptions: { type: Boolean, default: true },
    preventDuplicateEmail: { type: Boolean, default: true },
    preventDuplicateMobile: { type: Boolean, default: true },
    bannerUrl: { type: String, default: "" },
    questions: { type: [QuizQuestionSchema], default: [] },
    certMode: {
      type: String,
      enum: ["instant", "after_end", "manual", "disabled"],
      default: "instant",
    },
    certCriteriaType: {
      type: String,
      enum: ["percentage", "score", "participation"],
      default: "percentage",
    },
    certMinPercentage: { type: Number, default: 50, min: 0, max: 100 },
    certMinScore: { type: Number, default: 0, min: 0 },
    certTitle: { type: String, default: "Certificate of Participation", trim: true },
    certPrefix: { type: String, default: "", trim: true },
    certShowScore: { type: Boolean, default: false },
    certTemplateUrl: { type: String, default: "" },
    certLayout: { type: Schema.Types.Mixed, default: () => DEFAULT_CERTIFICATE_LAYOUT },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
)

QuizSchema.index({ status: 1, startTime: -1 })

export default mongoose.models.Quiz || mongoose.model<IQuiz>("Quiz", QuizSchema)
