import { activityFactors, activityLabels, goalLabels } from './nutrition'

const fallbackModels = ['gemini-flash-lite-latest', 'gemini-2.5-flash-lite']
const requestTimeoutMs = 20000

function cleanEnv(value) {
  return typeof value === 'string' ? value.trim().replace(/^["']|["']$/g, '') : ''
}

function getErrorMessage(payload, status) {
  const message = payload?.error?.message
  if (status === 401 || status === 403) {
    return 'Gemini từ chối yêu cầu. Hãy kiểm tra API key và quyền sử dụng Gemini API.'
  }
  if (status === 429) {
    return 'Gemini đang quá tải hoặc đã hết hạn mức. Vui lòng thử lại sau.'
  }
  return message || `Gemini API gặp lỗi (HTTP ${status}). Vui lòng thử lại.`
}

function noteMentionsActivity(note) {
  const text = note.toLowerCase()
  return ['tập', 'gym', 'buổi/tuần', 'buổi mỗi tuần', 'chạy bộ', 'đi bộ', 'văn phòng', 'ngồi cả ngày', 'lao động', 'đứng nhiều', 'công việc'].some((phrase) => text.includes(phrase))
}

function noteMentionsHydration(note) {
  const text = note.toLowerCase()
  return ['tập nặng', 'cường độ cao', 'thể thao', 'trời nóng', 'nóng', 'mồ hôi', 'toát', 'đổ mồ hôi'].some((phrase) => text.includes(phrase))
}

function parsePlan(payload, profile, targetWeeks, note, calorieFloor) {
  const text = payload?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || '')
    .join('')
    .trim()

  if (!text) throw new Error('AI không trả về đề xuất dinh dưỡng. Vui lòng thử lại.')

  let plan
  try {
    plan = JSON.parse(text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''))
  } catch {
    throw new Error('Kết quả AI không đúng định dạng. Vui lòng thử lại.')
  }

  const activityHasContext = noteMentionsActivity(note)
  const hydrationHasContext = noteMentionsHydration(note)
  const ranges = {
    calories: [Math.max(800, calorieFloor), 10000],
    protein: [Number(profile.currentWeight) * (profile.goal === 'maintain' ? 1.2 : 1.6), Number(profile.currentWeight) * 2.8],
    carbs: [0, 1500],
    fat: [Number(profile.currentWeight) * 0.5, Number(profile.currentWeight) * 1.5],
    fiber: [20, 100],
    waterMl: [500, 20000],
  }
  const result = {}
  for (const [field, [minimum, maximum]] of Object.entries(ranges)) {
    const value = Number(plan[field])
    if (!Number.isFinite(value) || value < minimum || value > maximum) {
      throw new Error('AI trả về thông số dinh dưỡng không hợp lệ. Vui lòng thử lại.')
    }
    result[field] = Math.round(value)
  }

  if (!Object.prototype.hasOwnProperty.call(activityFactors, plan.activityLevel)) {
    throw new Error('AI trả về mức độ vận động không hợp lệ. Vui lòng thử lại.')
  }
  result.activityLevel = activityHasContext ? plan.activityLevel : profile.activityLevel
  if (hydrationHasContext) {
    const minHydrationTarget = Number(profile.targetWaterMl) + 300
    const maxHydrationTarget = Number(profile.targetWaterMl) + 800
    if (result.waterMl < minHydrationTarget || result.waterMl > maxHydrationTarget) {
      throw new Error('Mức nước AI đề xuất chưa phù hợp với ghi chú tập luyện. Vui lòng tính lại.')
    }
  } else {
    result.waterMl = Math.round(Number(profile.targetWaterMl))
  }

  const calorieFromMacros = result.protein * 4 + result.carbs * 4 + result.fat * 9
  if (Math.abs(calorieFromMacros - result.calories) > Math.max(250, result.calories * 0.2)) {
    throw new Error('Tỷ lệ Calories và Macros AI đề xuất chưa nhất quán. Vui lòng tính lại.')
  }

  const weightDifference = Number(profile.targetWeight) - Number(profile.currentWeight)
  const updatedTdee = Math.round(Number(profile.bmr) * activityFactors[result.activityLevel])
  const maxWeeklyRate = weightDifference < 0
    ? Math.min(
      Number(profile.currentWeight) * 0.01,
      Math.max(0, ((updatedTdee - calorieFloor) * 7) / 7700),
    )
    : weightDifference > 0
      ? Math.min(Number(profile.currentWeight) * 0.006, 0.5)
      : 0
  if (weightDifference !== 0 && maxWeeklyRate <= 0) {
    throw new Error('Mức vận động AI chọn không cho phép tạo lộ trình an toàn. Hãy xem lại ghi chú hoặc chọn thời gian dài hơn.')
  }
  if (weightDifference !== 0 && targetWeeks < Math.ceil(Math.abs(weightDifference) / maxWeeklyRate)) {
    throw new Error(`Với mức vận động được chọn, cần ít nhất ${Math.ceil(Math.abs(weightDifference) / maxWeeklyRate)} tuần để giữ tốc độ an toàn.`)
  }
  if (targetWeeks > 0 && weightDifference !== 0) {
    const weeklyChange = ((result.calories - updatedTdee) * 7) / 7700
    if (weightDifference < 0 && (weeklyChange >= 0 || Math.abs(weeklyChange) > maxWeeklyRate + 0.02)) {
      throw new Error('Đề xuất Calories chưa phù hợp hướng giảm cân hoặc vượt ngưỡng an toàn. Hãy kiểm tra thời gian mục tiêu.')
    }
    if (weightDifference > 0 && (weeklyChange <= 0 || weeklyChange > maxWeeklyRate + 0.02)) {
      throw new Error('Đề xuất Calories chưa phù hợp hướng tăng cân hoặc vượt ngưỡng an toàn. Hãy kiểm tra thời gian mục tiêu.')
    }
  }

  if (typeof plan.advice !== 'string' || !plan.advice.trim()) {
    throw new Error('AI chưa cung cấp lời khuyên. Vui lòng thử lại.')
  }
  result.advice = plan.advice.trim().slice(0, 700)
  return result
}

