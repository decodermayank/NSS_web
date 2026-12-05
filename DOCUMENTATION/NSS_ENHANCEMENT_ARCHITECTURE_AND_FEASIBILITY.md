# NSS GBU Portal — Feasibility, Architecture & Unified Workflow Documentation

**Project:** GBU NSS Volunteer Portal Enhancement  
**Prepared For:** Faculty Mentor (Gaurav Sir) & Development Team  
**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, MongoDB + Mongoose, NextAuth.js, `pdf-lib`, `qrcode`, `recharts`, `nodemailer`, `cloudinary`  
**Database Safety Level:** CRITICAL — 100% Backward Compatible with 800+ Existing Active Records  

---

## 1. Executive Summary

This document aligns **two complementary visions** into a single, production-safe architecture:
1. **Gaurav Sir's Master Prompt:** Transforming the NSS portal from an attendance/hours tracker into a **Complete NSS Volunteer Journey, Event Lifecycle Task Management, Dual-Credit, Leaderboard, Digital Ambassador, and Excellence Recognition System**.
2. **Campus-Wide Expansion Idea:** Opening NSS-organized college events to **general GBU students (non-volunteers)** via quick registration + QR passes, while giving **enrolled NSS volunteers** 1-click pre-filled registration, gamified XP/levels/badges, and a Monthly Spotlight.

---

## 2. Current System Inventory ("Abhi Kya Hai")

Based on a full audit of the existing codebase (`models/`, `app/api/`, `app/dashboard/`, `app/admin/`):

### 2.1 Existing Modules & Capabilities
| Module | Current Implementation | Verified Files |
|---|---|---|
| **Authentication & RBAC** | NextAuth.js (JWT + Credentials), Roles: `admin`, `sub-admin`, `volunteer`, `user` + granular permissions (`events.view`, `attendance.verify`, etc.) | `lib/auth.ts`, `lib/permissions.ts`, `models/User.ts` |
| **Volunteer Enrollment** | 4-step registration form (Institution, Personal, Educational, Additional) + Admin approve/reject + Auto emails | `app/register/page.tsx`, `models/NSSApplication.ts` |
| **Events & Attendance** | Event creation (`Event.ts`), volunteer RSVP (`EventRegistration.ts`), geo-fenced selfie check-in (`VolunteerEvent.ts`), admin bulk/single review, automated defaulter check | `app/api/volunteer/events/route.ts`, `app/api/admin/events/participants/route.ts`, `app/api/admin/process-defaulters/route.ts` |
| **Tasks (Basic)** | Admin assigns 1-to-1 task to a volunteer (`assignedTo`, `unitNo`, `priority`, `dueDate`, `hoursGranted`). No event link, no marketplace, no deliverable upload, no rubric | `models/Task.ts`, `app/api/volunteer/tasks/route.ts`, `app/api/admin/tasks/route.ts` |
| **Points & Social Media** | Admin posts social links (`SocialMediaPost.ts`), volunteers click/like platforms (`PostView.ts`) to earn 2–10 pts in `VolunteerPoints.ts`. Only 2 hardcoded badges (`century`, `half_k`) | `models/VolunteerPoints.ts`, `app/api/volunteer/social-posts/route.ts` |
| **Volunteer Dashboard** | Service hours breakdown (Event + Meeting + Task), upcoming events, announcements, notifications, ID card PDF, grievances, reports | `app/dashboard/page.tsx`, `app/api/volunteer/stats/route.ts` |

### 2.2 Key Gaps Identified
1. **No Event Lifecycle Task System:** Tasks are disconnected from events and lack Pre-Event / Event-Day / Post-Event categories, open applications, team tasks, deliverable uploads, and 100-point evaluation.
2. **No Task Marketplace:** Volunteers cannot browse open opportunities or apply based on skills.
3. **No General Student Access:** Non-NSS college students cannot register for campus events without filling out the full NSS volunteer enrollment form.
4. **No Leaderboard / Monthly Awards / Portfolio:** No ranking engine, automated Volunteer of the Month workflow, or downloadable NSS Portfolio PDF.
5. **Limited Social Media Hub:** Only tracks link clicks on admin posts—does not support student-created reels/posters/campaigns or verified submissions.

---

## 3. Feasibility Analysis ("Kya Feasible Hai aur Kya Kar Sakte Hain")

### 3.1 100% Feasible & Directly Buildable (Using Existing Stack)
Everything below can be built cleanly on the current Next.js + MongoDB + `recharts` + `pdf-lib` + `qrcode` stack with **zero external paid services**:

