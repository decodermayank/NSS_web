import mongoose, { type Document, Schema } from "mongoose"

export interface IEmailSender extends Document {
  label: string
  provider: "gmail" | "workspace" | "custom"
  host: string
  port: number
  secure: boolean
  email: string
  encryptedPass: string
  dailyLimit: number
  sentToday: number
  quotaExhaustedToday?: boolean
  lastResetDate: string
  isActive: boolean
  isPrimary: boolean
  lastVerifiedAt?: Date
  lastError?: string
  addedBy?: mongoose.Types.ObjectId
  updatedBy?: mongoose.Types.ObjectId
  createdAt: Date
  updatedAt: Date
}

const EmailSenderSchema = new Schema<IEmailSender>(
  {
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    provider: {
      type: String,
      enum: ["gmail", "workspace", "custom"],
      default: "gmail",
    },
    host: {
      type: String,
      required: true,
      trim: true,
      default: "smtp.gmail.com",
    },
    port: {
      type: Number,
      required: true,
      default: 587,
      min: 1,
      max: 65535,
    },
    secure: {
      type: Boolean,
      default: false,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    encryptedPass: {
      type: String,
      required: true,
    },
    dailyLimit: {
      type: Number,
      default: 500,
      min: 1,
      max: 100000,
    },
    sentToday: {
      type: Number,
      default: 0,
      min: 0,
    },
    quotaExhaustedToday: {
      type: Boolean,
      default: false,
    },
    lastResetDate: {
      type: String,
      default: () => new Date().toISOString().slice(0, 10),
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isPrimary: {
      type: Boolean,
      default: false,
    },
    lastVerifiedAt: {
      type: Date,
    },
    lastError: {
      type: String,
      trim: true,
    },
    addedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true },
)

EmailSenderSchema.index({ isActive: 1, isPrimary: -1 })

export default mongoose.models.EmailSender || mongoose.model<IEmailSender>("EmailSender", EmailSenderSchema)