export async function planNutrition(profile, targetWeeks, note = '') {
  const apiKey = cleanEnv(import.meta.env.VITE_GEMINI_API_KEY)
  const configuredModel = cleanEnv(import.meta.env.VITE_GEMINI_MODEL) || 'gemini-3.5-flash-lite'

  if (!apiKey) {
    throw new Error('Chưa cấu hình VITE_GEMINI_API_KEY để dùng tính năng lập mục tiêu bằng AI.')
  }

  const age = Number(profile.age)
  const height = Number(profile.height)
  const currentWeight = Number(profile.currentWeight)
  const targetWeight = Number(profile.targetWeight)
  const weeks = Math.round(Number(targetWeeks))
  const bmr = Number(profile.bmr)
  const tdee = Number(profile.tdee)
  if (![age, height, currentWeight, targetWeight, bmr, tdee].every(Number.isFinite)
    || age <= 0 || height <= 0 || currentWeight <= 0 || targetWeight <= 0 || bmr <= 0 || tdee <= 0) {
    throw new Error('Hãy hoàn thiện giới tính, tuổi, chiều cao và cân nặng trong tab Hồ sơ trước khi tính bằng AI.')
  }

  const weightDifference = targetWeight - currentWeight
  const calorieFloor = Math.max(bmr, profile.gender === 'male' ? 1500 : 1200)
  const targetWaterMl = Number(profile.targetWaterMl)
  if (!Number.isFinite(targetWaterMl) || targetWaterMl <= 0) {
    throw new Error('Hãy nhập mục tiêu nước uống mỗi ngày trong tab Mục tiêu.')
  }
  if (!Object.prototype.hasOwnProperty.call(activityFactors, profile.activityLevel)) {
    throw new Error('Hãy chọn mức độ vận động trong tab Mục tiêu.')
  }
  if (!Object.prototype.hasOwnProperty.call(goalLabels, profile.goal)) {
    throw new Error('Hãy chọn hướng đi dinh dưỡng trong tab Mục tiêu.')
  }
  if (weightDifference !== 0 && weeks <= 0) {
    throw new Error('Hãy chọn số tuần dự tính trước khi yêu cầu AI lập mục tiêu.')
  }

  const systemPrompt = [
    'Bạn là chuyên gia dinh dưỡng thể hình. Cá nhân hóa mục tiêu dinh dưỡng theo dữ liệu người dùng, ưu tiên an toàn sức khỏe và tiến độ thực tế.',
    'Dùng đúng công thức Calories = TDEE + ((targetWeight - currentWeight) / targetWeeks * 7.700) / 7 để ước tính theo thời gian yêu cầu. Với giảm cân, không cho Calories thấp hơn sàn đã cung cấp và không vượt 1% cân nặng/tuần. Với tăng cân, không vượt 0,6% cân nặng/tuần hoặc 0,5 kg/tuần.',
    'Chọn protein phù hợp theo cân nặng và mục tiêu giữ cơ/tăng cơ; phân bổ phần năng lượng còn lại hợp lý cho carbs và fat. Khuyến nghị fiber khoảng 14 g/1.000 kcal, tối thiểu 20 g/ngày.',
    'Chỉ thay activityLevel nếu ghi chú nêu lịch tập hoặc tính chất công việc; nếu không, giữ nguyên activityLevel hiện tại. Nếu thay mức vận động, tính lại TDEE từ BMR theo hệ số: low 1.2, light 1.375, moderate 1.55, active 1.725.',
    'Mặc định phải giữ waterMl đúng bằng mục tiêu nước người dùng đã nhập. Chỉ khi ghi chú nêu tập nặng, thể thao cường độ cao, trời nóng hoặc ra nhiều mồ hôi, mới cộng thêm từ 300 đến 800 ml tùy mức độ.',
    'Trả về duy nhất JSON hợp lệ, không markdown, với đủ khóa: {"calories":0,"protein":0,"carbs":0,"fat":0,"fiber":0,"activityLevel":"moderate","waterMl":0,"advice":"2–3 câu tiếng Việt ngắn gọn"}. activityLevel phải là một trong low, light, moderate, active.',
    'Tất cả chỉ số phải là số dương, không kèm đơn vị. advice phải giải thích ngắn gọn cách chia tỷ lệ và nêu một lưu ý thiết thực để theo kịp lộ trình.',
  ].join(' ')
  const userPrompt = [
    `Giới tính: ${profile.gender === 'male' ? 'Nam' : 'Nữ'}`,
    `Tuổi: ${age}`,
    `Chiều cao: ${height} cm`,
    `Cân nặng hiện tại: ${currentWeight} kg`,
    `Cân nặng mục tiêu: ${targetWeight} kg`,
    `Mức độ vận động hiện tại: ${activityLabels[profile.activityLevel] || profile.activityLevel}`,
    `Hướng đi: ${goalLabels[profile.goal] || profile.goal}`,
    `Số tuần dự tính: ${weightDifference === 0 ? 'Duy trì, không áp dụng' : weeks}`,
    `BMR: ${bmr} kcal/ngày`,
    `TDEE hiện tại: ${tdee} kcal/ngày`,
    `Mục tiêu nước người dùng đã nhập: ${targetWaterMl} ml/ngày`,
    `Calories sàn an toàn: ${Math.round(calorieFloor)} kcal/ngày`,
    `Ghi chú thêm: ${note.trim().slice(0, 1000) || 'Không có'}`,
  ].join('\n')
  const models = [...new Set([configuredModel, ...fallbackModels])]

  for (let index = 0; index < models.length; index += 1) {
    const model = models[index]
    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => controller.abort(), requestTimeoutMs)
    let response
    try {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
          }),
          signal: controller.signal,
        },
      )
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error('Gemini phản hồi quá lâu. Vui lòng kiểm tra kết nối và thử lại.')
      }
      throw new Error(`Không thể kết nối Gemini: ${error.message}`)
    } finally {
      window.clearTimeout(timeoutId)
    }

    if (response.status === 404 && index < models.length - 1) continue

    let payload
    try {
      payload = await response.json()
    } catch {
      throw new Error(`Gemini trả về phản hồi không hợp lệ (HTTP ${response.status}).`)
    }

    if (!response.ok) throw new Error(getErrorMessage(payload, response.status))
    return parsePlan(payload, profile, weeks, note, calorieFloor)
  }

  throw new Error('Không tìm thấy model Gemini khả dụng. Hãy kiểm tra cấu hình model API.')
}
