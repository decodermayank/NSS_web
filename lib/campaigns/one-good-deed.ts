export interface CampaignActivity {
  id: string
  number: string
  title: string
  description: string
  iconName:
  | "HeartHandshake"
  | "PawPrint"
  | "Sprout"
  | "BookOpen"
  | "Gift"
  | "Users"
  | "Sparkles"
  accentClass: string
  iconBgClass: string
}

export interface ParticipationStep {
  step: string
  title: string
  description: string
}

export interface SubmissionField {
  field: string
  requirement: "Required" | "Optional"
}

export interface TimelineItem {
  date: string
  activity: string
  detail: string
}

export interface RecognitionTier {
  place: string
  title: string
  subtitle: string
  badgeClass: string
}

export interface CampaignImpactStat {
  label: string
  value: string
}

export interface CampaignGalleryItem {
  title: string
  imageUrl: string
  caption?: string
}

/**
 * Configure the Google Form URL via NEXT_PUBLIC_ONE_GOOD_DEED_FORM_URL in .env,
 * or paste the live form URL directly here when ready.
 */
export const ONE_GOOD_DEED_CONFIG = {
  slug: "/one-good-deed",
  googleFormUrl: (
    process.env.NEXT_PUBLIC_ONE_GOOD_DEED_FORM_URL ||
    "https://forms.gle/sBWqRtJ5mdbxKhhF9"
  ).trim(),
  occasion: "International Volunteer Day",
  title: "ONE GOOD DEED",
  subtitle: "24 Hours of Change",
  tagline: "Small Actions. Real Impact.",
  organisedBy: "NSS Unit 1, Gautam Buddha University",
  campaignDate: "5 December 2026",
  participationWindow: "5–6 December 2026 (48 Hours)",
  recognitionDate: "8 December 2026",
  eligibility: "Open to students from all colleges and universities",
  recognitionStatus: "Subject to final approval",
  coreMessage: "Social responsibility starts with small actions.",
  privacyNote:
    "No photo or video of any beneficiary—especially a child—should be uploaded without explicit permission. Spending money is never required to participate.",
  /**
   * Populate these arrays after the campaign concludes on 8 December 2026
   * to showcase verified impact numbers and event highlights.
   */
  postCampaign: {
    isPublished: false,
    impactStats: [] as CampaignImpactStat[],
    gallery: [] as CampaignGalleryItem[],
  },
}

export const CAMPAIGN_ACTIVITIES: CampaignActivity[] = [
  {
    id: "help-someone-in-need",
    number: "01",
    title: "Help Someone in Need",
    description:
      "Help elderly people, assist someone in need or support a person facing difficulties.",
    iconName: "HeartHandshake",
    accentClass: "from-rose-500 to-pink-500",
    iconBgClass:
      "bg-rose-50 dark:bg-rose-950/60 border-rose-200/80 dark:border-rose-900 text-rose-600 dark:text-rose-400",
  },
  {
    id: "care-for-animals",
    number: "02",
    title: "Care for Animals",
    description: "Feed stray animals or arrange clean drinking water for them.",
    iconName: "PawPrint",
    accentClass: "from-amber-500 to-orange-500",
    iconBgClass:
      "bg-amber-50 dark:bg-amber-950/60 border-amber-200/80 dark:border-amber-900 text-amber-600 dark:text-amber-400",
  },
  {
    id: "protect-the-environment",
    number: "03",
    title: "Protect the Environment",
    description:
      "Plant a sapling, water plants, clean surroundings or spread environmental awareness.",
    iconName: "Sprout",
    accentClass: "from-emerald-500 to-teal-600",
    iconBgClass:
      "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200/80 dark:border-emerald-900 text-emerald-600 dark:text-emerald-400",
  },
  {
    id: "share-knowledge",
    number: "04",
    title: "Share Knowledge",
    description:
      "Teach children, help someone learn a skill or guide another student.",
    iconName: "BookOpen",
    accentClass: "from-blue-600 to-indigo-600",
    iconBgClass:
      "bg-blue-50 dark:bg-blue-950/60 border-blue-200/80 dark:border-blue-900 text-blue-600 dark:text-blue-400",
  },
  {
    id: "donate-and-share",
    number: "05",
    title: "Donate & Share",
    description:
      "Donate books, clothes, stationery or other useful resources.",
    iconName: "Gift",
    accentClass: "from-purple-500 to-indigo-600",
    iconBgClass:
      "bg-purple-50 dark:bg-purple-950/60 border-purple-200/80 dark:border-purple-900 text-purple-600 dark:text-purple-400",
  },
  {
    id: "community-service",
    number: "06",
    title: "Community Service",
    description:
      "Promote cleanliness, water conservation, hygiene and public awareness.",
    iconName: "Users",
    accentClass: "from-cyan-500 to-blue-600",
    iconBgClass:
      "bg-cyan-50 dark:bg-cyan-950/60 border-cyan-200/80 dark:border-cyan-900 text-cyan-600 dark:text-cyan-400",
  },
  {
    id: "spread-kindness",
    number: "07",
    title: "Spread Kindness",
    description:
      "Offer emotional support, help a stranger or perform any thoughtful act.",
    iconName: "Sparkles",
    accentClass: "from-pink-500 to-rose-500",
    iconBgClass:
      "bg-pink-50 dark:bg-pink-950/60 border-pink-200/80 dark:border-pink-900 text-pink-600 dark:text-pink-400",
  },
]

