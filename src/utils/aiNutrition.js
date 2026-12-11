const fallbackModels = ['gemini-flash-lite-latest', 'gemini-2.5-flash-lite']
const requestTimeoutMs = 20000

function cleanEnv(value) {
  return typeof value === 'string' ? value.trim().replace(/^["']|["']$/g, '') : ''
}

function parseNutritionResult(payload) {
  const text = payload.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || '')
    .join('')
    .trim()

  if (!text) {
    throw new Error('AI không trả về kết quả dinh dưỡng. Hãy thử mô tả món ăn cụ thể hơn.')
  }

  const jsonText = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  let result
  try {
    result = JSON.parse(jsonText)
  } catch {
    throw new Error('Kết quả AI không đúng định dạng. Vui lòng thử lại.')
  }

  if (!result || typeof result.name !== 'string' || !result.name.trim()) {
    throw new Error('AI chưa nhận diện được tên món ăn. Vui lòng mô tả lại món ăn.')
  }

  const nutrition = {}
  for (const field of ['calories', 'protein', 'carbs', 'fat']) {
    const value = Number(result[field])
    if (!Number.isFinite(value) || value < 0) {
      throw new Error('AI trả về chỉ số dinh dưỡng không hợp lệ. Vui lòng thử lại.')
    }
    nutrition[field] = Math.round(value)
  }
  const fiber = Number(result.fiber ?? 0)
  if (!Number.isFinite(fiber) || fiber < 0) {
    throw new Error('AI trả về chỉ số dinh dưỡng không hợp lệ. Vui lòng thử lại.')
  }
  nutrition.fiber = Math.round(fiber)

  return { name: result.name.trim(), ...nutrition }
}

function getErrorMessage(payload, status) {
  const message = payload.error?.message
  if (status === 401 || status === 403) {
    return 'Gemini từ chối yêu cầu. Hãy kiểm tra API key và quyền sử dụng Gemini API.'
  }
  if (status === 429) {
    return 'Gemini đang quá tải hoặc đã hết hạn mức. Vui lòng thử lại sau.'
  }
  return message || `Gemini API gặp lỗi (HTTP ${status}). Vui lòng thử lại.`
}

export async function estimateNutrition(description) {
  const apiKey = cleanEnv(import.meta.env.VITE_GEMINI_API_KEY)
  const configuredModel = cleanEnv(import.meta.env.VITE_GEMINI_MODEL) || 'gemini-3.5-flash-lite'

  if (!apiKey) {
    throw new Error('Chưa cấu hình VITE_GEMINI_API_KEY để dùng tính năng phân tích AI.')
  }
  if (!description.trim()) {
    throw new Error('Hãy nhập mô tả món ăn trước khi phân tích.')
  }

  const models = [...new Set([configuredModel, ...fallbackModels])]
  const prompt = [
    'Bạn là chuyên gia ước tính dinh dưỡng món ăn tại Việt Nam.',
    'Ước tính dinh dưỡng cho đúng khẩu phần và món ăn được mô tả; dùng số liệu trung bình phổ biến.',
    'Trả về duy nhất một đối tượng JSON hợp lệ, không markdown, không giải thích, theo đúng cấu trúc:',
    '{"name":"Tên món gọn gàng","calories":0,"protein":0,"carbs":0,"fat":0,"fiber":0}',
    'name là chuỗi tiếng Việt ngắn gọn; calories tính bằng kcal; protein, carbs, fat và fiber tính bằng gram.',
    'Năm chỉ số phải là số không âm, không kèm đơn vị.',
  ].join(' ')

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
            systemInstruction: { parts: [{ text: prompt }] },
            contents: [{ role: 'user', parts: [{ text: description.trim() }] }],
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
    return parseNutritionResult(payload)
  }

  throw new Error('Không tìm thấy model Gemini khả dụng. Hãy kiểm tra cấu hình model API.')
}
