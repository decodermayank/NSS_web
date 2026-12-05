import mongoose, { type Document, Schema } from "mongoose"

export type AwardCategory =
  | "volunteer_of_month"
  | "best_pre_event"
  | "best_execution"
  | "best_post_event"
  | "digital_ambassador"
  | "unit_of_month"
  | "rising_star"

export interface IMonthlyAward extends Document {
  monthKey: string // "YYYY-MM"
  category: AwardCategory
  winnerId?: mongoose.Types.ObjectId
  winnerName: string
  unitNo?: string
  school?: string
  scoreBreakdown: {
    taskQuality: number
    timeliness: number
    events: number
    leadership: number
    social: number
    initiative: number
    totalScore: number
  }
  citation?: string
  status: "nominated" | "published"
  approvedBy?: mongoose.Types.ObjectId
  publishedAt?: Date
  createdAt: Date
  updatedAt: Date
}

const MonthlyAwardSchema = new Schema<IMonthlyAward>(
  {
    monthKey: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
        "volunteer_of_month",
        "best_pre_event",
        "best_execution",
        "best_post_event",
        "digital_ambassador",
        "unit_of_month",
        "rising_star",
      ],
      required: true,
    },
    winnerId: { type: Schema.Types.ObjectId, ref: "User" },
    winnerName: { type: String, required: true, trim: true },
    unitNo: { type: String, trim: true },
    school: { type: String, trim: true },
    scoreBreakdown: {
      taskQuality: { type: Number, default: 0 },
      timeliness: { type: Number, default: 0 },
      events: { type: Number, default: 0 },
      leadership: { type: Number, default: 0 },
      social: { type: Number, default: 0 },
      initiative: { type: Number, default: 0 },
      totalScore: { type: Number, default: 0 },
    },
    citation: { type: String, trim: true },
    status: {
      type: String,
      enum: ["nominated", "published"],
      default: "nominated",
    },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    publishedAt: { type: Date },
  },
  { timestamps: true },
)

MonthlyAwardSchema.index({ monthKey: 1, category: 1 }, { unique: true })
MonthlyAwardSchema.index({ status: 1, monthKey: -1 })

export default mongoose.models.MonthlyAward ||
  mongoose.model<IMonthlyAward>("MonthlyAward", MonthlyAwardSchema)
