import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle, Apple, ArrowLeft, ArrowRight, Beef, BookOpen, Check, ChevronDown, Droplet, Droplets, LoaderCircle, Plus, Sparkles, Trash2, Utensils, Zap,
} from 'lucide-react'
import { estimateNutrition } from '../utils/aiNutrition'
import { dateKey } from '../utils/nutrition'
import { playAiDone, playClick, playDelete, playError, playPop, playSuccess } from '../utils/sound'
import CalorieHistoryWidget from './CalorieHistoryWidget'
import DailyStatsHelp from './DailyStatsHelp'
import NutritionGuideModal from './NutritionGuideModal'

const blankFood = { name: '', calories: '', protein: '', carbs: '', fat: '', fiber: '' }
const emptyDailyStats = { waterMl: 0, veggies: false, fruit: false, supplement: false }
const macroInfo = [
  { key: 'calories', label: 'Năng lượng', unit: 'kcal', color: 'calories', Icon: Zap },
  { key: 'protein', label: 'Protein', unit: 'g', color: 'protein', Icon: Beef },
  { key: 'carbs', label: 'Carbs', unit: 'g', color: 'carbs' },
  { key: 'fat', label: 'Chất béo', unit: 'g', color: 'fat', Icon: Droplet },
]

function RiceBowlIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 10.5C6.3 7.2 8.6 5.5 12 5.5s5.7 1.7 7 5" />
      <path d="M3 12h18l-1.4 4.3a3 3 0 0 1-2.9 2H7.3a3 3 0 0 1-2.9-2L3 12Z" />
    </svg>
  )
}

function formatSelectedDate(value) {
  const date = new Date(`${value}T00:00:00`)
  return date.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

function formatHeaderDate(value) {
  const date = new Date(`${value}T00:00:00`)
  const formatted = date.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })
  return formatted.charAt(0).toLocaleUpperCase('vi-VN') + formatted.slice(1)
}

function normalizeDailyStats(stats = {}) {
  const waterMl = Number(stats.waterMl)
  return {
    waterMl: Number.isFinite(waterMl) && waterMl > 0 ? Math.round(waterMl) : 0,
    veggies: stats.veggies === true,
    fruit: stats.fruit === true,
    supplement: stats.supplement === true,
  }
}

function readDailyStatsCache(userId, date) {
  try {
    const stored = localStorage.getItem(`sf_stats_${userId}_${date}`)
    return stored ? normalizeDailyStats(JSON.parse(stored)) : emptyDailyStats
  } catch {
    return emptyDailyStats
  }
}

