import mongoose, { type Document, Schema } from "mongoose"
import type { TaskPhase } from "./TaskCategory"

export interface IEventTask extends Document {
  eventId: mongoose.Types.ObjectId
  categoryId?: mongoose.Types.ObjectId
  title: string
  description: string
  phase: TaskPhase
  requiredSkills: string[]
  maxVolunteers: number
  assignedCount: number
  isTeamTask: boolean
  serviceHours: number
  excellencePoints: number
  priority: "low" | "medium" | "high" | "critical"
  difficulty: "easy" | "moderate" | "hard"
  startDate?: Date
  deadline: Date
  allocationMode: "open" | "direct"
  assignedTo: mongoose.Types.ObjectId[]
  status: "open" | "in_progress" | "completed" | "cancelled"
  isHighValue?: boolean
  createdBy: mongoose.Types.ObjectId
  createdAt: Date
  updatedAt: Date
}

const EventTaskSchema = new Schema<IEventTask>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "TaskCategory",
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    phase: {
      type: String,
      enum: ["pre_event", "during_event", "post_event"],
      required: true,
    },
    requiredSkills: [{ type: String, trim: true }],
    maxVolunteers: {
      type: Number,
      default: 1,
      min: 1,
    },
    assignedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isTeamTask: {
      type: Boolean,
      default: false,
    },
    serviceHours: {
      type: Number,
      default: 2,
      min: 0,
    },
    excellencePoints: {
      type: Number,
      default: 20,
      min: 0,
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "medium",
    },
    difficulty: {
      type: String,
      enum: ["easy", "moderate", "hard"],
      default: "moderate",
    },
    startDate: {
      type: Date,
    },
    deadline: {
      type: Date,
      required: true,
    },
    allocationMode: {
      type: String,
      enum: ["open", "direct"],
      default: "open",
    },
    assignedTo: [{ type: Schema.Types.ObjectId, ref: "User" }],
    status: {
      type: String,
      enum: ["open", "in_progress", "completed", "cancelled"],
      default: "open",
    },
    isHighValue: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
)

EventTaskSchema.index({ eventId: 1, phase: 1 })
EventTaskSchema.index({ status: 1, allocationMode: 1, deadline: 1 })

export default mongoose.models.EventTask || mongoose.model<IEventTask>("EventTask", EventTaskSchema)