| Feature | Feasibility | How We Build It |
|---|---|---|
| **3-Stage Event Lifecycle Task Workspace** | **100% Feasible** | New `TaskCategory` (configurable in Admin, seeded with Pre/During/Post-Event categories) + `EventTask` + `TaskApplication` + `TaskSubmission` models. |
| **Volunteer Task Marketplace ("Explore NSS Opportunities")** | **100% Feasible** | Filterable task cards in `/dashboard/opportunities` showing skills, slots left, service hours, excellence points, deadline, and 1-click Apply / Submit Deliverable. |
| **Dual Credit System (Hours vs. Points)** | **100% Feasible** | Strict separation: `hoursWorked` updates only on verified attendance/task approval; `VolunteerPoints` stores Excellence Points with `source + sourceId` unique guard against double-crediting. |
| **100-Point Task Evaluation Rubric** | **100% Feasible** | Configurable weights (`Completion 30% + Timely 20% + Quality 25% + Initiative 15% + Teamwork 10%`), auto-calculated final score, late-submission grace/exception flag. |
| **Dual-Persona Event Registration + QR Pass** | **100% Feasible** | Public `/events` for general students (Quick RSVP → QR Pass via `qrcode` package) + 1-Click pre-filled RSVP for logged-in volunteers. |
| **In-Browser QR Attendance Scanner** | **100% Feasible** | Mobile-friendly `/admin/scanner` using browser camera to scan student QR passes and mark attendance + award XP in <1 sec. |
| **NSS Champions League Leaderboard** | **100% Feasible** | MongoDB aggregation pipelines with filters (Unit, Month, Semester, Category, School) + configurable public visibility policy. |
| **Volunteer of the Month & Hall of Fame** | **100% Feasible** | Weighted monthly scoring engine (30+20+15+15+10+10 = 100), auto-nomination list, PO review/approval UI, Hall of Fame page, and `pdf-lib` certificate generation. |
| **Analytics & My NSS Portfolio** | **100% Feasible** | `recharts` (already installed in `package.json`) for charts + `pdf-lib` (already installed) for downloadable annual NSS Service Portfolio PDF. |
| **Fairness & Anti-Monopoly Controls** | **100% Feasible** | Configurable max active tasks per volunteer, cooldown/rotation flags for high-value tasks, audit logs, and score-review grievance tie-in. |

