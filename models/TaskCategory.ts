import mongoose, { type Document, Schema } from "mongoose"

export type TaskPhase = "pre_event" | "during_event" | "post_event"

export interface ITaskCategory extends Document {
  name: string
  phase: TaskPhase
  description: string
  defaultHours: number
  defaultPoints: number
  isActive: boolean
  sortOrder: number
  createdAt: Date
  updatedAt: Date
}

const TaskCategorySchema = new Schema<ITaskCategory>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    phase: {
      type: String,
      enum: ["pre_event", "during_event", "post_event"],
      required: true,
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    defaultHours: {
      type: Number,
      default: 2,
      min: 0,
    },
    defaultPoints: {
      type: Number,
      default: 20,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true },
)

TaskCategorySchema.index({ phase: 1, sortOrder: 1 })
TaskCategorySchema.index({ name: 1, phase: 1 }, { unique: true })

export default mongoose.models.TaskCategory || mongoose.model<ITaskCategory>("TaskCategory", TaskCategorySchema)
