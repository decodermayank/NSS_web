import type { Metadata } from "next"
import Link from "next/link"
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Gift,
  Globe,
  HeartHandshake,
  Image as ImageIcon,
  Info,
  Instagram,
  Medal,
  PawPrint,
  ShieldCheck,
  Sparkles,
  Sprout,
  Trophy,
  Users,
} from "lucide-react"
import PublicNavbar from "@/components/public-navbar"
import Footer from "@/components/footer"
import {
  CAMPAIGN_ACTIVITIES,
  CAMPAIGN_TIMELINE,
  EVALUATION_CRITERIA,
  ONE_GOOD_DEED_CONFIG,
  PARTICIPATION_STEPS,
  RECOGNITION_TIERS,
  type CampaignActivity,
} from "@/lib/campaigns/one-good-deed"

export const metadata: Metadata = {
  title: "One Good Deed — 24 Hours of Change | NSS Unit 1, GBU",
  description:
    "Join NSS Unit 1, Gautam Buddha University for International Volunteer Day 2026 (5–6 December). Small Actions. Real Impact. Open to students from all colleges and universities.",
  openGraph: {
    title: "One Good Deed — 24 Hours of Change | NSS Unit 1, GBU",
    description:
      "International Volunteer Day 2026 campaign by NSS Unit 1, Gautam Buddha University. Perform one meaningful good deed during 5–6 December 2026.",
    type: "website",
  },
}

function ActivityIcon({ name }: { name: CampaignActivity["iconName"] }) {
  switch (name) {
    case "HeartHandshake":
      return <HeartHandshake className="w-5 h-5" />
    case "PawPrint":
      return <PawPrint className="w-5 h-5" />
    case "Sprout":
      return <Sprout className="w-5 h-5" />
    case "BookOpen":
      return <BookOpen className="w-5 h-5" />
    case "Gift":
      return <Gift className="w-5 h-5" />
    case "Users":
      return <Users className="w-5 h-5" />
    case "Sparkles":
      return <Sparkles className="w-5 h-5" />
  }
}

