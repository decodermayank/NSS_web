import mongoose, { type Document, Schema } from "mongoose"

export interface IUser extends Document {
  name: string
  email: string
  password: string
  role: "admin" | "sub-admin" | "user" | "volunteer" | "student"
  hierarchy?: "president" | "vice-president" | "convener" | "co-convener" | "member" | "program-officer" | "mentor" | ""
  permissions?: string[]
  mustChangePassword?: boolean
  assignedUnits?: string[] // Array of unit numbers like ["1", "2", "3"]
  status: "pending" | "accepted" | "rejected" | "removed"
  // Profile fields
  phone?: string
  photo?: string
  designation?: string
  department?: string
  address?: string
  // Campus & Gamification fields (additive)
  rollNo?: string
  school?: string
  semester?: string
  xp?: number
  level?: number
  badges?: string[]
  lastActiveMonth?: string
  createdAt: Date
  updatedAt: Date
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    role: {
      type: String,
      enum: ["admin", "sub-admin", "user", "volunteer", "student"],
      default: "user",
    },
    hierarchy: {
      type: String,
      enum: ["president", "vice-president", "convener", "co-convener", "member", "program-officer", "mentor", ""],
      default: "",
    },
    mustChangePassword: {
      type: Boolean,
      default: false,
    },
    permissions: [
      {
        type: String,
      },
    ],
    assignedUnits: [
      {
        type: String,
      },
    ],
    status: {
      type: String,
      enum: ["pending", "accepted", "rejected", "removed"],
      default: "pending",
    },
    // Profile fields
    phone: {
      type: String,
      trim: true,
    },
    photo: {
      type: String,
    },
    designation: {
      type: String,
      trim: true,
    },
    department: {
      type: String,
      trim: true,
    },
    address: {
      type: String,
      trim: true,
    },
    // Campus & Gamification fields (additive)
    rollNo: {
      type: String,
      trim: true,
    },
    school: {
      type: String,
      trim: true,
    },
    semester: {
      type: String,
      trim: true,
    },
    xp: {
      type: Number,
      default: 0,
      min: 0,
    },
    level: {
      type: Number,
      default: 1,
      min: 1,
    },
    badges: [
      {
        type: String,
      },
    ],
    lastActiveMonth: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  },
)

if (mongoose.models.User) {
  const hierarchyPath = mongoose.models.User.schema.path("hierarchy") as any
  const rolePath = mongoose.models.User.schema.path("role") as any
  const enumValues: string[] | undefined = hierarchyPath?.enumValues
  const roleValues: string[] | undefined = rolePath?.enumValues
  if (
    !Array.isArray(enumValues) ||
    !enumValues.includes("program-officer") ||
    !Array.isArray(roleValues) ||
    !roleValues.includes("student")
  ) {
    delete mongoose.models.User
  }
}

export default mongoose.models.User || mongoose.model<IUser>("User", UserSchema)
