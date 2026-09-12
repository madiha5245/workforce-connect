import type { Job, WorkerProfile } from '@/types'

export interface WorkerJobMatchResult {
  totalScore: number
  skillScore: number
  experienceScore: number
  reputationScore: number
  locationScore: number
  matchedSkills: string[]
  missingSkills: string[]
  explanation: string[]
}

const SKILL_WEIGHT = 0.4
const EXPERIENCE_WEIGHT = 0.25
const REPUTATION_WEIGHT = 0.2
const LOCATION_WEIGHT = 0.15

function normalizeText(value: string | null | undefined): string {
  return (value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_\-]+/g, ' ')
    .replace(/[.,/()]/g, '')
}

function normalizeSkill(value: string | null | undefined): string {
  return normalizeText(value)
}

function clamp(value: number, min = 0, max = 1): number {
  return Math.min(Math.max(value, min), max)
}

export function calculateWorkerJobMatch(
  worker: Partial<WorkerProfile> | null | undefined,
  job: Partial<Job> | null | undefined
): WorkerJobMatchResult {
  const normalizedWorkerSkills = (worker?.skills || []).map(normalizeSkill).filter(Boolean)
  const normalizedRequiredSkills = (job?.required_skills || []).map(normalizeSkill).filter(Boolean)

  const matchedSkills = normalizedRequiredSkills.filter((skill) =>
    normalizedWorkerSkills.includes(skill)
  )

  const missingSkills = normalizedRequiredSkills.filter(
    (skill) => !normalizedWorkerSkills.includes(skill)
  )

  const hasRequiredSkills = normalizedRequiredSkills.length > 0

  const skillScore = hasRequiredSkills
    ? clamp(matchedSkills.length / normalizedRequiredSkills.length)
    : 1

  const requiredExperience = Number(job?.min_experience_years ?? 0)
  const workerExperience = Number(worker?.years_of_experience ?? 0)

  let experienceScore = 1

  if (requiredExperience > 0) {
    if (workerExperience >= requiredExperience) {
      experienceScore = 1
    } else if (workerExperience <= 0) {
      experienceScore = 0
    } else {
      experienceScore = clamp(workerExperience / requiredExperience)
    }
  }

  const workerRating = Number(worker?.rating ?? 0)
  const reputationScore = clamp(workerRating / 5)

  const workerLocation = normalizeText(worker?.location)
  const jobLocation = normalizeText(job?.location)

  let locationScore = 1

  if (workerLocation && jobLocation) {
    if (workerLocation === jobLocation) {
      locationScore = 1
    } else if (
      workerLocation.includes(jobLocation) ||
      jobLocation.includes(workerLocation)
    ) {
      locationScore = 0.75
    } else {
      locationScore = 0
    }
  } else if (!workerLocation && !jobLocation) {
    locationScore = 1
  } else if (!workerLocation || !jobLocation) {
    locationScore = 0.5
  }

  const totalScore = Math.round(
    (skillScore * SKILL_WEIGHT +
      experienceScore * EXPERIENCE_WEIGHT +
      reputationScore * REPUTATION_WEIGHT +
      locationScore * LOCATION_WEIGHT) *
      100
  )

  const explanation = [
    normalizedRequiredSkills.length > 0
      ? `✓ ${matchedSkills.length}/${normalizedRequiredSkills.length} required skills`
      : '✓ No required skills specified',
    requiredExperience > 0
      ? workerExperience >= requiredExperience
        ? '✓ Experience requirement met'
        : `⚠ Experience below requirement (${workerExperience} / ${requiredExperience} years)`
      : '✓ Experience requirement not specified',
    workerRating > 0
      ? `✓ ${workerRating.toFixed(1)}★ reputation`
      : '⚠ No ratings yet',
    workerLocation && jobLocation
      ? locationScore === 1
        ? '✓ Location matches'
        : locationScore > 0
          ? '⚠ Location partially matches'
          : '✗ Location differs'
      : '⚠ Location not available',
  ]

  return {
    totalScore,
    skillScore: Math.round(skillScore * 100),
    experienceScore: Math.round(experienceScore * 100),
    reputationScore: Math.round(reputationScore * 100),
    locationScore: Math.round(locationScore * 100),
    matchedSkills: matchedSkills.map((skill) => skill),
    missingSkills: missingSkills.map((skill) => skill),
    explanation,
  }
}

export function buildMatchProfile(worker: Partial<WorkerProfile> | null | undefined, job: Partial<Job> | null | undefined) {
  return calculateWorkerJobMatch(worker, job)
}