export default function OneGoodDeedPage() {
  const hasFormUrl = ONE_GOOD_DEED_CONFIG.googleFormUrl.length > 0
  const { postCampaign } = ONE_GOOD_DEED_CONFIG

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50/70 via-white to-slate-50/70 dark:from-background dark:via-background dark:to-muted/20 text-foreground flex flex-col scroll-smooth">
      <PublicNavbar />

      {/* Hero Section (clean full-screen cover; About appears on scroll) */}
      <section className="relative overflow-hidden min-h-[calc(100svh-4rem)] sm:min-h-[calc(100svh-5rem)] flex items-center py-6 sm:py-10 px-4 bg-gradient-to-b from-blue-50/80 via-white to-slate-50/70 dark:from-blue-950/30 dark:via-background dark:to-background border-b border-slate-200/80 dark:border-border/60">
        <div className="absolute inset-0 opacity-25 bg-[radial-gradient(#94a3b8_1px,transparent_1px)] dark:bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />
        <div className="absolute -top-24 -left-24 w-80 h-80 bg-blue-500/10 blur-[100px] rounded-full pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-80 h-80 bg-amber-500/10 blur-[100px] rounded-full pointer-events-none" />

        <div className="max-w-6xl mx-auto relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
          {/* Left: Title, Copy, Facts, CTAs */}
          <div className="lg:col-span-6 text-center lg:text-left space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100/80 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200 text-[11px] sm:text-xs font-bold tracking-wider uppercase">
              <Sparkles className="w-3.5 h-3.5 text-primary shrink-0" />
              <span>{ONE_GOOD_DEED_CONFIG.occasion}</span>
            </div>

            <div className="space-y-1.5">
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-slate-900 dark:text-white leading-[1.02]">
                {ONE_GOOD_DEED_CONFIG.title}
              </h1>
              <p className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-primary tracking-tight">
                {ONE_GOOD_DEED_CONFIG.subtitle}
              </p>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 font-medium pt-0.5">
                {ONE_GOOD_DEED_CONFIG.tagline} — Organised by{" "}
                <span className="text-slate-900 dark:text-white font-semibold">
                  {ONE_GOOD_DEED_CONFIG.organisedBy}
                </span>
              </p>
            </div>

            {/* Compact Key Facts */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-card border border-slate-200 dark:border-border text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-2xs">
                <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>5 Dec 2026</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-card border border-slate-200 dark:border-border text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-2xs">
                <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>5–6 Dec (48 Hrs)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-card border border-slate-200 dark:border-border text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-2xs">
                <Globe className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>All Colleges &amp; Universities</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200 shadow-2xs">
                <Award className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Certificate for All Participants</span>
              </span>
            </div>

            {/* Hero CTAs */}
            <div className="flex items-center justify-center lg:justify-start gap-2.5 pt-1">
              <a
                href="#submit-entry"
                className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold text-xs sm:text-sm shadow-md shadow-primary/25 hover:bg-primary/90 hover:scale-[1.02] active:scale-95 transition-all"
              >
                <span>Participate Now</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#activities"
                className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-3 rounded-xl bg-white dark:bg-card border border-slate-200 dark:border-border text-slate-800 dark:text-slate-200 font-bold text-xs sm:text-sm hover:bg-slate-50 dark:hover:bg-muted hover:border-primary transition-all shadow-xs"
              >
                <span>Explore Activities</span>
              </a>
            </div>
          </div>

          {/* Right: Campaign Hero Photo Card */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl sm:rounded-3xl overflow-hidden border border-slate-200/90 dark:border-border shadow-lg bg-white dark:bg-card">
              <img
                src="/campaigns/one-good-deed-hero.jpg"
                alt="NSS volunteers planting a sapling together during community service"
                className="w-full aspect-16/10 object-cover object-center"
              />
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 flex-1 w-full space-y-8 sm:space-y-10">
        {/* About the Campaign + 48-Hour Window Explanation */}
        <section id="about" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
          <div className="lg:col-span-7 bg-white dark:bg-card rounded-2xl p-5 sm:p-6 border border-slate-200/90 dark:border-border shadow-xs space-y-3.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-xs font-semibold">
              About the Campaign
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              A Small Act of Kindness Creates Meaningful Change
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              The objective of <strong className="text-slate-900 dark:text-white">One Good Deed</strong> is to motivate students to practice small, meaningful acts of social service in everyday life. A good deed does not require a large event, money, or special resources—teaching a child, helping someone in need, watering plants, or keeping your surroundings clean all count.
            </p>
            <div className="p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/70">
              <p className="text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200">
                Core Message: &ldquo;{ONE_GOOD_DEED_CONFIG.coreMessage}&rdquo;
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 relative overflow-hidden bg-white dark:bg-card rounded-2xl p-5 sm:p-6 border border-slate-200/90 dark:border-border shadow-xs flex flex-col justify-between space-y-3.5">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-600 to-indigo-600" />
            <div>
              <div className="flex items-center gap-3 mb-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-900 text-primary flex items-center justify-center shrink-0">
                  <Info className="w-5 h-5" />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                  48-Hour Participation Window Explained
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                While the campaign theme is titled <strong className="text-slate-900 dark:text-white">&ldquo;24 Hours of Change&rdquo;</strong> to symbolize dedicating a full day&apos;s spirit to service, we have kept the official participation window open for <strong className="text-slate-900 dark:text-white">48 hours (5–6 December 2026)</strong> so students across all colleges and universities have ample time to act and submit.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 dark:border-border/60 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2">
              <span>Organised by NSS Unit 1, GBU</span>
              <span className="font-semibold text-primary">Open to All Students</span>
            </div>
          </div>
        </section>

        {/* Choose Your Good Deed — 7 Activity Cards */}
        <section id="activities" className="scroll-mt-24 space-y-5 sm:space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-xs font-semibold">
              Choose Your Good Deed
            </div>
            <h2 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              7 Ways You Can Make an Impact
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Pick any category below—or perform your own meaningful act of service.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-3.5 sm:gap-4">
            {CAMPAIGN_ACTIVITIES.map((activity) => (
              <article
                key={activity.id}
                className="group relative w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.75rem)] bg-white dark:bg-card rounded-2xl p-4 sm:p-5 border border-slate-200/90 dark:border-border shadow-xs hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5 overflow-hidden"
              >
                <div
                  className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${activity.accentClass}`}
                />
                <div className="flex items-center justify-between gap-2.5 mb-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${activity.iconBgClass}`}
                    >
                      <ActivityIcon name={activity.iconName} />
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                      {activity.title}
                    </h3>
                  </div>
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300 shrink-0">
                    {activity.number}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {activity.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* How to Participate — 4-Step Process */}
        <section id="how-to-participate" className="scroll-mt-24 space-y-5 sm:space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-xs font-semibold">
              How to Participate
            </div>
            <h2 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Choose · Act · Capture · Submit
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {PARTICIPATION_STEPS.map((item) => (
              <article
                key={item.step}
                className="group relative overflow-hidden bg-white dark:bg-card rounded-2xl p-4 sm:p-5 border border-slate-200/90 dark:border-border shadow-xs hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5"
              >
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-600 to-indigo-600" />
                <div className="flex items-center gap-3 mb-2.5">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-900 text-primary font-mono text-xs font-bold shrink-0 group-hover:scale-105 transition-transform">
                    {item.step}
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                    {item.title}
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Submission Details & Google Form Integration */}
        <section
          id="submit-entry"
          className="scroll-mt-24 bg-white dark:bg-card rounded-2xl p-5 sm:p-7 border border-slate-200/90 dark:border-border shadow-sm space-y-5"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200/80 dark:border-border/60">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-xs font-semibold">
                Official Submission
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Your Good Deed Matters
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                Submit your activity details through the official Google Form during or right after completing your deed (closes 7 December 2026).
              </p>
            </div>

            <div className="shrink-0">
              {hasFormUrl ? (
                <a
                  href={ONE_GOOD_DEED_CONFIG.googleFormUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-primary text-primary-foreground font-bold text-sm sm:text-base shadow-md shadow-primary/20 hover:bg-primary/90 hover:scale-[1.02] active:scale-95 transition-all"
                >
                  <span>Open Google Submission Form</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : (
                <div className="inline-flex flex-col items-start sm:items-end gap-1">
                  <span
                    aria-disabled="true"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-slate-100 dark:bg-muted text-slate-500 dark:text-slate-400 font-bold text-sm border border-slate-200 dark:border-border cursor-not-allowed"
                  >
                    <span>Google Form Link Coming Soon</span>
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Form link will be activated for 5–6 December 2026
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Instagram Share Callout */}
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-pink-50/70 dark:bg-pink-950/25 border border-pink-200/80 dark:border-pink-900/60">
            <img src="/uploads/Instagram.webp" alt="Instagram" className="w-5 h-5 rounded-md object-cover shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-bold text-pink-950 dark:text-pink-200">
                Share on Instagram &amp; Mention @gbu.nss
              </p>
              <p className="text-xs sm:text-sm text-pink-900/90 dark:text-pink-300/90 leading-relaxed">
                After clicking a photo of your good deed, upload it on Instagram by mentioning{" "}
                <a
                  href="https://www.instagram.com/gbu.nss/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold underline decoration-pink-400 underline-offset-2 hover:text-pink-700 dark:hover:text-pink-200"
                >
                  @gbu.nss
                </a>

              </p>
            </div>
          </div>

          {/* Privacy & Zero-Cost Note */}
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/70">
            <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-xs sm:text-sm font-bold text-emerald-950 dark:text-emerald-200">
                Privacy &amp; Inclusivity Guidelines
              </p>
              <p className="text-xs sm:text-sm text-emerald-900/90 dark:text-emerald-300/90 leading-relaxed">
                {ONE_GOOD_DEED_CONFIG.privacyNote}
              </p>
            </div>
          </div>
        </section>

        {/* Campaign Timeline */}
        <section id="timeline" className="scroll-mt-24 space-y-5 sm:space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-xs font-semibold">
              Schedule
            </div>
            <h2 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Campaign Timeline
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {CAMPAIGN_TIMELINE.map((item, idx) => (
              <article
                key={item.date}
                className="group relative overflow-hidden bg-white dark:bg-card rounded-2xl p-4 sm:p-5 border border-slate-200/90 dark:border-border shadow-xs hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5"
              >
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-600 to-cyan-500" />
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-900 text-primary flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-primary uppercase tracking-wide">
                        {item.date}
                      </p>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                        {item.activity}
                      </h3>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300 shrink-0">
                    0{idx + 1}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.detail}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Recognition & Awards */}
        <section id="recognition" className="scroll-mt-24 space-y-5 sm:space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300 text-xs font-semibold">
              Recognition &amp; Awards
            </div>
            <h2 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Your Good Deed Deserves Recognition
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Every verified participant receives an official participation certificate, and the Top 3 participants will be recognised on{" "}
              <strong className="text-slate-900 dark:text-white">
                {ONE_GOOD_DEED_CONFIG.recognitionDate}
              </strong>
              ,{" "}
              <span className="underline decoration-amber-500/70 underline-offset-4">
                {ONE_GOOD_DEED_CONFIG.recognitionStatus.toLowerCase()}
              </span>
              .
            </p>
          </div>

          {/* Certificate for All Highlight Card */}
          <div className="relative overflow-hidden bg-white dark:bg-card rounded-2xl p-4 sm:p-5 border border-emerald-200/90 dark:border-emerald-900/70 shadow-xs">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-500" />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-900 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                    Certificate for All Participants
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                    Every student who completes a good deed and submits a valid entry will receive an official e-certificate from NSS Unit 1, GBU.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center self-start sm:self-center px-3 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold shrink-0">
                Verified Entries
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
            {RECOGNITION_TIERS.map((tier, index) => {
              const accentBar =
                index === 0
                  ? "from-amber-400 to-orange-500"
                  : index === 1
                    ? "from-slate-400 to-slate-500"
                    : "from-orange-400 to-amber-600"
              const iconBox =
                index === 0
                  ? "bg-amber-50 dark:bg-amber-950/60 border-amber-200/80 dark:border-amber-900 text-amber-600 dark:text-amber-400"
                  : index === 1
                    ? "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                    : "bg-orange-50 dark:bg-orange-950/60 border-orange-200/80 dark:border-orange-900 text-orange-600 dark:text-orange-400"

              return (
                <article
                  key={tier.place}
                  className="group relative overflow-hidden bg-white dark:bg-card rounded-2xl p-4 sm:p-5 border border-slate-200/90 dark:border-border shadow-xs hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5"
                >
                  <div
                    className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${accentBar}`}
                  />
                  <div className="flex items-center justify-between gap-2.5 mb-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${iconBox}`}
                      >
                        {index === 0 ? (
                          <Trophy className="w-4 h-4" />
                        ) : (
                          <Medal className="w-4 h-4" />
                        )}
                      </div>
                      <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                        {tier.title}
                      </h3>
                    </div>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-[11px] font-bold border shrink-0 ${tier.badgeClass}`}
                    >
                      {tier.place}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {tier.subtitle}
                  </p>
                </article>
              )
            })}
          </div>

          {/* Evaluation Criteria */}
          <div className="bg-slate-50 dark:bg-muted/30 rounded-2xl p-5 sm:p-6 border border-slate-200/80 dark:border-border/60">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white mb-3">
              Evaluation Criteria
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {EVALUATION_CRITERIA.map((criterion) => (
                <div
                  key={criterion}
                  className="flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-card px-3.5 py-2.5 rounded-xl border border-slate-200/80 dark:border-border/60"
                >
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                  <span>{criterion}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Post-Campaign Impact & Gallery (Configurable) */}
        <section id="impact-gallery" className="scroll-mt-24 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-xs font-semibold">
                Post-Campaign Highlights
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Impact Report &amp; Photo Gallery
              </h2>
            </div>
            <Link
              href="/gallery"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-primary hover:underline"
            >
              <span>Browse NSS Main Gallery</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {postCampaign.isPublished &&
            (postCampaign.impactStats.length > 0 || postCampaign.gallery.length > 0) ? (
            <div className="space-y-6">
              {postCampaign.impactStats.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {postCampaign.impactStats.map((stat) => (
                    <div
                      key={stat.label}
                      className="bg-white dark:bg-card rounded-2xl p-5 border border-slate-200/90 dark:border-border text-center space-y-1"
                    >
                      <div className="text-2xl sm:text-3xl font-extrabold text-primary">
                        {stat.value}
                      </div>
                      <div className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400">
                        {stat.label}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {postCampaign.gallery.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {postCampaign.gallery.map((photo) => (
                    <div
                      key={photo.title}
                      className="bg-white dark:bg-card rounded-2xl overflow-hidden border border-slate-200/90 dark:border-border"
                    >
                      <img
                        src={photo.imageUrl}
                        alt={photo.title}
                        className="w-full aspect-4/3 object-cover"
                      />
                      <div className="p-4">
                        <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                          {photo.title}
                        </h3>
                        {photo.caption && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {photo.caption}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-slate-50 dark:bg-muted/20 border border-slate-200/80 dark:border-border/60 rounded-2xl p-8 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
                <ImageIcon className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                Campaign Impact &amp; Gallery Coming After 8 December 2026
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
                Verified participation highlights, impact statistics, and submitted moments will be published here once the campaign concludes and entries are reviewed.
              </p>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  )
}
