import { useState } from 'react'
import { HelpCircle, LoaderCircle, Save, Sparkles, Target, User } from 'lucide-react'
import { activityLabels, calculateNutrition, goalLabels } from '../utils/nutrition'
import { planNutrition } from '../utils/aiGoalPlanner'
import { playAiDone, playClick, playError, playSuccess } from '../utils/sound'
import WeekWheelPicker from './WeekWheelPicker'

const emptyProfile = {
  gender: 'female',
  age: '',
  height: '',
  currentWeight: '',
  targetWeight: '',
  activityLevel: 'moderate',
  goal: 'lose',
  targetCalories: '',
  targetProtein: '',
  targetCarbs: '',
  targetFat: '',
  targetFiber: '',
  targetWaterMl: '',
  targetWeeks: '',
  paceMode: 'custom',
}

const numericFields = [
  ['targetCalories', 'Calo mỗi ngày', 'kcal'],
  ['targetProtein', 'Protein', 'g'],
  ['targetCarbs', 'Carbohydrate', 'g'],
  ['targetFat', 'Chất béo', 'g'],
  ['targetFiber', 'Chất xơ', 'g'],
]

function positiveNumber(value, fallback) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function nonNegativeNumber(value, fallback) {
  if (typeof value === 'string' && !value.trim()) return fallback
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback
}

function initialProfileValues(profile) {
  const values = { ...emptyProfile, ...profile }
  const weight = Number(values.currentWeight)
  if (!(Number(values.targetWeight) > 0) && weight > 0) values.targetWeight = weight
  if (!(Number(values.targetWaterMl) > 0) && weight > 0) {
    values.targetWaterMl = Math.round(weight * 35)
  }
  if (!(Number(values.targetFiber) > 0)) {
    const calculation = calculateNutrition(values)
    const calories = Number(values.targetCalories) || calculation?.targetCalories || 0
    if (calories > 0) values.targetFiber = Math.max(20, Math.round((calories / 1000) * 14))
  }
  if (!(Number(values.targetWeeks) > 0)) {
    const calculation = calculateNutrition(values)
    if (calculation) {
      const difference = Number(values.targetWeight) > 0 && weight > 0
        ? Number(values.targetWeight) - weight
        : 0
      if (difference && !(Number(values.targetCalories) > 0)) {
        values.targetWeeks = getSustainableWeeks(values.currentWeight, values.targetWeight)
        const calories = getCaloriesForWeeks(calculation.tdee, difference, values.targetWeeks)
        Object.assign(values, { targetCalories: calories, ...getMacrosForCalories(calories, Number(values.currentWeight)) })
        values.paceMode = 'slow'
      } else {
        values.targetWeeks = getTargetWeeks(
          values.currentWeight,
          values.targetWeight,
          Number(values.targetCalories) || calculation.targetCalories,
          calculation.tdee,
        )
      }
    }
  }
  if (!['slow', 'standard', 'fast', 'custom'].includes(values.paceMode)) values.paceMode = 'custom'
  return values
}

function formatNumber(value) {
  return Math.round(value).toLocaleString('vi-VN')
}

