import mongoose, { type Document, Schema } from "mongoose"

export interface IEventRegistration extends Document {
  volunteerId: mongoose.Types.ObjectId
  eventId: mongoose.Types.ObjectId
  registrationStatus: "registered" | "declined" | "pending"
  declineReason?: string
  isDefaulter: boolean
  defaulterReason?: string // "not_registered" | "not_attended" | "no_start_attendance" | "no_end_attendance"
  // Dual-Persona & QR Pass fields (additive)
  participantType?: "volunteer" | "student"
  volunteerDutyRole?: "participant" | "organizing_crew"
  studentDetails?: {
    name?: string
    rollNo?: string
    school?: string
    semester?: string
    phone?: string
    email?: string
  }
  ticketCode?: string
  attended?: boolean
  attendedAt?: Date
  checkedInBy?: mongoose.Types.ObjectId
  createdAt: Date
  updatedAt: Date
}

const EventRegistrationSchema = new Schema<IEventRegistration>(
  {
    volunteerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
    },
    registrationStatus: {
      type: String,
      enum: ["registered", "declined", "pending"],
      default: "pending",
    },
    declineReason: {
      type: String,
      trim: true,
    },
    isDefaulter: {
      type: Boolean,
      default: false,
    },
    defaulterReason: {
      type: String,
      enum: ["not_registered", "not_attended", "no_start_attendance", "no_end_attendance"],
    },
    // Dual-Persona & QR Pass fields (additive)
    participantType: {
      type: String,
      enum: ["volunteer", "student"],
      default: "volunteer",
    },
    volunteerDutyRole: {
      type: String,
      enum: ["participant", "organizing_crew"],
      default: "participant",
    },
    studentDetails: {
      name: { type: String, trim: true },
      rollNo: { type: String, trim: true },
      school: { type: String, trim: true },
      semester: { type: String, trim: true },
      phone: { type: String, trim: true },
      email: { type: String, trim: true },
    },
    ticketCode: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    attended: {
      type: Boolean,
      default: false,
    },
    attendedAt: {
      type: Date,
    },
    checkedInBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  },
)

// Index for efficient queries
EventRegistrationSchema.index({ volunteerId: 1, eventId: 1 }, { unique: true })
EventRegistrationSchema.index({ eventId: 1 })
EventRegistrationSchema.index({ volunteerId: 1, isDefaulter: 1 })

export default mongoose.models.EventRegistration ||
  mongoose.model<IEventRegistration>("EventRegistration", EventRegistrationSchema)

