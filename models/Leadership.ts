import mongoose, { type Document, Schema } from "mongoose"

export interface ILeadership extends Document {
  name: string
  designation: string
  category: "dean" | "coordinator" | "officer" | "mentor" | "other" | "staff"
  unitNo: "All Units" | "NSS Office" | "Unit 1" | "Unit 2" | "Unit 3" | "Unit 4" | "Unit 5" | "Unit 6"
  department?: string
  school?: string
  email?: string
  phone?: string
  photo?: string
  signature?: string
  bio?: string
  order: number
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

const LeadershipSchema = new Schema<ILeadership>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    designation: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ["dean", "coordinator", "officer", "mentor", "other", "staff"],
      default: "officer",
    },
    unitNo: {
      type: String,
      enum: ["All Units", "NSS Office", "Unit 1", "Unit 2", "Unit 3", "Unit 4", "Unit 5", "Unit 6"],
      default: "All Units",
    },
    department: {
      type: String,
      trim: true,
      default: "",
    },
    school: {
      type: String,
      trim: true,
      default: "",
    },
    email: {
      type: String,
      trim: true,
      default: "",
    },
    phone: {
      type: String,
      trim: true,
      default: "",
    },
    photo: {
      type: String,
      default: "",
    },
    signature: {
      type: String,
      default: "",
    },
    bio: {
      type: String,
      trim: true,
      default: "",
    },
    order: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
)

if (
  mongoose.models.Leadership &&
  !(mongoose.models.Leadership.schema.path("category") as any)?.enumValues?.includes("dean")
) {
  delete mongoose.models.Leadership
}

export default mongoose.models.Leadership || mongoose.model<ILeadership>("Leadership", LeadershipSchema)