function formatDate(date) {
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function getTargetWeeks(currentWeight, targetWeight, targetCalories, tdee) {
  if (!(Number(currentWeight) > 0) || !(Number(targetWeight) > 0)) return ''
  const difference = Number(targetWeight) - Number(currentWeight)
  const weeklyRate = ((Number(targetCalories) - tdee) * 7) / 7700
  if (!difference || !Number.isFinite(weeklyRate) || difference * weeklyRate <= 0 || Math.abs(weeklyRate) < 0.05) {
    return ''
  }
  return Math.ceil(Math.abs(difference) / Math.abs(weeklyRate))
}

function getSustainableWeeks(currentWeight, targetWeight) {
  const weight = Number(currentWeight)
  const goalWeight = Number(targetWeight)
  if (!(weight > 0) || !(goalWeight > 0)) return ''
  const difference = Math.abs(goalWeight - weight)
  if (!(difference > 0)) return ''
  const weeklyRate = goalWeight < weight ? weight * 0.0045 : Math.min(weight * 0.0025, 0.5)
  return weeklyRate > 0 ? Math.min(150, Math.max(1, Math.ceil(difference / weeklyRate))) : ''
}

function getCaloriesForWeeks(tdee, difference, weeks) {
  if (!(Number(weeks) > 0)) return Math.round(tdee)
  return Math.max(1, Math.round(tdee + ((difference / Number(weeks)) * 7700) / 7))
}

function getMacrosForCalories(calories, weight) {
  const targetProtein = Math.round(weight * 2)
  const targetFat = Math.round((calories * 0.25) / 9)
  const targetCarbs = Math.max(0, Math.round((calories - targetProtein * 4 - targetFat * 9) / 4))
  const targetFiber = Math.max(20, Math.round((calories / 1000) * 14))
  return { targetProtein, targetCarbs, targetFat, targetFiber }
}

function HelpToggle({ title, children }) {
  const [open, setOpen] = useState(false)
  return (
    <span className="form-help">
      <button
        type="button"
        className="form-help-button"
        aria-label={`Giải thích: ${title}`}
        aria-expanded={open}
        onClick={() => { playClick(); setOpen((current) => !current) }}
      >
        <HelpCircle size={16} />
      </button>
      {open && (
        <span className="form-help-popover" role="note">
          <strong>{title}</strong>
          <span>{children}</span>
          <button type="button" onClick={() => { playClick(); setOpen(false) }}>Đóng</button>
        </span>
      )}
    </span>
  )
}

function getCalorieFloor(bmr, gender) {
  return Math.max(bmr, gender === 'male' ? 1500 : 1200)
}

function makeProfileData(values, user) {
  const body = {
    gender: values.gender === 'male' ? 'male' : 'female',
    age: positiveNumber(values.age, 18),
    height: positiveNumber(values.height, 165),
    currentWeight: positiveNumber(values.currentWeight, 60),
    targetWeight: positiveNumber(values.targetWeight, positiveNumber(values.currentWeight, 60)),
    activityLevel: Object.prototype.hasOwnProperty.call(activityLabels, values.activityLevel)
      ? values.activityLevel
      : 'moderate',
    goal: Object.prototype.hasOwnProperty.call(goalLabels, values.goal) ? values.goal : 'maintain',
  }
  const calculated = calculateNutrition(body)
  const targetCalories = positiveNumber(values.targetCalories, calculated?.targetCalories || 1800)
  const targetWeeks = nonNegativeNumber(values.targetWeeks, 0)
  return {
    ...body,
    targetCalories,
    targetProtein: positiveNumber(values.targetProtein, calculated?.targetProtein || body.currentWeight * 2),
    targetCarbs: nonNegativeNumber(
      values.targetCarbs,
      calculated?.targetCarbs ?? Math.max(0, Math.round((targetCalories - body.currentWeight * 8) / 4)),
    ),
    targetFat: positiveNumber(values.targetFat, calculated?.targetFat || 50),
    targetFiber: positiveNumber(
      values.targetFiber,
      Math.max(20, Math.round((targetCalories / 1000) * 14)),
    ),
    targetWaterMl: positiveNumber(values.targetWaterMl, Math.round(body.currentWeight * 35)),
    targetWeeks,
    paceMode: ['slow', 'standard', 'fast', 'custom'].includes(values.paceMode) ? values.paceMode : 'custom',
    email: user.email || '',
    displayName: user.displayName || '',
  }
}

export default function ProfileForm({ profile, user, onSave, saving, view, onNavigate }) {
  const [values, setValues] = useState(() => initialProfileValues(profile))
  const [today] = useState(() => new Date())
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [aiNote, setAiNote] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiAdvice, setAiAdvice] = useState('')
  const [aiErrorMsg, setAiErrorMsg] = useState('')

  function update(field, value) {
    const wasMaintaining = Number(values.currentWeight) > 0
      && Number(values.targetWeight) === Number(values.currentWeight)
    const previousDifference = Number(values.targetWeight) > 0 && Number(values.currentWeight) > 0
      ? Number(values.targetWeight) - Number(values.currentWeight)
      : 0
    const updated = { ...values, [field]: value }
    const bodyFieldChanged = ['gender', 'age', 'height', 'currentWeight', 'activityLevel', 'goal'].includes(field)
    const calculation = calculateNutrition(updated)

    if (field === 'currentWeight' && Number(value) > 0) {
      updated.targetWaterMl = Math.round(Number(value) * 35)
      if (!(Number(updated.targetWeight) > 0) || wasMaintaining) updated.targetWeight = Number(value)
    }

    if (field === 'targetWeeks') {
      updated.paceMode = 'custom'
      const weeks = Number(value)
      const difference = Number(updated.targetWeight) > 0 && Number(updated.currentWeight) > 0
        ? Number(updated.targetWeight) - Number(updated.currentWeight)
        : 0
      if (calculation && Number.isFinite(weeks) && weeks > 0 && difference) {
        const normalizedWeeks = Math.min(150, Math.max(1, Math.round(weeks)))
        const calories = getCaloriesForWeeks(calculation.tdee, difference, normalizedWeeks)
        Object.assign(updated, {
          targetWeeks: String(normalizedWeeks),
          targetCalories: calories,
          ...getMacrosForCalories(calories, Number(updated.currentWeight)),
        })
      } else {
        updated.targetWeeks = value
      }
    } else if (field === 'targetCalories') {
      updated.paceMode = 'custom'
      if (calculation && Number(value) > 0) {
        updated.targetWeeks = getTargetWeeks(
          updated.currentWeight,
          updated.targetWeight,
          Number(value),
          calculation.tdee,
        )
      } else {
        updated.targetWeeks = ''
      }
    } else if (field === 'goal' && calculation) {
      updated.targetCalories = calculation.targetCalories
      Object.assign(updated, getMacrosForCalories(calculation.targetCalories, Number(updated.currentWeight)))
      updated.targetWeeks = getTargetWeeks(
        updated.currentWeight,
        updated.targetWeight,
        calculation.targetCalories,
        calculation.tdee,
      )
      updated.paceMode = 'custom'
    } else if ((bodyFieldChanged || field === 'targetWeight') && calculation) {
      const difference = Number(updated.targetWeight) > 0 && Number(updated.currentWeight) > 0
        ? Number(updated.targetWeight) - Number(updated.currentWeight)
        : 0
      const hasPlannedWeeks = Number(updated.targetWeeks) > 0
      const startsNewGoal = field === 'targetWeight' && previousDifference === 0 && difference !== 0
      if (difference && (hasPlannedWeeks || startsNewGoal)) {
        const weeks = startsNewGoal
          ? getSustainableWeeks(updated.currentWeight, updated.targetWeight)
          : Math.min(150, Math.max(1, Math.round(Number(updated.targetWeeks))))
        if (weeks) {
          const calories = getCaloriesForWeeks(calculation.tdee, difference, weeks)
          Object.assign(updated, {
            targetWeeks: weeks,
            targetCalories: calories,
            ...getMacrosForCalories(calories, Number(updated.currentWeight)),
          })
          if (startsNewGoal) updated.paceMode = 'slow'
          else if (field === 'targetWeight') updated.paceMode = 'custom'
        }
      } else {
        updated.targetCalories = calculation.targetCalories
        Object.assign(updated, getMacrosForCalories(calculation.targetCalories, Number(updated.currentWeight)))
        updated.targetWeeks = getTargetWeeks(
          updated.currentWeight,
          updated.targetWeight,
          calculation.targetCalories,
          calculation.tdee,
        )
        if (field === 'targetWeight') updated.paceMode = 'custom'
      }
    }

    setValues(updated)
  }

  function recalculateWaterTarget() {
    const weight = Number(values.currentWeight)
    if (!Number.isFinite(weight) || weight <= 0) {
      setErrorMsg('Hãy nhập cân nặng hiện tại trước khi tính mục tiêu nước.')
      playError()
      return
    }
    playClick()
    setErrorMsg('')
    setValues((current) => ({ ...current, targetWaterMl: Math.round(weight * 35) }))
  }

  async function calculateWithAI() {
    playClick()
    const missingFields = []
    if (!(Number(values.currentWeight) > 0)) {
      missingFields.push('Cân nặng hiện tại chưa có; hãy sang tab Hồ sơ để nhập trước.')
    }
    if (!(Number(values.targetWeight) > 0)) missingFields.push('Cân nặng mục tiêu phải lớn hơn 0.')
    if (!Object.prototype.hasOwnProperty.call(activityLabels, values.activityLevel)) {
      missingFields.push('Hãy chọn mức độ vận động.')
    }
    if (!Object.prototype.hasOwnProperty.call(goalLabels, values.goal)) {
      missingFields.push('Hãy chọn hướng đi dinh dưỡng.')
    }
    if (!(Number(values.targetWaterMl) > 0)) {
      missingFields.push('Mục tiêu nước uống mỗi ngày phải lớn hơn 0 ml.')
    }
    if (missingFields.length) {
      setAiErrorMsg(missingFields.join(' '))
      playError()
      return
    }

    setAiLoading(true)
    setAiErrorMsg('')
    setAiAdvice('')
    try {
      if (!calculation) {
        throw new Error('Hãy hoàn thiện thông tin cơ thể trong tab Hồ sơ trước khi tính bằng AI.')
      }
      const requestedWeeks = weightDifference ? wheelWeeks : 0
      const result = await planNutrition({
        ...values,
        bmr: calculation.bmr,
        tdee: calculation.tdee,
      }, requestedWeeks, aiNote)
      setValues((current) => ({
        ...current,
        targetCalories: result.calories,
        targetProtein: result.protein,
        targetCarbs: result.carbs,
        targetFat: result.fat,
        targetFiber: result.fiber,
        targetWaterMl: result.waterMl,
        activityLevel: result.activityLevel,
        targetWeeks: requestedWeeks || current.targetWeeks,
        paceMode: 'custom',
      }))
      setAiAdvice(result.advice)
      playAiDone()
    } catch (error) {
      setAiErrorMsg(error.message || 'Chưa thể tính mục tiêu bằng AI. Vui lòng thử lại.')
      playError()
    } finally {
      setAiLoading(false)
    }
  }

  async function submit(event) {
    event.preventDefault()
    setSubmitting(true)
    setErrorMsg('')
    setSuccessMsg('')
    try {
      await onSave(makeProfileData(values, user))
      setSuccessMsg(isProfileView ? 'Hồ sơ sức khỏe đã được lưu thành công.' : 'Mục tiêu dinh dưỡng đã được lưu thành công.')
      playSuccess()
    } catch (error) {
      setErrorMsg(error.message || 'Chưa thể lưu hồ sơ. Vui lòng thử lại.')
      playError()
    } finally {
      setSubmitting(false)
    }
  }

  const isSaving = saving || submitting
  const calculation = calculateNutrition(values)
  const targetCalories = Number(values.targetCalories) > 0
    ? Number(values.targetCalories)
    : calculation?.targetCalories || 0
  const adjustment = calculation ? targetCalories - calculation.tdee : 0
  const currentWeight = Number(values.currentWeight)
  const targetWeight = Number(values.targetWeight)
  const hasWeightGoal = Number.isFinite(currentWeight) && currentWeight > 0
    && Number.isFinite(targetWeight) && targetWeight > 0
  const weightDifference = targetWeight - currentWeight
  const plannedWeeks = Number(values.targetWeeks) > 0
    ? Math.ceil(Number(values.targetWeeks))
    : calculation
      ? getTargetWeeks(currentWeight, targetWeight, targetCalories, calculation.tdee)
      : ''
  const wheelWeeks = plannedWeeks > 0
    ? Math.min(150, plannedWeeks)
    : getSustainableWeeks(currentWeight, targetWeight) || 1
  const weeklyRate = calculation
    ? plannedWeeks > 0 && weightDifference
      ? weightDifference / plannedWeeks
      : (adjustment * 7) / 7700
    : 0
  const targetDate = plannedWeeks > 0
    ? new Date(today.getTime() + plannedWeeks * 7 * 24 * 60 * 60 * 1000)
    : null
  const calorieFloor = calculation ? getCalorieFloor(calculation.bmr, values.gender) : 0
  const maxSafeWeeklyRate = targetWeight < currentWeight
    ? Math.min(currentWeight * 0.01, Math.max(0, ((calculation?.tdee || 0) - calorieFloor) * 7 / 7700))
    : targetWeight > currentWeight
      ? Math.min(currentWeight * 0.006, 0.5)
      : 0
  const minSafeWeeks = maxSafeWeeklyRate > 0
    ? Math.ceil(Math.abs(weightDifference) / maxSafeWeeklyRate)
    : null
  const noSafeLossRate = calculation && targetWeight < currentWeight && maxSafeWeeklyRate <= 0
  const weeklyKg = hasWeightGoal && weightDifference
    ? Math.abs(weightDifference) / wheelWeeks
    : Math.abs(weeklyRate)
  const safetyBand = targetWeight > currentWeight ? 'gain' : 'loss'
  const paceRatio = maxSafeWeeklyRate > 0 ? weeklyKg / maxSafeWeeklyRate : Number.POSITIVE_INFINITY
  const paceSafety = noSafeLossRate
    || (targetWeight < currentWeight && targetCalories < calorieFloor)
    || (targetWeight > currentWeight && adjustment > 550)
    || paceRatio > 1
    ? 'red'
    : paceRatio > 0.8 ? 'orange'
      : paceRatio > 0.55 ? 'yellow'
        : 'green'
  const unsafeWeightLoss = calculation && targetWeight < currentWeight
    && (noSafeLossRate || wheelWeeks < minSafeWeeks || targetCalories < calorieFloor)
  const unsafeWeightGain = calculation && targetWeight > currentWeight
    && (wheelWeeks < minSafeWeeks || adjustment > 550)
  const isProfileView = view === 'profile'
  const estimatedDateLabel = targetDate ? formatDate(targetDate) : formatDate(new Date(today.getTime() + wheelWeeks * 7 * 24 * 60 * 60 * 1000))

  function applySafeWeeks(weeks) {
    if (!calculation || !Number.isFinite(weeks) || weeks < 1 || weeks > 150) return
    const difference = targetWeight - currentWeight
    let calories = getCaloriesForWeeks(calculation.tdee, difference, weeks)
    if (difference < 0) calories = Math.max(calories, calorieFloor)
    setErrorMsg('')
    setValues((current) => ({
      ...current,
      targetWeeks: weeks,
      targetCalories: calories,
      ...getMacrosForCalories(calories, currentWeight),
      paceMode: 'custom',
    }))
  }

  return (
    <section className="profile-page">
      <header className="page-heading">
        <div className="heading-icon">{isProfileView ? <User size={20} /> : <Target size={20} />}</div>
        <div>
          <h1>{isProfileView ? 'Hồ sơ sức khỏe' : 'Mục tiêu dinh dưỡng'}</h1>
          <p>{isProfileView ? 'Thông tin cơ thể cơ bản của bạn' : 'Điều chỉnh lộ trình và mục tiêu hằng ngày'}</p>
        </div>
      </header>

      <form className={`panel profile-form ${isProfileView ? '' : 'goal-profile-form'}`} onSubmit={submit} noValidate>
        {!isProfileView && (
          <section className="ai-goal-panel">
            <header className="ai-goal-panel-heading">
              <div>
                <h2>Thiết lập mục tiêu với AI</h2>
                <p>Cá nhân hóa Calories, macros, nước uống và chất xơ</p>
              </div>
              <button type="button" className="ai-goal-button" onClick={calculateWithAI} disabled={aiLoading || isSaving}>
                {aiLoading ? <LoaderCircle className="ai-goal-spinner" size={17} /> : <Sparkles size={17} />}
                {aiLoading ? 'AI đang tính...' : 'Tính bằng AI'}
              </button>
            </header>
            <textarea
              className="ai-goal-note"
              rows="2"
              maxLength="1000"
              value={aiNote}
              onChange={(event) => setAiNote(event.target.value)}
              placeholder="Ghi chú thêm cho AI (tùy chọn): vd tập gym 5 buổi/tuần, làm văn phòng, hay đổ mồ hôi khi tập..."
              aria-label="Ghi chú thêm cho AI"
            />
            {aiErrorMsg && <p className="ai-goal-error" role="alert">{aiErrorMsg}</p>}
            {aiAdvice && (
              <div className="ai-goal-advice" role="status">
                <strong>Đề xuất bởi AI <span>• Bạn có thể chỉnh tay lại các con số bên dưới nếu muốn</span></strong>
                <p>{aiAdvice}</p>
              </div>
            )}
          </section>
        )}
        {isProfileView ? (
          <>
            <div className="form-section-title">
              <span className="section-number">01</span>
              <div className="section-heading-copy"><h2>Thông tin cơ thể</h2><p>Các chỉ số nền tảng để tính BMR</p></div>
              <HelpToggle title="Thông tin cơ thể">
                Bốn chỉ số giới tính, tuổi, chiều cao và cân nặng hiện tại được dùng để tính <strong>BMR (Tỷ lệ trao đổi chất cơ bản)</strong> theo công thức Mifflin–St Jeor — lượng calo tối thiểu cơ thể tiêu thụ khi nghỉ ngơi hoàn toàn.
              </HelpToggle>
            </div>
            <div className="form-grid">
              <label className="field">
                <span>Giới tính</span>
                <select value={values.gender} onChange={(event) => update('gender', event.target.value)}>
                  <option value="female">Nữ</option><option value="male">Nam</option>
                </select>
              </label>
              <label className="field">
                <span>Tuổi</span>
                <div className="input-unit"><input type="number" min="13" max="120" value={values.age} onChange={(event) => update('age', event.target.value)} placeholder="Ví dụ: 28" /><i>tuổi</i></div>
              </label>
              <label className="field">
                <span>Chiều cao</span>
                <div className="input-unit"><input type="number" min="100" max="250" value={values.height} onChange={(event) => update('height', event.target.value)} placeholder="Ví dụ: 165" /><i>cm</i></div>
              </label>
              <label className="field">
                <span>Cân nặng hiện tại</span>
                <div className="input-unit"><input type="number" min="30" max="300" step="0.1" value={values.currentWeight} onChange={(event) => update('currentWeight', event.target.value)} placeholder="Ví dụ: 62" /><i>kg</i></div>
              </label>
            </div>
          </>
        ) : (
          <>
            <section className="goal-settings-card">
              <div className="goal-weight-fields">
                <div className="field current-weight-field">
                  <span className="goal-field-label-row">
                    <label htmlFor="goal-current-weight">Cân nặng hiện tại</label>
                    <button type="button" onClick={() => onNavigate?.('profile')}>Sửa trong Hồ sơ →</button>
                  </span>
                  <div className="input-unit"><input id="goal-current-weight" type="number" value={values.currentWeight} readOnly aria-readonly="true" placeholder="Chưa có cân nặng" /><i>kg</i></div>
                </div>
                <label className="field">
                  <span>Cân nặng mục tiêu</span>
                  <div className="input-unit"><input type="number" min="30" max="300" step="0.1" value={values.targetWeight} onChange={(event) => update('targetWeight', event.target.value)} placeholder="Ví dụ: 58" /><i>kg</i></div>
                </label>
              </div>

              <div className="goal-direction-group">
                <div className="goal-options-heading">
                  <strong>Hướng đi</strong>
                  <HelpToggle title="Hướng đi dinh dưỡng">
                    <strong>Giảm mỡ</strong> dùng mức calo thấp hơn TDEE, <strong>Giữ cân</strong> dùng mức xấp xỉ TDEE, còn <strong>Tăng cơ</strong> dùng mức cao hơn TDEE. Tốc độ tùy chỉnh bên dưới sẽ đồng bộ calo theo thời gian dự tính.
                  </HelpToggle>
                </div>
                <div className="goal-options">
                  {Object.entries(goalLabels).map(([key, label]) => (
                    <button type="button" className={`goal-option ${values.goal === key ? 'selected' : ''}`} onClick={() => update('goal', key)} key={key}>
                      <span className={`goal-dot goal-${key}`} />
                      <span>{label}</span>
                      <small>{key === 'lose' ? 'Thâm hụt nhẹ' : key === 'gain' ? 'Tăng năng lượng' : 'Cân bằng'}</small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="goal-tools-fields">
                <div className="field activity-level-field">
                  <div className="goal-field-heading">
                    <label htmlFor="activity-level">Mức độ vận động</label>
                    <HelpToggle title="Mức độ vận động & TDEE">
                      Mức vận động quyết định hệ số nhân BMR để ước tính <strong>TDEE (Tổng năng lượng tiêu hao thực tế mỗi ngày)</strong>. Chọn mức phản ánh trung bình sinh hoạt và tập luyện của bạn.
                    </HelpToggle>
                  </div>
                  <select id="activity-level" value={values.activityLevel} onChange={(event) => update('activityLevel', event.target.value)}>
                    {Object.entries(activityLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
                  </select>
                </div>
                <div className="field goal-water-field">
                  <div className="goal-field-heading">
                    <label htmlFor="target-water">Mục tiêu nước uống mỗi ngày</label>
                    <HelpToggle title="Mục tiêu nước uống">
                      Mức gợi ý mặc định là <strong>cân nặng hiện tại (kg) × 35 ml</strong>. Bạn có thể nhập mục tiêu riêng hoặc dùng nút tự tính lại theo công thức này.
                    </HelpToggle>
                  </div>
                  <div className="water-target-row">
                    <div className="input-unit"><input id="target-water" type="number" min="500" max="10000" step="50" value={values.targetWaterMl} onChange={(event) => update('targetWaterMl', event.target.value)} placeholder="Ví dụ: 2500" /><i>ml</i></div>
                    <button type="button" className="water-calc-button" onClick={recalculateWaterTarget}>Tự tính</button>
                  </div>
                </div>
              </div>

              {hasWeightGoal && targetWeight !== currentWeight ? (
                <section className="pace-planner">
                  <div className="pace-planner-heading">
                    <div className="goal-field-heading">
                      <h3>Thời gian dự tính &amp; Tốc độ mục tiêu</h3>
                      <HelpToggle title="Thời gian & tốc độ mục tiêu">
                        Ước tính lộ trình theo quy tắc gần đúng <strong>1 kg thay đổi trọng lượng ≈ 7.700 kcal</strong>. Chọn thời gian phù hợp; giảm không quá 1% cân nặng mỗi tuần và tăng không quá 0,6% (tối đa khoảng 0,5 kg/tuần).
                      </HelpToggle>
                    </div>
                  </div>
                  <WeekWheelPicker
                    value={wheelWeeks}
                    safetyBand={paceSafety}
                    direction={safetyBand}
                    weeklyKg={weeklyKg}
                    estimatedDate={estimatedDateLabel}
                    minSafeWeeks={minSafeWeeks || 0}
                    isUnsafe={Boolean(unsafeWeightLoss || unsafeWeightGain)}
                    onChange={(weeks) => update('targetWeeks', String(weeks))}
                    onApplySafe={applySafeWeeks}
                  />
                </section>
              ) : hasWeightGoal ? (
                <div className="pace-maintain-status">
                  <Target size={17} />
                  <span>Bạn đang đặt mục tiêu duy trì cân nặng hiện tại ({formatNumber(currentWeight)} kg).</span>
                </div>
              ) : (
                <p className="form-hint">Nhập cân nặng hiện tại trong tab Hồ sơ và cân nặng mục tiêu để lập thời gian dự tính.</p>
              )}
            </section>

            <section className="goal-nutrition-card">
              <div className="form-section-title goal-nutrition-heading">
                <div className="section-heading-copy"><h2>Mục tiêu dinh dưỡng (Calories &amp; Macros)</h2></div>
                <HelpToggle title="Calories & Macros">
                  Protein gợi ý khoảng <strong>2 g/kg cân nặng</strong>, chất béo chiếm khoảng <strong>25% tổng năng lượng</strong>, phần calo còn lại phân bổ cho Carbs. Có thể chỉnh từng chỉ số; chất xơ nên đạt khoảng 14 g trên mỗi 1.000 kcal.
                </HelpToggle>
              </div>
              <div className="calorie-banner">
                <div className="calorie-banner-copy">
                  <span className="eyebrow">MỤC TIÊU DINH DƯỠNG</span>
                  <strong>{values.targetCalories ? Number(values.targetCalories).toLocaleString('vi-VN') : '—'} <small>kcal/ngày</small></strong>
                  {calculation && <span className="tdee-note">BMR {calculation.bmr.toLocaleString('vi-VN')} kcal · TDEE {calculation.tdee.toLocaleString('vi-VN')} kcal</span>}
                </div>
              </div>
              <div className="macro-fields">
                {numericFields.map(([field, label, unit]) => (
                  <label className="field" key={field}>
                    <span>{label}</span>
                    <div className="input-unit"><input type="number" min="1" value={values[field]} onChange={(event) => update(field, event.target.value)} placeholder="0" /><i>{unit}</i></div>
                  </label>
                ))}
              </div>
            </section>
          </>
        )}
        {errorMsg && <div className="notice notice-error" role="alert">{errorMsg}</div>}
        {successMsg && <div className="notice notice-success" role="status">{successMsg}</div>}
        <div className="form-actions">
          <button className="button button-primary" type="submit" disabled={isSaving}>
            <Save size={16} />{isSaving ? 'Đang lưu...' : isProfileView ? 'Lưu hồ sơ' : 'Lưu mục tiêu'}
          </button>
        </div>
      </form>
    </section>
  )
}
