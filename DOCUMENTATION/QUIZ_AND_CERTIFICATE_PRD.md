# Product Requirements Document (PRD): Quiz & Certificate Management System

**Product:** NSS GBU Portal  
**Target Stack:** Next.js 15 (App Router) · TypeScript · MongoDB/Mongoose · `pdf-lib` · `qrcode` · Cloudinary  
**Status:** Draft for Review (Pre-Build)  

---

## 1. Executive Summary & Objective
NSS GBU Portal par abhi Event Management, Volunteer ID Cards, aur Volunteer Verification already live hain. Is naye module ka goal **Online Quizzes** aur **Automated Verifiable Certificates** ko portal ke andar natively integrate karna hai — taaki Google Forms ya third-party certificate tools par dependency khatam ho sake.

### Goals
- **Centralized Quiz Engine:** Admins aur Program Officers bilingual (English + Hindi) timed quizzes conduct kar sakein.
- **Anti-Cheat & Fair Evaluation:** Single-attempt enforcement, seeded question/option shuffling, auto-save, aur tab-switch (focus-loss) tracking.
- **Automated Certificate Studio:** A4 Landscape certificate templates par drag-and-drop coordinate placement, QR verification, aur instant/scheduled issuance.
- **Public Authenticity:** Koi bhi organization ya recruiter QR scan ya Certificate ID se certificate verify kar sake aur student use 1-click me LinkedIn par add kar sake.

### Out of Scope (Explicitly Excluded)
- **AI Quiz Generator (LLM / Gemini):** Removed. Sabhi questions manually ya CSV/JSON bulk import ke through add kiye jayenge.

---

## 2. User Personas & Roles
1. **Super Admin / Program Officer (PO):** Quiz create/manage karta hai, questions upload karta hai, certificate template design karta hai, aur manual/bulk certificates issue karta hai.
2. **Participant / NSS Volunteer:** Quiz ke liye register karta hai, timed test deta hai, apna score & leaderboard dekhta hai, aur qualified hone par PDF certificate download / LinkedIn par share karta hai.
3. **Public Verifier (Recruiter / University):** Bina login ke `/verify-certificate` par Certificate ID ya QR code ke through certificate ki authenticity check karta hai.

---

## 3. Functional Requirements

### 3.1 Admin Quiz Studio (`/admin/quizzes`)
- **Quiz Configuration:** Title, auto-slug, description, duration (minutes), start & end time window, status (`draft` / `active` / `completed`), aur custom registration fields.
- **Bilingual Question Bank (EN + HI):**
  - Manual MCQ entry (Question, 4 Options `A–D`, Correct Option, Points) with optional Hindi translation fields.
  - **Bulk Import:** CSV/JSON upload ya paste ke through multiple questions ek saath add karne ki facility.
- **Leaderboard Controls:** Admin choose kar sakta hai ki public leaderboard par kaun-se columns dikhenge (Rank, Name, College/Unit, Time Taken, Score).
- **Certificate Policy per Quiz:**
  - **Issuance Mode:** `instant` (submit karte hi), `after_end` (quiz window khatam hone ke baad), `manual` (admin approval par), ya `disabled`.
  - **Qualification Criteria:** Minimum percentage, minimum score, ya participation-based.
  - **Branding:** Custom certificate title, serial number prefix (e.g., `NSS-QZ-2026-`), aur score show/hide toggle.

### 3.2 Participant Quiz Flow (`/quiz/[slug]`)
- **Registration & Window Guard:** Sirf `active` status aur valid `startTime–endTime` window ke andar entry allow hogi.
- **Single-Attempt + Resume Support:** `(quizId, email)` aur `(quizId, mobile)` unique honge. Agar attempt `started` hai aur time bacha hai to session resume hoga; `submitted` hone par dobara attempt block rahega.
- **Deterministic Shuffling:** Har participant ke liye questions aur options (`A–D`) `attemptId` seed se shuffle honge — page refresh karne par bhi order same rahega.
- **Live Timer, Auto-Save & Proctoring:**
  - Server `startTime` se synced countdown timer; `00:00` par auto-submit.
  - Har option click par background auto-save.
  - Window blur / tab switch count (`focusLosses`) record hoga.
  - Client-side `EN / HI` language toggle.

