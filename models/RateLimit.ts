import mongoose, { type Document, Schema } from "mongoose"

export interface IRateLimit extends Document {
  ipAddress: string
  actionKey: string
  requestCount: number
  resetAt: Date
}

const RateLimitSchema = new Schema<IRateLimit>(
  {
    ipAddress: { type: String, required: true, trim: true },
    actionKey: { type: String, required: true, trim: true },
    requestCount: { type: Number, default: 1, min: 1 },
    resetAt: { type: Date, required: true },
  },
  { timestamps: false }
)

RateLimitSchema.index({ ipAddress: 1, actionKey: 1 }, { unique: true })
RateLimitSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0 })

export default mongoose.models.RateLimit ||
  mongoose.model<IRateLimit>("RateLimit", RateLimitSchema)