export default function DailyTracker({
  profile, userId, logs, calorieRefreshKey, savedFoods, selectedDate, setSelectedDate, onAddFood, onDeleteFood, onSaveFood, onQuickAddFood, onLoadCalorieLogs, onLoadDailyStats, onSaveDailyStats, saving,
}) {
  const [food, setFood] = useState(blankFood)
  const [saveFood, setSaveFood] = useState(false)
  const [error, setError] = useState('')
  const [aiDescription, setAiDescription] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const [guideOpen, setGuideOpen] = useState(false)
  const [today] = useState(() => dateKey(new Date()))
  const [dailyStats, setDailyStats] = useState(() => readDailyStatsCache(userId, selectedDate))
  const dailyStatsRef = useRef(dailyStats)
  const statsVersionRef = useRef({})
  const saveQueueRef = useRef(Promise.resolve())
  const [dailyStatsError, setDailyStatsError] = useState('')
  const totals = logs.reduce((sum, item) => ({
    calories: sum.calories + Number(item.calories || 0),
    protein: sum.protein + Number(item.protein || 0),
    carbs: sum.carbs + Number(item.carbs || 0),
    fat: sum.fat + Number(item.fat || 0),
    fiber: sum.fiber + Number(item.fiber || 0),
  }), { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 })
  const targets = {
    calories: Number(profile.targetCalories || 0),
    protein: Number(profile.targetProtein || 0),
    carbs: Number(profile.targetCarbs || 0),
    fat: Number(profile.targetFat || 0),
  }
  const targetCalories = Number(profile?.targetCalories) || 0
  const totalFiber = Math.round(totals.fiber)
  const targetFiber = Number(profile.targetFiber) > 0
    ? Math.round(Number(profile.targetFiber))
    : Math.max(20, Math.round((targetCalories / 1000) * 14))
  const targetWaterMl = Number(profile.targetWaterMl) > 0
    ? Math.round(Number(profile.targetWaterMl))
    : Math.round((Number(profile.currentWeight) || 65) * 35)
  const targetSummary = targetCalories > 0
    ? `Mục tiêu: ${targetCalories.toLocaleString('vi-VN')} kcal/ngày`
    : ''

  function selectDate(date) {
    const cachedStats = readDailyStatsCache(userId, date)
    dailyStatsRef.current = cachedStats
    setDailyStats(cachedStats)
    setDailyStatsError('')
    setSelectedDate(date)
  }

  useEffect(() => {
    const cachedStats = readDailyStatsCache(userId, selectedDate)
    const initialVersion = statsVersionRef.current[selectedDate] || 0
    let cancelled = false

    onLoadDailyStats(selectedDate)
      .then((remoteStats) => {
        if (cancelled || !remoteStats || (statsVersionRef.current[selectedDate] || 0) !== initialVersion) return
        const mergedStats = normalizeDailyStats({ ...cachedStats, ...remoteStats })
        dailyStatsRef.current = mergedStats
        setDailyStats(mergedStats)
        try {
          localStorage.setItem(`sf_stats_${userId}_${selectedDate}`, JSON.stringify(mergedStats))
        } catch (error) {
          setDailyStatsError(`Không thể lưu bản sao thống kê trên thiết bị: ${error.message}`)
        }
      })
      .catch((loadError) => {
        if (!cancelled) setDailyStatsError(loadError.message || 'Không thể tải thống kê trong ngày.')
      })

    return () => {
      cancelled = true
    }
  }, [onLoadDailyStats, selectedDate, userId])

  function updateDailyStats(patch) {
    const nextStats = normalizeDailyStats({ ...dailyStatsRef.current, ...patch })
    const version = (statsVersionRef.current[selectedDate] || 0) + 1
    statsVersionRef.current[selectedDate] = version
    dailyStatsRef.current = nextStats
    setDailyStats(nextStats)
    setDailyStatsError('')
    try {
      localStorage.setItem(`sf_stats_${userId}_${selectedDate}`, JSON.stringify(nextStats))
    } catch (error) {
      setDailyStatsError(`Không thể lưu bản sao thống kê trên thiết bị: ${error.message}`)
      playError()
    }
    saveQueueRef.current = saveQueueRef.current
      .catch(() => {})
      .then(() => onSaveDailyStats(selectedDate, nextStats))
      .catch((error) => {
        if (statsVersionRef.current[selectedDate] === version) {
          setDailyStatsError(error.message || 'Không thể đồng bộ thống kê trong ngày.')
        }
        playError()
      })
  }

  function changeWater(amount) {
    if (amount > 0) playPop()
    else playClick()
    updateDailyStats({ waterMl: Math.max(0, dailyStatsRef.current.waterMl + amount) })
  }

  function toggleDailyStat(field) {
    playPop()
    updateDailyStats({ [field]: !dailyStatsRef.current[field] })
  }
  function changeDate(amount) {
    playClick()
    const date = new Date(`${selectedDate}T00:00:00`)
    date.setDate(date.getDate() + amount)
    selectDate(dateKey(date))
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
    const invalidMacros = ['protein', 'carbs', 'fat'].some((key) => (
      food[key] === '' || !Number.isFinite(Number(food[key])) || Number(food[key]) < 0
    ))
    const invalidFiber = food.fiber !== '' && (!Number.isFinite(Number(food.fiber)) || Number(food.fiber) < 0)
    if (!food.name.trim() || !Number.isFinite(Number(food.calories)) || Number(food.calories) <= 0 || invalidMacros || invalidFiber) {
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
      fiber: Number(food.fiber || 0),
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
              <button className="today-button" type="button" onClick={() => { playClick(); selectDate(today) }}>Về hôm nay</button>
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
              onChange={(event) => selectDate(event.target.value)}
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
                    <div className="macro-topline">
                      <span className="macro-symbol">
                        {item.Icon ? <item.Icon size={16} strokeWidth={2} aria-hidden="true" /> : <RiceBowlIcon />}
                      </span>
                      <span className="macro-label">{item.label}</span>
                    </div>
                    <div className="macro-amount">{current.toLocaleString('vi-VN')}<small> / {target.toLocaleString('vi-VN')} {item.unit}</small></div>
                    <div className={`progress-track ${exceeded ? 'is-over' : ''}`}><span style={{ width: `${percent}%` }} /></div>
                    <span className={`macro-caption ${exceeded ? 'over-caption' : ''}`}>{exceeded ? 'Đã vượt mục tiêu' : `Còn ${Math.max(0, target - current).toLocaleString('vi-VN')} ${item.unit}`}</span>
                  </article>
                )
              })}
            </div>
            <div className="fiber-progress">
              <div><span>Chất xơ</span><strong>{totalFiber} / {targetFiber}g</strong></div>
              <div className="fiber-progress-track"><span style={{ width: `${Math.min((totalFiber / targetFiber) * 100, 100)}%` }} /></div>
            </div>
          </section>

          <section className="panel daily-stats-card">
            <div className="daily-stats-section water-section">
              <div className="daily-stats-title">
                <Droplets size={18} />
                <div className="daily-stats-title-copy">
                  <div className="daily-stats-title-line"><h2>Nước uống</h2><DailyStatsHelp kind="water" /></div>
                  <p>{dailyStats.waterMl.toLocaleString('vi-VN')} / {targetWaterMl.toLocaleString('vi-VN')} ml</p>
                </div>
              </div>
              <div className="water-progress-track">
                <span style={{ width: `${Math.min((dailyStats.waterMl / targetWaterMl) * 100, 100)}%` }} />
              </div>
              <div className="water-actions">
                <button type="button" onClick={() => changeWater(250)}>+250ml</button>
                <button type="button" onClick={() => changeWater(500)}>+500ml</button>
                <button className="water-decrease" type="button" onClick={() => changeWater(-250)} disabled={dailyStats.waterMl <= 0}>−250ml</button>
              </div>
            </div>
            <div className="daily-stats-section habit-section">
              <div className="daily-stats-title">
                <div className="daily-stats-title-copy">
                  <div className="daily-stats-title-line"><h2>Vi chất &amp; rau quả</h2><DailyStatsHelp kind="micronutrients" /></div>
                  <p>Checklist trong ngày</p>
                </div>
              </div>
              <div className="habit-chips">
                {[
                  ['veggies', 'Rau xanh'],
                  ['fruit', 'Trái cây'],
                  ['supplement', 'Vitamin / TPBS'],
                ].map(([field, label]) => (
                  <button
                    className={`habit-chip ${dailyStats[field] ? 'is-checked' : ''}`}
                    type="button"
                    key={field}
                    aria-pressed={dailyStats[field]}
                    onClick={() => toggleDailyStat(field)}
                  >
                    {dailyStats[field] && <Check size={13} />}
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {dailyStatsError && <p className="daily-stats-error" role="alert">{dailyStatsError}</p>}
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
                    <div className="food-log-name"><strong>{item.name}</strong><span>P {item.protein}g <i>·</i> C {item.carbs}g <i>·</i> B {item.fat}g <i>·</i> Xơ {item.fiber || 0}g</span></div>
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
              <button
                type="button"
                className="guide-trigger"
                title="Cẩm nang dinh dưỡng"
                aria-label="Mở Cẩm nang dinh dưỡng"
                onClick={() => {
                  playClick()
                  setGuideOpen(true)
                }}
              >
                <BookOpen size={15} /><span>Cẩm nang</span>
              </button>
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
                    placeholder="Ví dụ: 150g ức gà hấp cách thủy"
                    aria-label="Mô tả món ăn cần phân tích"
                  />
                  <button className="button button-primary ai-analyze-button" type="button" onClick={analyzeFood} disabled={aiLoading}>
                    {aiLoading ? <><LoaderCircle size={15} className="ai-spin" /> Đang tính...</> : <><Sparkles size={14} /> Phân tích</>}
                  </button>
                </div>
                <p className="ai-nutrition-warning">
                  <AlertCircle size={13} />
                  <span>
                    Hãy ghi thêm đơn vị đo lường như g, ml, mg để kết quả thêm chính xác. Hoặc mô tả rõ hơn về món ăn như: khoai tây luộc / khoai tây chiên / khoai tây hầm.
                    <br />
                    Lưu ý: AI tính dựa trên số liệu trung bình, không phải giá trị dinh dưỡng tuyệt đối của món bạn vừa ăn.
                  </span>
                </p>
              </div>
              {aiError && <p className="ai-nutrition-error" role="alert">{aiError}</p>}
              <label className="field"><span>Tên món ăn</span><input value={food.name} onChange={(event) => setFood({ ...food, name: event.target.value })} placeholder="Ví dụ: Cơm gà áp chảo" /></label>
              <label className="field"><span>Năng lượng</span><div className="input-unit"><input type="number" min="1" value={food.calories} onChange={(event) => setFood({ ...food, calories: event.target.value })} placeholder="0" /><i>kcal</i></div></label>
              <div className="quick-macro-fields">
                {[['protein', 'Protein'], ['carbs', 'Carbs'], ['fat', 'Chất béo'], ['fiber', 'Chất xơ']].map(([key, label]) => (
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
      {guideOpen && <NutritionGuideModal onClose={() => setGuideOpen(false)} />}
    </section>
  )
}
