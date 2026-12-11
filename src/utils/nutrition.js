export const activityFactors = {
  low: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
}

export const activityLabels = {
  low: 'Ít vận động',
  light: 'Nhẹ',
  moderate: 'Vừa',
  active: 'Năng động',
}

export const goalLabels = {
  lose: 'Giảm mỡ',
  maintain: 'Giữ cân',
  gain: 'Tăng cơ',
}

export function calculateNutrition(profile) {
  const age = Number(profile.age)
  const height = Number(profile.height)
  const weight = Number(profile.currentWeight)
  const factor = activityFactors[profile.activityLevel]

  if (!age || !height || !weight || !factor || !profile.gender) return null

  const bmr = profile.gender === 'male'
    ? 10 * weight + 6.25 * height - 5 * age + 5
    : 10 * weight + 6.25 * height - 5 * age - 161
  const tdee = Math.round(bmr * factor)
  const targetCalories = Math.round(
    tdee + (profile.goal === 'lose' ? -400 : profile.goal === 'gain' ? 300 : 0),
  )
  const targetProtein = Math.round(weight * 2)
  const targetFat = Math.round((targetCalories * 0.25) / 9)
  const targetCarbs = Math.max(0, Math.round((targetCalories - targetProtein * 4 - targetFat * 9) / 4))

  return { bmr: Math.round(bmr), tdee, targetCalories, targetProtein, targetCarbs, targetFat }
}

export function dateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getWeightSuggestion(weightLogs, goal) {
  const weights = weightLogs
    .map((log) => ({ ...log, timestamp: new Date(`${log.date}T00:00:00`).getTime() }))
    .filter((log) => Number.isFinite(log.timestamp) && Number(log.weight) > 0)
    .sort((a, b) => a.timestamp - b.timestamp)
  if (weights.length < 2) return null

  const newestDate = weights[weights.length - 1].timestamp
  const recentWindowStart = newestDate - 6 * 24 * 60 * 60 * 1000
  const previousWindowEnd = recentWindowStart - 24 * 60 * 60 * 1000
  const previousWindowStart = previousWindowEnd - 6 * 24 * 60 * 60 * 1000
  const recent = weights.filter((log) => log.timestamp >= recentWindowStart)
  const previous = weights.filter(
    (log) => log.timestamp >= previousWindowStart && log.timestamp <= previousWindowEnd,
  )

  if (!recent.length || !previous.length) return null
  const average = (logs) => logs.reduce((sum, log) => sum + Number(log.weight), 0) / logs.length
  const change = average(recent) - average(previous)

  if (goal === 'lose' && change >= -0.1) {
    return 'Cân nặng chưa giảm rõ rệt trong 14 ngày. Bạn có thể thử giảm mục tiêu thêm 150 kcal/ngày và theo dõi tiếp.'
  }
  if (goal === 'gain' && change <= 0.1) {
    return 'Cân nặng chưa tăng rõ rệt trong 14 ngày. Bạn có thể thử tăng mục tiêu thêm 150 kcal/ngày và theo dõi tiếp.'
  }
  return null
}
