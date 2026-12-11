import { useState } from 'react'
import { ArrowLeft, Calculator, Save, UserRound } from 'lucide-react'
import { activityLabels, calculateNutrition, goalLabels } from '../utils/nutrition'
import { playError, playSuccess } from '../utils/sound'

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
}

const numericFields = [
  ['targetCalories', 'Calo mỗi ngày', 'kcal'],
  ['targetProtein', 'Protein', 'g'],
  ['targetCarbs', 'Carbohydrate', 'g'],
  ['targetFat', 'Chất béo', 'g'],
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
  return {
    ...body,
    targetCalories,
    targetProtein: positiveNumber(values.targetProtein, calculated?.targetProtein || body.currentWeight * 2),
    targetCarbs: nonNegativeNumber(
      values.targetCarbs,
      calculated?.targetCarbs ?? Math.max(0, Math.round((targetCalories - body.currentWeight * 8) / 4)),
    ),
    targetFat: positiveNumber(values.targetFat, calculated?.targetFat || 50),
    email: user.email || '',
    displayName: user.displayName || '',
  }
}

export default function ProfileForm({ profile, user, onSave, onCancel, saving }) {
  const [values, setValues] = useState(() => ({ ...emptyProfile, ...profile }))
  const [calculation, setCalculation] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  function update(field, value) {
    const updated = { ...values, [field]: value }
    if (['gender', 'age', 'height', 'currentWeight', 'activityLevel', 'goal'].includes(field)) {
      const result = calculateNutrition(updated)
      setCalculation(result)
      if (result) {
        Object.assign(updated, {
          targetCalories: result.targetCalories,
          targetProtein: result.targetProtein,
          targetCarbs: result.targetCarbs,
          targetFat: result.targetFat,
        })
      }
    }
    setValues(updated)
  }

  function calculate() {
    const result = calculateNutrition(values)
    if (!result) {
      setErrorMsg('Vui lòng nhập giới tính, tuổi, chiều cao và cân nặng hợp lệ trước khi tính.')
      playError()
      return
    }
    setErrorMsg('')
    setCalculation(result)
    setValues((current) => ({
      ...current,
      targetCalories: result.targetCalories,
      targetProtein: result.targetProtein,
      targetCarbs: result.targetCarbs,
      targetFat: result.targetFat,
    }))
  }

  async function submit(event) {
    event.preventDefault()
    setSubmitting(true)
    setErrorMsg('')
    setSuccessMsg('')
    try {
      await onSave(makeProfileData(values, user))
      setSuccessMsg('Hồ sơ đã được lưu thành công.')
      playSuccess()
    } catch (error) {
      setErrorMsg(error.message || 'Chưa thể lưu hồ sơ. Vui lòng thử lại.')
      playError()
    } finally {
      setSubmitting(false)
    }
  }

  const isSaving = saving || submitting

  return (
    <section className="profile-page">
      {onCancel && (
        <button className="back-button" type="button" onClick={onCancel}>
          <ArrowLeft size={17} /> Quay lại
        </button>
      )}
      <header className="page-heading">
        <div className="heading-icon"><UserRound size={20} /></div>
        <div>
          <span className="eyebrow">THIẾT KẾ RIÊNG CHO BẠN</span>
          <h1>Hồ sơ sức khỏe</h1>
          <p>Thông tin cơ thể giúp chúng mình tính mục tiêu phù hợp.</p>
        </div>
      </header>

      <form className="panel profile-form" onSubmit={submit} noValidate>
        <div className="form-section-title">
          <span className="section-number">01</span>
          <div><h2>Thông tin cơ thể</h2><p>Cập nhật để tính toán chính xác hơn</p></div>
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
          <label className="field">
            <span>Cân nặng mục tiêu</span>
            <div className="input-unit"><input type="number" min="30" max="300" step="0.1" value={values.targetWeight} onChange={(event) => update('targetWeight', event.target.value)} placeholder="Ví dụ: 58" /><i>kg</i></div>
          </label>
          <label className="field">
            <span>Mức độ vận động</span>
            <select value={values.activityLevel} onChange={(event) => update('activityLevel', event.target.value)}>
              {Object.entries(activityLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
            </select>
          </label>
        </div>

        <div className="form-section-title goal-title">
          <span className="section-number">02</span>
          <div><h2>Mục tiêu của bạn</h2><p>Chọn hướng đi phù hợp nhất lúc này</p></div>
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

        <div className="calorie-banner">
          <div className="calorie-banner-copy">
            <span className="eyebrow">MỤC TIÊU DINH DƯỠNG</span>
            <strong>{values.targetCalories ? Number(values.targetCalories).toLocaleString('vi-VN') : '—'} <small>kcal/ngày</small></strong>
            {calculation && <span className="tdee-note">BMR {calculation.bmr.toLocaleString('vi-VN')} kcal · TDEE {calculation.tdee.toLocaleString('vi-VN')} kcal</span>}
          </div>
          <button type="button" className="button button-outline" onClick={calculate}><Calculator size={16} /> Tính mục tiêu</button>
        </div>

        <div className="macro-fields">
          {numericFields.map(([field, label, unit]) => (
            <label className="field" key={field}>
              <span>{label}</span>
              <div className="input-unit"><input type="number" min="1" value={values[field]} onChange={(event) => update(field, event.target.value)} placeholder="0" /><i>{unit}</i></div>
            </label>
          ))}
        </div>
        <p className="form-hint">Công thức gợi ý: protein 2 g/kg, chất béo 25% tổng năng lượng. Bạn có thể điều chỉnh thủ công.</p>
        {errorMsg && <div className="notice notice-error" role="alert">{errorMsg}</div>}
        {successMsg && <div className="notice notice-success" role="status">{successMsg}</div>}
        <div className="form-actions">
          {onCancel && <button className="button button-quiet" type="button" onClick={onCancel}>Hủy</button>}
          <button className="button button-primary" type="submit" disabled={isSaving}><Save size={16} />{isSaving ? 'Đang lưu...' : 'Lưu hồ sơ'}</button>
        </div>
      </form>
    </section>
  )
}