### 3.3 Results & Live Leaderboard (`/quiz/[slug]/result`)
- Server-side transactional grading aur time capping (`0` se `durationMins * 60` seconds).
- **Leaderboard Sorting:** `Score DESC` → `Time Taken ASC` → `Submit Time ASC`.
- **Certificate Status Card:** User ko uska exact status dikhega (`qualified`, `not_qualified`, `waiting_end`, `manual`, ya `disabled`), saath me PDF preview/download aur **Add to LinkedIn** button.

### 3.4 Certificate Designer & Issuance (`/admin/certificates`)
- **A4 Landscape Template Designer (`297mm × 210mm`):**
  - Cloudinary par blank certificate background image upload.
  - Visual canvas par `name`, `college`, `title`, `score`, `date`, `cert_id`, `qr_code`, aur custom text fields ko drag-and-drop karke position, font, size, color, bold/italic set karna.
- **Unified Issuance:** Quizzes ke saath-saath **NSS Events** aur **Volunteer Tenure** ke liye bhi single ya bulk certificates generate kiye ja sakenge.

### 3.5 On-Demand PDF, Search & Public Verification
- **Lazy PDF Generation:** Submit ke waqt heavy PDFs generate nahi honge. Jab user download click karega, tab `pdf-lib` + `qrcode` on-demand A4 PDF render karke stream karega.
- **HMAC-SHA256 Signed Download Links:** Download URLs tamper-proof signed tokens (`24h` / `7d` expiry) use karenge aur `downloadCount` track karenge.
- **Rate-Limited Certificate Search (`/certificates`):** Name, Certificate Number, ya Email se search (IP limit: 10 requests/hour).
- **Public Verification (`/verify-certificate?id=...`):** Existing Volunteer Verification (`/api/verify/[id]`) se alag route, jo authentic badge, recipient details, optional score, inline PDF preview, aur LinkedIn deep-link show karega.

---

## 4. Key End-to-End Workflows

```mermaid
flowchart LR
    A[Admin Creates Quiz & Cert Layout] --> B[Participant Registers & Takes Timed Quiz]
    B --> C[Auto-Save + Tab-Blur Tracking]
    C --> D[Transactional Submit & Grading]
    D --> E[Live Leaderboard]
    D --> F{Meets Cert Policy?}
    F -- Yes --> G[Certificate Record Issued]
    G --> H[HMAC Link -> On-Demand PDF + QR]
    H --> I[Public Verify & LinkedIn Export]
    F -- No --> J[Show Status Message]
```

---

## 5. Non-Functional & Security Requirements
- **RBAC Protection:** Admin APIs aur pages existing NextAuth session + `lib/permissions.ts` (`quizzes.*`, `certificates.*`) se protected honge.
- **Serverless-Safe Storage:** Sabhi uploaded images/templates Cloudinary par store honge (no local filesystem dependency).
- **Abuse Prevention:** Public certificate search par MongoDB TTL-based IP rate limiting (`10/hour`).
- **Cryptographic Integrity:** Download links `crypto.timingSafeEqual` ke saath HMAC-SHA256 se verify honge.

---

## 6. Phased Delivery Plan
1. **Phase 1 — Foundation:** Mongoose models (`Quiz`, `QuizAttempt`, `Certificate`, `RateLimit`), RBAC permissions, HMAC helper, seeded shuffle helper, aur `pdf-lib` + `qrcode` certificate generator.
2. **Phase 2 — Certificate Studio & Verification:** A4 Layout Designer (`/admin/certificates`), bulk issuer, rate-limited search (`/certificates`), HMAC download API, aur `/verify-certificate`.
3. **Phase 3 — Admin Quiz Studio:** Quiz CRUD, bilingual EN/HI editor, CSV/JSON bulk importer, aur certificate policy controls (`/admin/quizzes`).
4. **Phase 4 — Participant Engine & Leaderboard:** Registration, timed quiz runner, auto-save, proctoring, transactional submit, aur live leaderboard (`/quiz/[slug]`).
