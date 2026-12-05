import mongoose, { type Document, Schema } from "mongoose"

export interface IPortalConfig extends Document {
  key: string
  rubricWeights: {
    completion: number
    timeliness: number
    quality: number
    initiative: number
    teamwork: number
  }
  antiMonopoly: {
    maxActiveTasksPerVolunteer: number
    highValueCooldownDays: number
  }
  leaderboard: {
    publicVisible: boolean
  }
  monthlyAwardWeights: {
    taskQuality: number
    timeliness: number
    events: number
    leadership: number
    social: number
    initiative: number
  }
  emailSendingMode?: "failover" | "rotate" | "primary"
  updatedBy?: mongoose.Types.ObjectId
  createdAt: Date
  updatedAt: Date
}

const PortalConfigSchema = new Schema<IPortalConfig>(
  {
    key: {
      type: String,
      default: "default",
      unique: true,
    },
    rubricWeights: {
      completion: { type: Number, default: 30, min: 0, max: 100 },
      timeliness: { type: Number, default: 20, min: 0, max: 100 },
      quality: { type: Number, default: 25, min: 0, max: 100 },
      initiative: { type: Number, default: 15, min: 0, max: 100 },
      teamwork: { type: Number, default: 10, min: 0, max: 100 },
    },
    antiMonopoly: {
      maxActiveTasksPerVolunteer: { type: Number, default: 3, min: 1, max: 20 },
      highValueCooldownDays: { type: Number, default: 7, min: 0, max: 90 },
    },
    leaderboard: {
      publicVisible: { type: Boolean, default: true },
    },
    monthlyAwardWeights: {
      taskQuality: { type: Number, default: 30 },
      timeliness: { type: Number, default: 20 },
      events: { type: Number, default: 15 },
      leadership: { type: Number, default: 15 },
      social: { type: Number, default: 10 },
      initiative: { type: Number, default: 10 },
    },
    emailSendingMode: {
      type: String,
      enum: ["failover", "rotate", "primary"],
      default: "failover",
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true },
)

export default mongoose.models.PortalConfig || mongoose.model<IPortalConfig>("PortalConfig", PortalConfigSchema)
