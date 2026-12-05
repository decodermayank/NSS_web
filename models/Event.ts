import mongoose, { type Document, Schema } from "mongoose"

export interface IEvent extends Document {
  title: string
  slug?: string
  description: string
  projectId: mongoose.Types.ObjectId
  eventDate: Date
  location?: string
  locationCoordinates?: {
    latitude: number
    longitude: number
  }
  attendanceRadius?: number // Geofencing radius in meters (default 50)
  startTime?: Date
  endTime?: Date
  coordinator?: string
  maxParticipants?: number
  currentParticipants: number
  status: "upcoming" | "ongoing" | "completed" | "cancelled"
  attendanceExtensionMinutes?: number // Super admin can extend attendance submission time
  nssHours?: number // NSS hours awarded for this event
  // Campus-wide & Lifecycle fields (additive)
  targetAudience?: "open_to_all" | "volunteers_only" | "all_students"
  isPublicRegistrationOpen?: boolean
  xpReward?: number
  category?: string
  posterUrl?: string
  checklistStatus?: {
    preEvent: boolean
    duringEvent: boolean
    postEvent: boolean
  }
  createdAt: Date
  updatedAt: Date
}

const EventSchema = new Schema<IEvent>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    projectId: {
      type: Schema.Types.ObjectId,
      ref: "NSSProject",
      required: true,
    },
    eventDate: {
      type: Date,
      required: true,
    },
    location: {
      type: String,
      trim: true,
    },
    locationCoordinates: {
      latitude: { type: Number },
      longitude: { type: Number },
    },
    attendanceRadius: {
      type: Number,
      default: 50, // Default 50 meters
      min: 10,
    },
    startTime: {
      type: Date,
    },
    endTime: {
      type: Date,
    },
    coordinator: {
      type: String,
      trim: true,
    },
    maxParticipants: {
      type: Number,
    },
    currentParticipants: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ["upcoming", "ongoing", "completed", "cancelled"],
      default: "upcoming",
    },
    attendanceExtensionMinutes: {
      type: Number,
      default: 0, // Default 30 minutes, can be extended by super admin
    },
    nssHours: {
      type: Number,
      min: 0,
    },
    // Campus-wide & Lifecycle fields (additive)
    targetAudience: {
      type: String,
      enum: ["open_to_all", "volunteers_only", "all_students"],
      default: "volunteers_only",
    },
    isPublicRegistrationOpen: {
      type: Boolean,
      default: false,
    },
    xpReward: {
      type: Number,
      default: 20,
      min: 0,
    },
    category: {
      type: String,
      trim: true,
      default: "general",
    },
    posterUrl: {
      type: String,
      trim: true,
    },
    checklistStatus: {
      preEvent: { type: Boolean, default: false },
      duringEvent: { type: Boolean, default: false },
      postEvent: { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
  },
)

export default mongoose.models.Event || mongoose.model<IEvent>("Event", EventSchema)
