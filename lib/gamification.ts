export interface LevelDefinition {
  level: number
  name: string
  minXp: number
  badgeColor: string
}

export const LEVELS: LevelDefinition[] = [
  { level: 1, name: "Seedling", minXp: 0, badgeColor: "bg-slate-100 text-slate-700" },
  { level: 2, name: "Catalyst", minXp: 150, badgeColor: "bg-emerald-100 text-emerald-700" },
  { level: 3, name: "Pathfinder", minXp: 400, badgeColor: "bg-blue-100 text-blue-700" },
  { level: 4, name: "Vanguard", minXp: 800, badgeColor: "bg-purple-100 text-purple-700" },
  { level: 5, name: "NSS Champion", minXp: 1500, badgeColor: "bg-amber-100 text-amber-800" },
]

export interface BadgeDefinition {
  id: string
  name: string
  description: string
  icon: string
}

export const BADGE_DEFINITIONS: Record<string, BadgeDefinition> = {
  first_event: {
    id: "first_event",
    name: "First Step",
    description: "Attended your first NSS campus event",
    icon: "Sparkles",
  },
  first_task: {
    id: "first_task",
    name: "Mission Ready",
    description: "Completed your first Event Lifecycle Task",
    icon: "CheckCircle2",
  },
  century: {
    id: "century",
    name: "Century Club",
    description: "Earned 100+ Excellence Points",
    icon: "Award",
  },
  half_k: {
    id: "half_k",
    name: "500 Club",
    description: "Earned 500+ Excellence Points",
    icon: "Trophy",
  },
  pre_event_pro: {
    id: "pre_event_pro",
    name: "Pre-Event Architect",
    description: "Completed 3+ Pre-Event preparation tasks",
    icon: "Compass",
  },
  execution_star: {
    id: "execution_star",
    name: "Ground Execution Star",
    description: "Completed 3+ Event-Day execution tasks",
    icon: "Zap",
  },
  post_event_chronicler: {
    id: "post_event_chronicler",
    name: "Post-Event Chronicler",
    description: "Completed 3+ Post-Event documentation tasks",
    icon: "FileText",
  },
  perfect_100: {
    id: "perfect_100",
    name: "Perfectionist",
    description: "Scored 95+ on a 100-Point Task Rubric evaluation",
    icon: "Star",
  },
  digital_ambassador: {
    id: "digital_ambassador",
    name: "Digital Ambassador",
    description: "Verified contribution in an official NSS Digital Campaign",
    icon: "Share2",
  },
  campus_regular: {
    id: "campus_regular",
    name: "Campus Catalyst",
    description: "Checked into 5+ NSS events",
    icon: "Flame",
  },
  level_5_champion: {
    id: "level_5_champion",
    name: "NSS Champion",
    description: "Reached Level 5 (1500+ XP)",
    icon: "Crown",
  },
}

export function computeLevelFromXp(xp: number): LevelDefinition {
  let current = LEVELS[0]
  for (const lvl of LEVELS) {
    if (xp >= lvl.minXp) {
      current = lvl
    }
  }
  return current
}

export function getNextLevelProgress(xp: number) {
  const current = computeLevelFromXp(xp)
  const next = LEVELS.find((l) => l.level === current.level + 1)
  if (!next) {
    return {
      current,
      next: null,
      progressPercent: 100,
      xpToNext: 0,
    }
  }
  const span = next.minXp - current.minXp
  const gained = Math.max(0, xp - current.minXp)
  const progressPercent = Math.min(100, Math.round((gained / span) * 100))
  return {
    current,
    next,
    progressPercent,
    xpToNext: Math.max(0, next.minXp - xp),
  }
}

export function formatMonthKey(monthKey: string): string {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey
  const [year, month] = monthKey.split("-").map(Number)
  const date = new Date(year, month - 1, 1)
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" })
}
