import { NextRequest, NextResponse } from "next/server"
import mongoose from "mongoose"
import dbConnect from "@/lib/mongodb"
import User from "@/models/User"
import NSSApplication from "@/models/NSSApplication"
import VolunteerProject from "@/models/VolunteerProject"
import "@/models/NSSProject"

export const dynamic = "force-dynamic"

function maskEmail(email?: string): string {
  if (!email || !email.includes("@")) return ""
  const [local, domain] = email.split("@")
  if (local.length <= 2) return `${local[0] || "*"}***@${domain}`
  return `${local.slice(0, 2)}${"•".repeat(Math.min(local.length - 2, 5))}@${domain}`
}

function maskMobile(mobile?: string): string {
  if (!mobile) return ""
  const digits = mobile.replace(/\D/g, "")
  if (digits.length < 6) return "••••••"
  return `${digits.slice(0, 2)}${"•".repeat(digits.length - 5)}${digits.slice(-3)}`
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params
    const rawIdentifier = decodeURIComponent(id || "").trim()

    if (!rawIdentifier) {
      return NextResponse.json(
        { verified: false, message: "Missing volunteer identifier." },
        { status: 400 }
      )
    }

    await dbConnect()

    const isObjectId = mongoose.Types.ObjectId.isValid(rawIdentifier)
    const appSelect =
      "userId nameEnglish nameHindi photo bloodGroup emailId mobileNo institutionName schoolName enrollment currentNssYear institutionalIdCard formNo unitNo programOfficerName status reviewedAt createdAt updatedAt"

    let user: any = null
    let application: any = null
    let volunteerProject: any = null

    if (isObjectId) {
      ;[user, application, volunteerProject] = await Promise.all([
        User.findById(rawIdentifier)
          .select("name email role status designation department photo phone createdAt")
          .lean() as Promise<any>,
        NSSApplication.findOne({ userId: rawIdentifier })
          .select(appSelect)
          .lean() as Promise<any>,
        VolunteerProject.findOne({ volunteerId: rawIdentifier, status: "active" })
          .populate("projectId", "title")
          .lean() as Promise<any>,
      ])
    } else {
      // Lookup by ID Card Serial Number (e.g. 26<formNo>) or formNo directly
      const candidates = [rawIdentifier]
      if (/^\d{2}.+/.test(rawIdentifier)) {
        candidates.push(rawIdentifier.slice(2))
      }

      application = (await NSSApplication.findOne({
        formNo: { $in: candidates },
      })
        .select(appSelect)
        .lean()) as any

      if (application?.userId) {
        const uid = String(application.userId)
        ;[user, volunteerProject] = await Promise.all([
          User.findById(uid)
            .select("name email role status designation department photo phone createdAt")
            .lean() as Promise<any>,
          VolunteerProject.findOne({ volunteerId: uid, status: "active" })
            .populate("projectId", "title")
            .lean() as Promise<any>,
        ])
      }
    }

    if (!user && !application) {
      return NextResponse.json(
        { verified: false, message: "No matching NSS volunteer record found." },
        { status: 404 }
      )
    }

    const isRemoved =
      user?.status === "removed" ||
      user?.status === "rejected" ||
      application?.status === "removed" ||
      application?.status === "rejected"

    const isActive =
      !isRemoved &&
      (user?.status === "accepted" || application?.status === "approved")

    const rawIssueDate =
      application?.reviewedAt || application?.updatedAt || application?.createdAt || user?.createdAt
    const dateOfIssue = rawIssueDate
      ? new Date(rawIssueDate).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : ""

    const issueYearShort = rawIssueDate
      ? new Date(rawIssueDate).getFullYear().toString().slice(-2)
      : new Date().getFullYear().toString().slice(-2)

    const serialNumber = application?.formNo
      ? `${issueYearShort}${application.formNo}`
      : ""

    const rawUnit = application?.unitNo
      ? String(application.unitNo).replace(/^unit\s*/i, "").trim()
      : ""

    const projectTitle = (volunteerProject?.projectId as any)?.title || ""

    return NextResponse.json(
      {
        verified: isActive,
        status: isRemoved
          ? "revoked"
          : isActive
            ? "active"
            : application?.status || user?.status || "pending",
        volunteer: {
          id: String(user?._id || application?.userId || rawIdentifier),
          serialNumber,
          formNo: application?.formNo || "",
          name: application?.nameEnglish || user?.name || "NSS Volunteer",
          nameHindi: application?.nameHindi || "",
          role:
            user?.designation ||
            (user?.role === "volunteer" ? "NSS Volunteer" : user?.role || "NSS Volunteer"),
          photo: application?.photo || user?.photo || "",
          unitNo: rawUnit ? `Unit ${rawUnit}` : "",
          institution: application?.institutionName || "Gautam Buddha University",
          schoolName: application?.schoolName || "",
          rollNo: application?.institutionalIdCard || "",
          enrollment: application?.currentNssYear || application?.enrollment || "",
          bloodGroup: application?.bloodGroup || "",
          project: projectTitle,
          programOfficerName: application?.programOfficerName || "",
          emailMasked: maskEmail(application?.emailId || user?.email),
          mobileMasked: maskMobile(application?.mobileNo || user?.phone),
          dateOfIssue,
        },
        verifiedAt: new Date().toISOString(),
      },
      { status: 200 }
    )
  } catch (error) {
    console.error("Volunteer verification error:", error)
    return NextResponse.json(
      { verified: false, message: "Verification service error. Please try again." },
      { status: 500 }
    )
  }
}
