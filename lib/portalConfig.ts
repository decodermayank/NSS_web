import PortalConfig, { type IPortalConfig } from "@/models/PortalConfig"

export const DEFAULT_PORTAL_CONFIG = {
  key: "default",
  rubricWeights: {
    completion: 30,
    timeliness: 20,
    quality: 25,
    initiative: 15,
    teamwork: 10,
  },
  antiMonopoly: {
    maxActiveTasksPerVolunteer: 3,
    highValueCooldownDays: 7,
  },
  leaderboard: {
    publicVisible: true,
  },
  monthlyAwardWeights: {
    taskQuality: 30,
    timeliness: 20,
    events: 15,
    leadership: 15,
    social: 10,
    initiative: 10,
  },
}

export async function getPortalConfig(): Promise<IPortalConfig> {
  let config = await PortalConfig.findOne({ key: "default" })
  if (!config) {
    config = await PortalConfig.create(DEFAULT_PORTAL_CONFIG)
  }
  return config
}
