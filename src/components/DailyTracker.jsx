import { useState } from 'react'
import {
  AlertCircle, Apple, ArrowLeft, ArrowRight, Check, ChevronDown, LoaderCircle, Plus, Sparkles, Trash2, Utensils,
} from 'lucide-react'
import { estimateNutrition } from '../utils/aiNutrition'
import { dateKey } from '../utils/nutrition'
import { playAiDone, playClick, playDelete, playError, playPop, playSuccess } from '../utils/sound'
import CalorieHistoryWidget from './CalorieHistoryWidget'

const blankFood = { name: '', calories: '', protein: '', carbs: '', fat: '' }
const macroInfo = [
  { key: 'calories', label: 'Năng lượng', unit: 'kcal', color: 'orange', icon: '◉' },
  { key: 'protein', label: 'Protein', unit: 'g', color: 'blue', icon: '⌁' },
  { key: 'carbs', label: 'Carbs', unit: 'g', color: 'yellow', icon: '⌂' },
  { key: 'fat', label: 'Chất béo', unit: 'g', color: 'pink', icon: '♡' },
]

function formatSelectedDate(value) {
  const date = new Date(`${value}T00:00:00`)
  return date.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

function formatHeaderDate(value) {
  const date = new Date(`${value}T00:00:00`)
  const formatted = date.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })
  return formatted.charAt(0).toLocaleUpperCase('vi-VN') + formatted.slice(1)
}