export const PARTICIPATION_STEPS: ParticipationStep[] = [
  {
    step: "01",
    title: "Choose Your Good Deed",
    description:
      "Select any activity from the suggested categories or perform your own meaningful activity.",
  },
  {
    step: "02",
    title: "Take Action",
    description:
      "Complete the activity during the 48-hour campaign participation window (5–6 December 2026).",
  },
  {
    step: "03",
    title: "Capture Your Impact",
    description:
      "Write a short description of what you did and its outcome. After clicking a photo, upload it on Instagram by mentioning @gbu.nss and share its details in the Google Form.",
  },
  {
    step: "04",
    title: "Submit Your Entry",
    description:
      "Fill out the official campaign submission form before submissions close on 7 December 2026.",
  },
]

export const SUBMISSION_FIELDS: SubmissionField[] = [
  { field: "Full Name", requirement: "Required" },
  { field: "University / College", requirement: "Required" },
  { field: "Department", requirement: "Required" },
  { field: "Course & Year", requirement: "Required" },
  { field: "Email / Contact", requirement: "Required" },
  { field: "Activity Category", requirement: "Required" },
  { field: "Activity Description", requirement: "Required" },
  { field: "Date of Activity", requirement: "Required" },
  { field: "Location", requirement: "Required" },
  { field: "Photo / Video", requirement: "Optional" },
  { field: "Impact / Outcome", requirement: "Required" },
]

export const CAMPAIGN_TIMELINE: TimelineItem[] = [
  {
    date: "5 December 2026",
    activity: "Campaign Launch",
    detail:
      "Official launch on International Volunteer Day by NSS Unit 1, Gautam Buddha University.",
  },
  {
    date: "5–6 December 2026",
    activity: "Participation Window (48 Hours)",
    detail:
      "Students across all colleges and universities perform their good deed and document their impact.",
  },
  {
    date: "7 December 2026",
    activity: "Submission Closure & Verification",
    detail:
      "Google Form submissions close and entries are reviewed against the evaluation criteria.",
  },
  {
    date: "8 December 2026",
    activity: "Top 3 Recognition & Certificates",
    detail:
      "Top 3 participants are recognised and participation certificates are provided to all verified participants (subject to final approval).",
  },
]

export const RECOGNITION_TIERS: RecognitionTier[] = [
  {
    place: "1st Place",
    title: "Top Impact",
    subtitle: "Highest measurable real-world impact and community value.",
    badgeClass:
      "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800",
  },
  {
    place: "2nd Place",
    title: "Outstanding Effort",
    subtitle: "Exceptional dedication, sincerity, and hands-on service.",
    badgeClass:
      "bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700",
  },
  {
    place: "3rd Place",
    title: "Creative Initiative",
    subtitle: "Thoughtful, original approach to solving a local need.",
    badgeClass:
      "bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800",
  },
]

export const EVALUATION_CRITERIA: string[] = [
  "Real-world impact",
  "Effort and dedication",
  "Creativity and initiative",
  "Authenticity of submission",
]
