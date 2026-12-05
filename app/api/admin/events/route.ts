import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import dbConnect from "@/lib/mongodb"
import Event from "@/models/Event"
import NSSProject from "@/models/NSSProject"
import VolunteerProject from "@/models/VolunteerProject"
import User from "@/models/User"
import NSSApplication from "@/models/NSSApplication"
import EventRegistration from "@/models/EventRegistration"
import VolunteerEvent from "@/models/VolunteerEvent"
import EventReport from "@/models/EventReport"
import { sendEventNotificationEmail } from "@/lib/email"
import { hasPermission, PermissionKey } from "@/lib/permissions"

export const dynamic = 'force-dynamic'

function slugifyTitle(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
}

async function ensureUniqueEventSlug(rawSlug: string, excludeId?: string): Promise<string> {
  const base = slugifyTitle(rawSlug) || `event-${Date.now().toString(36)}`
  let candidate = base
  let counter = 1
  while (true) {
    const query: any = { slug: candidate }
    if (excludeId) query._id = { $ne: excludeId }
    const existing = await Event.findOne(query).select("_id").lean()
    if (!existing) return candidate
    counter += 1
    candidate = `${base}-${counter}`
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = (await getServerSession(authOptions)) as any
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 })
    }

    if (session.user.role !== "admin" && session.user.role !== "sub-admin") {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 })
    }

    if (session.user.role === "sub-admin") {
      const userPermissions = session.user.permissions || []
      if (!hasPermission(userPermissions, "events.view" as PermissionKey) && 
          !hasPermission(userPermissions, "events.manage" as PermissionKey)) {
        return NextResponse.json({ success: false, message: "Permission denied" }, { status: 403 })
      }
    }

    await dbConnect()

    try {
       await NSSProject.init()
    } catch (e) {
      // Ignored if already initialized
    }

    const { searchParams } = new URL(request.url)
    const pageParam = Number.parseInt(searchParams.get("page") || "1")
    const limitParam = Number.parseInt(searchParams.get("limit") || "10")
    const statusParam = searchParams.get("status")?.trim() || ""
    const searchParam = searchParams.get("search")?.trim() || ""

    const page = Number.isNaN(pageParam) || pageParam < 1 ? 1 : pageParam
    const limit = Number.isNaN(limitParam) || limitParam < 1 ? 10 : limitParam
    const skip = (page - 1) * limit

    // Build filter query for list
    const filter: any = {}
    if (statusParam && statusParam !== "all") {
      filter.status = statusParam
    }
    if (searchParam) {
      filter.$or = [
        { title: { $regex: searchParam, $options: "i" } },
        { description: { $regex: searchParam, $options: "i" } },
        { location: { $regex: searchParam, $options: "i" } },
        { coordinator: { $regex: searchParam, $options: "i" } },
      ]
    }

    // Auto-update event status based on timing before pagination
    const allPendingOrOngoingEvents = await Event.find({
      status: { $in: ["upcoming", "ongoing"] },
    })

    const now = new Date()
    for (const evt of allPendingOrOngoingEvents) {
      const eventStartTime = evt.startTime ? new Date(evt.startTime) : new Date(evt.eventDate)
      let eventEndTime: Date
      if (evt.endTime) {
        eventEndTime = new Date(evt.endTime)
      } else if (evt.startTime) {
        eventEndTime = new Date(new Date(evt.startTime).getTime() + 3 * 60 * 60 * 1000)
      } else {
        eventEndTime = new Date(evt.eventDate)
        eventEndTime.setHours(23, 59, 59, 999)
      }

      let newStatus = evt.status
      if (now < eventStartTime) {
        newStatus = "upcoming"
      } else if (now >= eventStartTime && now < eventEndTime) {
        newStatus = "ongoing"
      } else if (now >= eventEndTime) {
        newStatus = "completed"
      }

      if (newStatus !== evt.status) {
        await Event.findByIdAndUpdate(evt._id, { status: newStatus })
      }
    }

    const [
      events,
      filteredCount,
      totalCount,
      upcomingCount,
      ongoingCount,
      completedCount,
      cancelledCount,
      totalRegistrations,
      totalVerifiedAttendance,
    ] = await Promise.all([
      Event.find(filter)
        .populate("projectId")
        .sort({ eventDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Event.countDocuments(filter),
      Event.countDocuments({}),
      Event.countDocuments({ status: "upcoming" }),
      Event.countDocuments({ status: "ongoing" }),
      Event.countDocuments({ status: "completed" }),
      Event.countDocuments({ status: "cancelled" }),
      EventRegistration.countDocuments({ registrationStatus: "registered" }),
      VolunteerEvent.countDocuments({ reviewStatus: "approved" }),
    ])

    const eventIds = events.map((event) => event._id)

    let registrationStats: any[] = []
    let attendanceStats: any[] = []

    if (eventIds.length > 0) {
      registrationStats = await EventRegistration.aggregate([
        { $match: { eventId: { $in: eventIds } } },
        {
          $group: {
            _id: "$eventId",
            total: { $sum: 1 },
            registered: {
              $sum: { $cond: [{ $eq: ["$registrationStatus", "registered"] }, 1, 0] },
            },
            pending: {
              $sum: { $cond: [{ $eq: ["$registrationStatus", "pending"] }, 1, 0] },
            },
            declined: {
              $sum: { $cond: [{ $eq: ["$registrationStatus", "declined"] }, 1, 0] },
            },
          },
        },
      ])

      attendanceStats = await VolunteerEvent.aggregate([
        { $match: { eventId: { $in: eventIds } } },
        {
          $group: {
            _id: "$eventId",
            total: { $sum: 1 },
            approved: {
              $sum: { $cond: [{ $eq: ["$reviewStatus", "approved"] }, 1, 0] },
            },
            pending: {
              $sum: { $cond: [{ $eq: ["$reviewStatus", "pending"] }, 1, 0] },
            },
            rejected: {
              $sum: { $cond: [{ $eq: ["$reviewStatus", "rejected"] }, 1, 0] },
            },
          },
        },
      ])
    }

    const registrationStatsMap = new Map(
      registrationStats.map((stat: any) => [stat._id.toString(), stat]),
    )
    const attendanceStatsMap = new Map(attendanceStats.map((stat: any) => [stat._id.toString(), stat]))

    const updatedEvents = events.map((event) => {
      const registrationStat = registrationStatsMap.get(event._id.toString()) || {
        total: 0,
        registered: 0,
        pending: 0,
        declined: 0,
      }
      const attendanceStat = attendanceStatsMap.get(event._id.toString()) || {
        total: 0,
        approved: 0,
        pending: 0,
        rejected: 0,
      }

      return {
        _id: event._id,
        title: event.title,
        description: event.description,
        projectId: event.projectId?._id,
        projectName: event.projectId?.title,
        eventDate: event.eventDate,
        location: event.location,
        startTime: event.startTime,
        endTime: event.endTime,
        coordinator: event.coordinator,
        maxParticipants: event.maxParticipants,
        currentParticipants: event.currentParticipants,
        status: event.status,
        attendanceExtensionMinutes: event.attendanceExtensionMinutes,
        nssHours: event.nssHours,
        locationCoordinates: event.locationCoordinates,
        attendanceRadius: event.attendanceRadius || 50,
        createdAt: event.createdAt,
        updatedAt: event.updatedAt,
        participantStats: {
          totalRegistrations: registrationStat.total || 0,
          registered: registrationStat.registered || 0,
          pending: registrationStat.pending || 0,
          declined: registrationStat.declined || 0,
          approvedAttendance: attendanceStat.approved || 0,
          pendingAttendance: attendanceStat.pending || 0,
          rejectedAttendance: attendanceStat.rejected || 0,
        },
      }
    })

    return NextResponse.json({
      success: true,
      events: updatedEvents,
      stats: {
        total: totalCount,
        upcoming: upcomingCount,
        ongoing: ongoingCount,
        completed: completedCount,
        cancelled: cancelledCount,
        totalRegistrations,
        totalVerifiedAttendance,
      },
      pagination: {
        page,
        limit,
        total: filteredCount,
        pages: Math.max(1, Math.ceil(filteredCount / limit)),
      },
    })
  } catch (error) {
    console.error("Events fetch error:", error)
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = (await getServerSession(authOptions)) as any
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 })
    }

    if (session.user.role !== "admin" && session.user.role !== "sub-admin") {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 })
    }

    // Check permission for sub-admin - require events.create
    if (session.user.role === "sub-admin") {
      const userPermissions = session.user.permissions || []
      if (!hasPermission(userPermissions, "events.create" as PermissionKey)) {
        return NextResponse.json({ success: false, message: "Permission denied. You need 'events.create' permission." }, { status: 403 })
      }
    }

    const body = await request.json()
    const { 
      title, 
      description, 
      projectId, 
      eventDate, 
      location, 
      locationCoordinates,
      attendanceRadius,
      startTime, 
      endTime, 
      coordinator, 
      maxParticipants, 
      attendanceExtensionMinutes, 
      nssHours,
      slug,
      isPublicRegistrationOpen,
      targetAudience,
      xpReward,
      posterUrl,
    } = body

    if (!title || !description || !projectId || !eventDate) {
      return NextResponse.json(
        { success: false, message: "Title, description, project, and event date are required" },
        { status: 400 }
      )
    }

    await dbConnect()

    // Validate locationCoordinates
    let parsedCoordinates = undefined
    if (
      locationCoordinates &&
      typeof locationCoordinates.latitude === "number" &&
      typeof locationCoordinates.longitude === "number" &&
      !isNaN(locationCoordinates.latitude) &&
      !isNaN(locationCoordinates.longitude)
    ) {
      parsedCoordinates = {
        latitude: locationCoordinates.latitude,
        longitude: locationCoordinates.longitude,
      }
    }

    const parsedRadius = attendanceRadius ? Math.max(10, parseInt(attendanceRadius)) : 50
    const uniqueSlug = await ensureUniqueEventSlug(slug || title)

    // Create event
    const event = new Event({
      title,
      slug: uniqueSlug,
      description,
      projectId,
      eventDate: new Date(eventDate),
      location,
      locationCoordinates: parsedCoordinates,
      attendanceRadius: parsedRadius,
      startTime: startTime ? new Date(startTime) : undefined,
      endTime: endTime ? new Date(endTime) : undefined,
      coordinator,
      maxParticipants: maxParticipants ? parseInt(maxParticipants) : undefined,
      status: "upcoming",
      currentParticipants: 0,
      isPublicRegistrationOpen: Boolean(isPublicRegistrationOpen),
      targetAudience: targetAudience || (isPublicRegistrationOpen ? "open_to_all" : "volunteers_only"),
      xpReward: xpReward !== undefined ? Number(xpReward) : 20,
      posterUrl: typeof posterUrl === "string" && posterUrl.trim() ? posterUrl.trim() : undefined,
      attendanceExtensionMinutes: attendanceExtensionMinutes ? parseInt(attendanceExtensionMinutes) : 30,
      nssHours: nssHours ? parseFloat(nssHours) : undefined,
    })

    await event.save()

    // Dispatch volunteer email notifications in the background so event creation returns immediately
    void (async () => {
      try {
        const projectAssignments = await VolunteerProject.find({
          projectId: projectId,
          status: "active",
        }).lean()

        if (projectAssignments.length === 0) return

        const volunteerIds = projectAssignments.map((pa) => pa.volunteerId)

        const [volunteers, applications] = await Promise.all([
          User.find({
            _id: { $in: volunteerIds },
            role: { $in: ["volunteer", "user"] },
          })
            .select("email name")
            .lean(),
          NSSApplication.find({
            userId: { $in: volunteerIds },
          })
            .select("userId nameEnglish")
            .lean(),
        ])

        const applicationMap = new Map(applications.map((app: any) => [app.userId.toString(), app]))

        // Send in small batches of 5 to avoid overwhelming SMTP
        const batchSize = 5
        for (let i = 0; i < volunteers.length; i += batchSize) {
          const batch = volunteers.slice(i, i + batchSize)
          await Promise.allSettled(
            batch.map(async (volunteer: any) => {
              if (!volunteer.email) return
              const application = applicationMap.get(volunteer._id.toString())
              const volunteerName = application?.nameEnglish || volunteer.name || "Volunteer"

              try {
                await sendEventNotificationEmail(volunteer.email, {
                  name: volunteerName,
                  eventTitle: title,
                  eventDescription: description,
                  eventDate: eventDate,
                  startTime: startTime,
                  endTime: endTime,
                  location: location || "TBA",
                  coordinator: coordinator || "N/A",
                })
              } catch (error) {
                console.error(`Failed to send email to ${volunteer.email}:`, error)
              }
            }),
          )
        }
      } catch (bgErr) {
        console.error("Background event notification error:", bgErr)
      }
    })()

    return NextResponse.json({
      success: true,
      message: "Event created successfully! Volunteer notifications are being sent in the background.",
      event: {
        _id: event._id,
        title: event.title,
        slug: event.slug,
        description: event.description,
        projectId: event.projectId,
        eventDate: event.eventDate,
        location: event.location,
        locationCoordinates: event.locationCoordinates,
        attendanceRadius: event.attendanceRadius,
        startTime: event.startTime,
        endTime: event.endTime,
        coordinator: event.coordinator,
        maxParticipants: event.maxParticipants,
        status: event.status,
      },
    })
  } catch (error) {
    console.error("Event creation error:", error)
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = (await getServerSession(authOptions)) as any
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 })
    }

    if (session.user.role !== "admin" && session.user.role !== "sub-admin") {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 })
    }

    // Check permission for sub-admin - require events.edit
    if (session.user.role === "sub-admin") {
      const userPermissions = session.user.permissions || []
      if (!hasPermission(userPermissions, "events.edit" as PermissionKey)) {
        return NextResponse.json({ success: false, message: "Permission denied. You need 'events.edit' permission." }, { status: 403 })
      }
    }

    const body = await request.json()
    const { eventId, ...updateData } = body

    if (!eventId) {
      return NextResponse.json({ success: false, message: "Event ID required" }, { status: 400 })
    }

    await dbConnect()

    // Convert date strings to Date objects if present
    if (updateData.eventDate) updateData.eventDate = new Date(updateData.eventDate)
    if (updateData.startTime) updateData.startTime = new Date(updateData.startTime)
    if (updateData.endTime) updateData.endTime = new Date(updateData.endTime)
    
    // Convert nssHours to number if present
    if (updateData.nssHours !== undefined) {
      updateData.nssHours = updateData.nssHours ? parseFloat(updateData.nssHours) : undefined
    }

    // Convert maxParticipants to number if present
    if (updateData.maxParticipants !== undefined) {
      updateData.maxParticipants = updateData.maxParticipants ? parseInt(updateData.maxParticipants) : undefined
    }

    // Convert attendanceRadius
    if (updateData.attendanceRadius !== undefined) {
      updateData.attendanceRadius = updateData.attendanceRadius ? Math.max(10, parseInt(updateData.attendanceRadius)) : 50
    }

    // Convert attendanceExtensionMinutes to number if present
    if (updateData.attendanceExtensionMinutes !== undefined) {
      updateData.attendanceExtensionMinutes = updateData.attendanceExtensionMinutes 
        ? parseInt(updateData.attendanceExtensionMinutes) 
        : 0
    }

    // Sanitize and ensure unique slug if provided
    if (typeof updateData.slug === "string") {
      const trimmedSlug = updateData.slug.trim()
      if (trimmedSlug) {
        updateData.slug = await ensureUniqueEventSlug(trimmedSlug, eventId)
      } else {
        const existingEv: any = await Event.findById(eventId).select("title").lean()
        updateData.slug = await ensureUniqueEventSlug(updateData.title || existingEv?.title || eventId, eventId)
      }
    }

    // Handle coordinates update or unsetting
    const mongoUpdate: any = { $set: {} }

    if (updateData.locationCoordinates) {
      const lat = Number(updateData.locationCoordinates.latitude)
      const lng = Number(updateData.locationCoordinates.longitude)
      if (!isNaN(lat) && !isNaN(lng)) {
        mongoUpdate.$set.locationCoordinates = { latitude: lat, longitude: lng }
      } else {
        mongoUpdate.$unset = { locationCoordinates: 1 }
      }
      delete updateData.locationCoordinates
    } else if (updateData.locationCoordinates === null) {
      mongoUpdate.$unset = { locationCoordinates: 1 }
      delete updateData.locationCoordinates
    }

    if (typeof updateData.posterUrl === "string") {
      const trimmedPoster = updateData.posterUrl.trim()
      if (trimmedPoster) {
        updateData.posterUrl = trimmedPoster
      } else {
        mongoUpdate.$unset = { ...(mongoUpdate.$unset || {}), posterUrl: 1 }
        delete updateData.posterUrl
      }
    }

    // Copy remaining fields into $set
    for (const [key, value] of Object.entries(updateData)) {
      mongoUpdate.$set[key] = value
    }

    // Clean up empty objects
    if (Object.keys(mongoUpdate.$set).length === 0) delete mongoUpdate.$set

    const event = await Event.findByIdAndUpdate(eventId, mongoUpdate, { new: true })

    if (!event) {
      return NextResponse.json({ success: false, message: "Event not found" }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      message: "Event updated successfully",
      event,
    })
  } catch (error) {
    console.error("Event update error:", error)
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = (await getServerSession(authOptions)) as any
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 })
    }

    if (session.user.role !== "admin" && session.user.role !== "sub-admin") {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 })
    }

    // Check permission for sub-admin - require events.delete
    if (session.user.role === "sub-admin") {
      const userPermissions = session.user.permissions || []
      if (!hasPermission(userPermissions, "events.delete" as PermissionKey)) {
        return NextResponse.json({ success: false, message: "Permission denied. You need 'events.delete' permission." }, { status: 403 })
      }
    }

    const { searchParams } = new URL(request.url)
    const eventId = searchParams.get("id")

    if (!eventId) {
      return NextResponse.json({ success: false, message: "Event ID required" }, { status: 400 })
    }

    await dbConnect()

    const event = await Event.findByIdAndDelete(eventId)

    if (!event) {
      return NextResponse.json({ success: false, message: "Event not found" }, { status: 404 })
    }

    // Clean up related records
    await Promise.allSettled([
      EventRegistration.deleteMany({ eventId }),
      VolunteerEvent.deleteMany({ eventId }),
      EventReport.deleteMany({ eventId }),
    ])

    return NextResponse.json({
      success: true,
      message: "Event and associated records deleted successfully",
    })
  } catch (error) {
    console.error("Event deletion error:", error)
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 })
  }
}