export default function DailyTracker({
  profile, logs, calorieRefreshKey, savedFoods, selectedDate, setSelectedDate, onAddFood, onDeleteFood, onSaveFood, onQuickAddFood, onLoadCalorieLogs, saving,
}) {
  const [food, setFood] = useState(blankFood)
  const [saveFood, setSaveFood] = useState(false)
  const [error, setError] = useState('')
  const [aiDescription, setAiDescription] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const [today] = useState(() => dateKey(new Date()))
  const totals = logs.reduce((sum, item) => ({
    calories: sum.calories + Number(item.calories || 0),
    protein: sum.protein + Number(item.protein || 0),
    carbs: sum.carbs + Number(item.carbs || 0),
    fat: sum.fat + Number(item.fat || 0),
  }), { calories: 0, protein: 0, carbs: 0, fat: 0 })
  const targets = {
    calories: Number(profile.targetCalories || 0),
    protein: Number(profile.targetProtein || 0),
    carbs: Number(profile.targetCarbs || 0),
    fat: Number(profile.targetFat || 0),
  }
  const targetCalories = Number(profile?.targetCalories)
  const targetSummary = targetCalories > 0
    ? `Mục tiêu: ${targetCalories.toLocaleString('vi-VN')} kcal/ngày`
    : ''
  function changeDate(amount) {
    playClick()
    const date = new Date(`${selectedDate}T00:00:00`)
    date.setDate(date.getDate() + amount)
    setSelectedDate(dateKey(date))
  }

  async function analyzeFood() {
    if (aiLoading) return
    playClick()
    if (!aiDescription.trim()) {
      setAiError('Hãy nhập mô tả món ăn trước khi phân tích.')
      playError()
      return
    }

    setAiLoading(true)
    setAiError('')
    try {
      const nutrition = await estimateNutrition(aiDescription)
      setFood((current) => ({ ...current, ...nutrition }))
      setError('')
      playAiDone()
    } catch (analysisError) {
      setAiError(analysisError.message || 'Không thể phân tích món ăn. Vui lòng thử lại.')
      playError()
    } finally {
      setAiLoading(false)
    }
  }

  function handleAiKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault()
      void analyzeFood()
    }
  }

  async function submit(event) {
    event.preventDefault()
    if (!food.name.trim() || !Number(food.calories) || ['protein', 'carbs', 'fat'].some((key) => food[key] === '' || Number(food[key]) < 0)) {
      setError('Hãy nhập tên món, calo và các chỉ số dinh dưỡng hợp lệ.')
      playError()
      return
    }
    const entry = {
      name: food.name.trim(),
      calories: Number(food.calories),
      protein: Number(food.protein),
      carbs: Number(food.carbs),
      fat: Number(food.fat),
    }
    try {
      await onAddFood(entry, selectedDate)
      playSuccess()
      if (saveFood && !savedFoods.some((item) => item.name.toLocaleLowerCase() === entry.name.toLocaleLowerCase())) {
        await onSaveFood(entry)
      }
      setFood(blankFood)
      setSaveFood(false)
      setError('')
    } catch {
      setError('Chưa thể thêm món ăn. Vui lòng thử lại.')
      playError()
    }
  }

  async function addQuickFood(item) {
    playPop()
    try {
      await onQuickAddFood(item, selectedDate)
      setError('')
    } catch {
      setError('Chưa thể thêm món đã lưu. Vui lòng thử lại.')
      playError()
    }
  }

  async function deleteFood(logId) {
    playDelete()
    try {
      await onDeleteFood(logId)
    } catch {
      setError('Chưa thể xóa món ăn. Vui lòng thử lại.')
      playError()
    }
  }

  return (
    <section className="daily-page">
      <header className="daily-heading">
        <div>
          <div className="daily-title-row">
            <h1>{formatHeaderDate(selectedDate)}</h1>
            {selectedDate !== today && (
              <button className="today-button" type="button" onClick={() => { playClick(); setSelectedDate(today) }}>Về hôm nay</button>
            )}
          </div>
          {targetSummary && <p>{targetSummary}</p>}
        </div>
        <CalorieHistoryWidget targetCalories={targetCalories} onLoadLogs={onLoadCalorieLogs} refreshKey={calorieRefreshKey} />
        <div className="date-picker">
          <button type="button" aria-label="Ngày trước" onClick={() => changeDate(-1)}><ArrowLeft size={17} /></button>
          <label className="date-picker-center relative flex flex-1 cursor-pointer items-center justify-center gap-2 py-1">
            <span>{formatSelectedDate(selectedDate)}</span>
            <ChevronDown size={14} />
            <input
              className="date-picker-input absolute inset-0 w-full h-full opacity-0 cursor-pointer [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer"
              type="date"
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value)}
              onClick={(event) => {
                playClick()
                event.currentTarget.showPicker?.()
              }}
              style={{ colorScheme: 'dark' }}
              aria-label="Chọn ngày"
            />
          </label>
          <button type="button" aria-label="Ngày tiếp theo" onClick={() => changeDate(1)}><ArrowRight size={17} /></button>
        </div>
      </header>

      <div className="daily-layout">
        <div className="daily-main-column">
          <section className="panel nutrition-panel">
            <div className="panel-heading">
              <div><h2>Tổng quan dinh dưỡng</h2><p>Tiếp thêm năng lượng cho ngày của bạn</p></div>
              <span className="panel-date">{new Date(`${selectedDate}T00:00:00`).toLocaleDateString('vi-VN', { day: 'numeric', month: 'short' })}</span>
            </div>
            <div className="macro-grid">
              {macroInfo.map((item) => {
                const target = targets[item.key]
                const current = Math.round(totals[item.key])
                const percent = target ? Math.min((current / target) * 100, 100) : 0
                const exceeded = target > 0 && current > target
                return (
                  <article className={`macro-card ${item.color}`} key={item.key}>
                    <div className="macro-topline"><span className="macro-symbol">{item.icon}</span><span className="macro-label">{item.label}</span></div>
                    <div className="macro-amount">{current.toLocaleString('vi-VN')}<small> / {target.toLocaleString('vi-VN')} {item.unit}</small></div>
                    <div className={`progress-track ${exceeded ? 'is-over' : ''}`}><span style={{ width: `${percent}%` }} /></div>
                    <span className={`macro-caption ${exceeded ? 'over-caption' : ''}`}>{exceeded ? 'Đã vượt mục tiêu' : `Còn ${Math.max(0, target - current).toLocaleString('vi-VN')} ${item.unit}`}</span>
                  </article>
                )
              })}
            </div>
          </section>

          <section className="panel food-log-panel">
            <div className="panel-heading">
              <div><h2>Nhật ký bữa ăn</h2><p>{logs.length ? `${logs.length} món đã ghi lại` : 'Các món đã nhập trong ngày'}</p></div>
              <span className="meal-icon"><Utensils size={18} /></span>
            </div>
            {logs.length ? (
              <div className="food-log-list">
                {logs.map((item) => (
                  <article className="food-log-row" key={item.id}>
                    <span className="food-avatar"><Apple size={17} /></span>
                    <div className="food-log-name"><strong>{item.name}</strong><span>P {item.protein}g <i>·</i> C {item.carbs}g <i>·</i> B {item.fat}g</span></div>
                    <strong className="food-calories">{Number(item.calories).toLocaleString('vi-VN')} <small>kcal</small></strong>
                    <button className="icon-button delete-button" type="button" onClick={() => deleteFood(item.id)} aria-label={`Xóa ${item.name}`}><Trash2 size={16} /></button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state"><span className="empty-illustration"><Utensils size={23} /></span><strong>Chưa có món ăn nào</strong><span>Bắt đầu ghi lại bữa ăn đầu tiên của bạn nhé.</span></div>
            )}
          </section>
        </div>

        <aside className="daily-side-column">
          <section className="panel quick-add-panel">
            <div className="panel-heading">
              <div><h2>Thêm món ăn</h2><p>Điền nhanh dinh dưỡng món ăn</p></div>
              <span className="quick-add-icon"><Plus size={18} /></span>
            </div>
            <form className="quick-food-form" onSubmit={submit}>
              <div className="ai-nutrition-box">
                <label className="ai-nutrition-title" htmlFor="ai-food-description"><Sparkles size={15} /> Phân tích món ăn bằng AI</label>
                <div className="ai-nutrition-controls">
                  <input
                    id="ai-food-description"
                    type="text"
                    value={aiDescription}
                    onChange={(event) => setAiDescription(event.target.value)}
                    onKeyDown={handleAiKeyDown}
                    placeholder="Ví dụ: 1 tô phở bò tái nạm vừa, 1 ly cà phê sữa đá..."
                    aria-label="Mô tả món ăn cần phân tích"
                  />
                  <button className="button button-primary ai-analyze-button" type="button" onClick={analyzeFood} disabled={aiLoading}>
                    {aiLoading ? <><LoaderCircle size={15} className="ai-spin" /> Đang tính...</> : <><Sparkles size={14} /> Phân tích</>}
                  </button>
                </div>
                <p className="ai-nutrition-warning"><AlertCircle size={13} /> <span>Lưu ý: AI tính dựa trên số liệu trung bình, không phải giá trị dinh dưỡng tuyệt đối của món bạn vừa ăn.</span></p>
              </div>
              {aiError && <p className="ai-nutrition-error" role="alert">{aiError}</p>}
              <label className="field"><span>Tên món ăn</span><input value={food.name} onChange={(event) => setFood({ ...food, name: event.target.value })} placeholder="Ví dụ: Cơm gà áp chảo" /></label>
              <label className="field"><span>Năng lượng</span><div className="input-unit"><input type="number" min="1" value={food.calories} onChange={(event) => setFood({ ...food, calories: event.target.value })} placeholder="0" /><i>kcal</i></div></label>
              <div className="quick-macro-fields">
                {[['protein', 'Protein'], ['carbs', 'Carbs'], ['fat', 'Chất béo']].map(([key, label]) => (
                  <label className="field" key={key}><span>{label}</span><div className="input-unit"><input type="number" min="0" step="0.1" value={food[key]} onChange={(event) => setFood({ ...food, [key]: event.target.value })} placeholder="0" /><i>g</i></div></label>
                ))}
              </div>
              <label className="save-food-option"><input type="checkbox" checked={saveFood} onChange={(event) => setSaveFood(event.target.checked)} /><span className="custom-checkbox"><Check size={12} /></span><span>Lưu vào món hay ăn</span></label>
              {error && <div className="notice notice-error compact-notice" role="alert">{error}</div>}
              <button className="button button-primary full-button" type="submit" disabled={saving}><Plus size={17} />{saving ? 'Đang thêm...' : 'Thêm vào nhật ký'}</button>
            </form>
          </section>

          <section className="panel saved-foods-panel">
            <div className="panel-heading">
              <div><h2>Món hay ăn</h2><p>Chạm để thêm ngay vào hôm nay</p></div>
              <span className="saved-count">{savedFoods.length}</span>
            </div>
            {savedFoods.length ? (
              <div className="saved-food-list">
                {savedFoods.map((item) => (
                  <button type="button" className="saved-food-chip" key={item.id} onClick={() => addQuickFood(item)}>
                    <span><strong>{item.name}</strong><small>{item.calories} kcal</small></span><Plus size={16} />
                  </button>
                ))}
              </div>
            ) : <div className="saved-empty"><span>⭐</span><p>Món ăn bạn lưu sẽ xuất hiện ở đây.</p></div>}
          </section>
        </aside>
      </div>
    </section>
  )
}