### 3.2 Partially Feasible / Needs Practical Fallback
| Feature | Technical Reality / Constraint | Practical Solution (Recommended) |
|---|---|---|
| **Auto-fetching Instagram / Facebook / YouTube Reach, Impressions & Likes via API** | Meta (Instagram/FB) and LinkedIn APIs do **not** allow reading insights/impressions from personal student accounts without enterprise app review and per-user OAuth tokens. | **Hybrid Approach (Matches Gaurav Sir's Section 10):** Students submit **Published URL + Original File + Screenshot of Insights/Reach**, and Admins/Digital Coordinators verify & approve points. |
| **WhatsApp Automated Pass Delivery** | Official WhatsApp Business API requires paid Meta approval/BSP. | Send **Email Pass + On-Screen Downloadable QR Pass** immediately (via existing `nodemailer`), and optionally provide a "Share on WhatsApp" button. |
| **800+ Existing Records Migration Risk** | `User.ts`, `EventRegistration.ts` (`{volunteerId, eventId}` unique index), and `process-defaulters/route.ts` (`role: "volunteer" \| "user"`) are live in production. | **Zero destructive DB changes:** Use `role: "student"` for non-volunteers (so defaulter cron skips them), link every registration to a `User._id`, and add only optional fields with safe defaults. |

---

## 4. Unified Vision: Combining Both Ideas

```
                        ┌──────────────────────────────────────────────┐
                        │        NSS GBU Unified Campus Portal         │
                        └──────────────────────┬───────────────────────┘
                                               │
                 ┌─────────────────────────────┴─────────────────────────────┐
                 ▼                                                           ▼
┌─────────────────────────────────┐                         ┌─────────────────────────────────┐
│     General College Students    │                         │     Enrolled NSS Volunteers     │
│        (role: "student")        │                         │       (role: "volunteer")       │
├─────────────────────────────────┤                         ├─────────────────────────────────┤
│ • Public /events browsing       │                         │ • 1-Click Pre-filled Event RSVP │
│ • Quick RSVP form (Name, Roll,  │                         │ • "Explore Opportunities" Task  │
│   School, Sem, Phone, Email)    │                         │   Marketplace (Pre/During/Post) │
│ • Instant QR Event Pass         │                         │ • Official NSS Service Hours    │
│ • Participation XP & Badges     │                         │ • Excellence Points & 100-pt    │
│ • Inter-School Leaderboard      │                         │   Task Evaluation Rubric        │
│ • Event Participation Certs     │                         │ • Digital Ambassador Campaigns  │
│                                 │                         │ • Volunteer of the Month &      │
│ ❌ No NSS Service Hours         │                         │   Downloadable NSS Portfolio    │
│ ❌ Excluded from Defaulter Cron │                         │ • Duty Leave / Leadership Roles │
└─────────────────────────────────┘                         └─────────────────────────────────┘
```

---

## 5. System Structure & End-to-End Workflows

### 5.1 Workflow 1: Event Lifecycle & Task Marketplace

```mermaid
flowchart LR
    A[PO / Admin Creates Event] --> B[Add Pre-Event, Execution & Post-Event Tasks]
    B --> C{Allocation Mode}
    C -->|Direct Assign| D[Volunteer Notified]
    C -->|Open Marketplace| E[Listed in Explore NSS Opportunities]
    E --> F[Volunteers Apply / Claim Slot]
    F --> G[Fairness Check: Max Active Tasks & Rotation]
    G --> H[Admin Approves / Auto-Assigns]
    D --> I[Volunteer Executes Task]
    H --> I
    I --> J[Upload Deliverable: Photo / Doc / Link]
    J --> K[PO / Coordinator Reviews via 100-Pt Rubric]
    K -->|Approved| L[Credit Service Hours + Excellence Points]
    K -->|Revision Required| I
    K -->|Rejected| M[Feedback Logged + No Credit]
```

### 5.2 Workflow 2: Dual-Persona Event Registration & QR Attendance

```mermaid
flowchart TD
    U[User Opens Event Page] --> CHK{Logged-in NSS Volunteer?}
    CHK -->|Yes| V1[Profile Auto-Filled from User + NSSApplication]
    V1 --> V2[Select Role: Participant or Organizing Crew]
    V2 --> V3[1-Click Confirm Registration]
    
    CHK -->|No - General Student| S1[Fill Quick Form: Name, Roll No, School, Sem, Phone, Email]
    S1 --> S2[Create/Link Lightweight User with role='student']
    S2 --> S3[Generate Unique Ticket Code + QR Pass]
    
    V3 --> ATT[Event Day]
    S3 --> ATT
    ATT --> SCAN[Coordinator Scans QR at /admin/scanner OR Geo-Selfie]
    SCAN --> VER[Mark Attended + Award Participation XP + Trigger Badges]
```

### 5.3 Workflow 3: Dual Credit & Anti-Duplication Engine

```mermaid
flowchart TD
    ACT[Approved Activity: Event / Task / Campaign] --> DUP{Check Ledger: userId + source + sourceId}
    DUP -->|Already Credited| BLK[Block Duplicate Credit & Log Warning]
    DUP -->|Unique| SPLIT[Separate Credit Routing]
    SPLIT --> HRS[Official NSS Service Hours]
    SPLIT --> PTS[NSS Excellence Points]
    HRS --> H1[Updates Verified Hours only if Enrolled Volunteer & Eligible]
    PTS --> P1[Updates VolunteerPoints + Level + Badge Check]
    HRS -.->|NEVER Auto-Converts| PTS
```

### 5.4 Workflow 4: Monthly Spotlight & Volunteer of the Month

```mermaid
flowchart LR
    M1[End of Month / Admin Trigger] --> M2[Aggregate Approved Records for Month]
    M2 --> M3["Compute 100-Pt Score:
    Task Quality 30 + Timely 20 + Events 15 +
    Leadership 15 + Social 10 + Initiative 10"]
    M3 --> M4[Check Minimum Participation Eligibility]
    M4 --> M5[Generate Top Nominations Across 7 Categories]
    M5 --> M6[Programme Officer Reviews & Approves]
    M6 --> M7[Publish to /spotlight Hall of Fame + Generate PDF Certificate + Social Card]
```

---

## 6. Database Architecture (Additive & Non-Breaking)

### 6.1 Existing Models (Safe Extensions Only)
1. **`models/User.ts`**:
   - Add `"student"` to `role` enum (`["admin", "sub-admin", "user", "volunteer", "student"]`).
   - Add optional fields: `rollNo`, `school`, `semester`, `xp` (default `0`), `level` (default `1`), `badges[]`, `lastActiveMonth`.
2. **`models/Event.ts`**:
   - Add optional fields: `targetAudience` (`"open_to_all" | "volunteers_only" | "all_students"`), `isPublicRegistrationOpen`, `xpReward`, `category`, `checklistStatus`.
3. **`models/EventRegistration.ts`**:
   - Keep `{ volunteerId: 1, eventId: 1 }` unique index intact.
   - Add optional fields: `participantType` (`"volunteer" | "student"`), `volunteerDutyRole`, `studentDetails`, `ticketCode` (sparse unique), `attended`, `attendedAt`, `checkedInBy`.
4. **`models/VolunteerPoints.ts`**:
   - Expand `pointsHistory` with `category` (`"task" | "event" | "leadership" | "digital" | "bonus"`), `monthKey` (`"YYYY-MM"`), and unique `sourceKey` (`"${source}_${sourceId}"`) to prevent duplicate rewards.

### 6.2 New Isolated Collections
1. **`models/TaskCategory.ts`**: Configurable Pre-Event, Event Execution, and Post-Event categories (`name`, `phase`, `description`, `defaultHours`, `defaultPoints`, `isActive`).
2. **`models/EventTask.ts`**: Event-linked tasks (`eventId`, `categoryId`, `title`, `description`, `phase`, `requiredSkills[]`, `maxVolunteers`, `isTeamTask`, `serviceHours`, `excellencePoints`, `priority`, `difficulty`, `startDate`, `deadline`, `allocationMode`, `status`).
3. **`models/TaskSubmission.ts`**: Tracks application → assignment → submission → 100-pt evaluation (`taskId`, `eventId`, `volunteerId`, `applicationStatus`, `deliverables[]`, `rubricScores`, `finalScore`, `reviewStatus`, `hoursAwarded`, `pointsAwarded`, `isLate`, `extensionApproved`).
4. **`models/DigitalCampaign.ts` & `models/CampaignSubmission.ts`**: Official social campaigns (objectives, hashtags, deadlines) + student original content submissions (URL, file, screenshot, verified metrics, approval).
5. **`models/MonthlyAward.ts` & `models/AuditLog.ts`**: Monthly Spotlight winners, evaluation breakdowns, Hall of Fame archive, and tamper-evident score/approval audit logs.

---

## 7. Application Route Map

### Public & Student Routes
* `/events` — Public campus events directory + Dual Registration Modal (General Student QR Pass / Volunteer 1-Click RSVP)
* `/leaderboard` — NSS Champions League (Individual, Unit, Category, Digital Ambassador, Inter-School)
* `/spotlight` — Monthly Spotlight & Hall of Fame

### Volunteer Dashboard Routes (`/dashboard/...`)
* `/dashboard` — Upgraded Home (Service Hours tracker, XP/Level bar, Available Tasks, Leaderboard rank, Charts via `recharts`)
* `/dashboard/opportunities` — **Explore NSS Opportunities** (Task Marketplace + My Applications + Deliverable Submissions)
* `/dashboard/digital-hub` — **Digital Ambassador Hub** (Active Campaigns + Content Submission + My Reach)
* `/dashboard/portfolio` — **My NSS Portfolio** (Complete History, Badges, Certificates + Annual PDF Download)

### Admin / Programme Officer Routes (`/admin/...`)
* `/admin/events/[id]/workspace` — Event Lifecycle Task Workspace + Pre/During/Post Checklist + Contribution Report
* `/admin/task-categories` — Manage Configurable Task Categories & Rubric Weights
* `/admin/task-reviews` — Task Applications & 100-Point Rubric Evaluation Queue
* `/admin/campaigns` — Digital Campaign Management & Content Verification
* `/admin/awards` — Monthly Spotlight Auto-Nomination Generator & Publisher
* `/admin/scanner` — Mobile QR Pass Attendance Scanner

---

## 8. Phased Implementation Plan

### Phase 1: Core Event Lifecycle, Task Marketplace & Dual Registration
- Seed configurable `TaskCategory` (Pre-Event, Execution, Post-Event).
- Build `EventTask` & `TaskSubmission` models + Admin Event Workspace.
- Build Volunteer Task Marketplace (`/dashboard/opportunities`) with deliverable uploads.
- Implement 100-Point Rubric Review + Dual Credit Engine (Hours vs. Points + anti-duplication).
- Add Dual-Persona Public `/events` registration + QR Pass + `/admin/scanner`.

### Phase 2: Competition, Recognition & Portfolio
- Implement Gamification Engine (Levels 1–5 + 10+ Auto-Badges).
- Build **NSS Champions League** (`/leaderboard`) with fairness filters.
- Build **Volunteer of the Month** (`/admin/awards` + `/spotlight` Hall of Fame + PDF Certificates).
- Upgrade `/dashboard` with `recharts` analytics + build `/dashboard/portfolio` with annual PDF export.

### Phase 3: Digital Ambassador Hub & Governance
- Build `DigitalCampaign` & `CampaignSubmission` Hub (`/admin/campaigns` + `/dashboard/digital-hub`).
- Add Anti-Monopoly rotation caps, Audit Logs, and Score-Review Grievance integration.
- End-to-end testing with sample accounts and 800-record regression verification.
