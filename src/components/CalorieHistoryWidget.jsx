import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { Maximize2, X } from 'lucide-react'
import { playClick, playError } from '../utils/sound'

const Charts = lazy(() => import('./CalorieHistoryCharts'))

const ranges = [
  { id: 'week', label: '1 tuần qua', days: 7 },
  { id: 'month', label: '1 tháng qua', days: 30 },
  { id: 'quarter', label: '3 tháng qua', days: 90 },
  { id: 'year', label: '1 năm', days: 365 },
  { id: 'all', label: 'Toàn thời gian', days: null },
]

function toDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getRangeDates(range, today) {
  if (range.days === null) return { startDate: null, endDate: today }
  const start = new Date(`${today}T00:00:00`)
  start.setDate(start.getDate() - range.days + 1)
  return { startDate: toDateKey(start), endDate: today }
}

function makeDailyData(logs, range, today) {
  const totals = new Map()
  logs.forEach((log) => {
    totals.set(log.date, (totals.get(log.date) || 0) + Number(log.calories || 0))
  })

  const { startDate } = getRangeDates(range, today)
  const earliest = startDate || logs.reduce(
    (first, log) => (!first || log.date < first ? log.date : first),
    '',
  )
  if (!earliest) return []

  const date = new Date(`${earliest}T00:00:00`)
  const end = new Date(`${today}T00:00:00`)
  const data = []
  while (date <= end) {
    const key = toDateKey(date)
    data.push({ date: key, calories: Math.round(totals.get(key) || 0) })
    date.setDate(date.getDate() + 1)
  }
  return data
}

function formatCalories(value) {
  return Math.round(value).toLocaleString('vi-VN')
}

export default function CalorieHistoryWidget({ targetCalories, onLoadLogs, refreshKey }) {
  const [today] = useState(() => toDateKey(new Date()))
  const cacheRef = useRef({})
  const [isOpen, setIsOpen] = useState(false)
  const [activeRange, setActiveRange] = useState(ranges[0])
  const [chartData, setChartData] = useState([])
  const [miniData, setMiniData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const requestIdRef = useRef(0)
  const lastRefreshKeyRef = useRef(refreshKey)

  const loadRange = useCallback(async (range, isMini = false) => {
    const cacheKey = `${today}:${range.id}`
    if (cacheRef.current[cacheKey]) {
      if (isMini) setMiniData(cacheRef.current[cacheKey])
      setChartData(cacheRef.current[cacheKey])
      setLoading(false)
      setError('')
      return
    }

    const requestId = requestIdRef.current + 1
    requestIdRef.current = requestId
    setLoading(true)
    setError('')
    try {
      const { startDate, endDate } = getRangeDates(range, today)
      const logs = await onLoadLogs(startDate, endDate)
      const data = makeDailyData(logs, range, today)
      cacheRef.current[cacheKey] = data
      if (requestId === requestIdRef.current) {
        setChartData(data)
        if (isMini) setMiniData(data)
      }
    } catch (loadError) {
      if (requestId === requestIdRef.current) {
        setError(loadError.message || 'Không thể tải lịch sử calo.')
        playError()
      }
    } finally {
      if (requestId === requestIdRef.current) setLoading(false)
    }
  }, [onLoadLogs, today])

  useEffect(() => {
    if (lastRefreshKeyRef.current !== refreshKey) {
      cacheRef.current = {}
      lastRefreshKeyRef.current = refreshKey
      setActiveRange(ranges[0])
    }
    void loadRange(ranges[0], true)
  }, [loadRange, refreshKey])

  useEffect(() => {
    if (!isOpen) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen])

  function openModal() {
    playClick()
    setIsOpen(true)
    setActiveRange(ranges[0])
    if (cacheRef.current[`${today}:week`]) setChartData(cacheRef.current[`${today}:week`])
  }

  function selectRange(range) {
    playClick()
    setActiveRange(range)
    void loadRange(range)
  }

  const average = chartData.length
    ? chartData.reduce((sum, item) => sum + item.calories, 0) / chartData.length
    : 0
  const maximum = chartData.length ? Math.max(...chartData.map((item) => item.calories)) : 0
  const miniAverage = miniData.length
    ? miniData.reduce((sum, item) => sum + item.calories, 0) / miniData.length
    : 0

  return (
    <>
      <button className="calorie-history-mini group" type="button" onClick={openModal} aria-label="Mở biểu đồ lịch sử calories">
        <span className="calorie-history-mini-copy">
          <span className="calorie-history-mini-heading">
            <strong>7 ngày qua</strong>
            <span className="calorie-history-expand"><Maximize2 size={11} /> Mở rộng</span>
          </span>
          <span className="calorie-history-average">TB: {loading && !miniData.length ? '…' : error && !miniData.length ? '—' : `${formatCalories(miniAverage)} kcal`}</span>
        </span>
        <span className="calorie-history-sparkline">
          <Suspense fallback={<span className="calorie-history-chart-loading" />}>
            <Charts data={miniData} targetCalories={targetCalories} mini />
          </Suspense>
        </span>
      </button>

      {isOpen && (
        <div className="calorie-history-backdrop" role="presentation" onClick={() => setIsOpen(false)}>
          <section
            className="calorie-history-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="calorie-history-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="calorie-history-modal-heading">
              <div>
                <h2 id="calorie-history-title">Lịch sử calories</h2>
                <p>Tổng năng lượng đã ghi nhận mỗi ngày</p>
              </div>
              <button type="button" className="calorie-history-close" onClick={() => setIsOpen(false)} aria-label="Đóng biểu đồ"><X size={19} /></button>
            </header>

            <nav className="calorie-history-range-tabs" aria-label="Khoảng thời gian">
              {ranges.map((range) => (
                <button
                  type="button"
                  key={range.id}
                  className={activeRange.id === range.id ? 'active' : ''}
                  onClick={() => selectRange(range)}
                >
                  {range.label}
                </button>
              ))}
            </nav>

            <div className="calorie-history-stat-grid">
              <article><span>Trung bình/ngày</span><strong>{loading ? '…' : `${formatCalories(average)} kcal`}</strong></article>
              <article><span>Cao nhất</span><strong>{loading ? '…' : `${formatCalories(maximum)} kcal`}</strong></article>
              <article><span>Mục tiêu/ngày</span><strong>{targetCalories > 0 ? `${formatCalories(targetCalories)} kcal` : '—'}</strong></article>
            </div>

            {error ? (
              <p className="calorie-history-error" role="alert">{error}</p>
            ) : loading ? (
              <div className="calorie-history-loading">Đang tải dữ liệu calories...</div>
            ) : chartData.length ? (
              <div className="calorie-history-chart">
                <Suspense fallback={<div className="calorie-history-loading">Đang mở biểu đồ...</div>}>
                  <Charts data={chartData} targetCalories={targetCalories} area={activeRange.days === null || activeRange.days > 30} />
                </Suspense>
              </div>
            ) : (
              <div className="calorie-history-loading">Chưa có dữ liệu calories trong khoảng thời gian này.</div>
            )}
          </section>
        </div>
      )}
    </>
  )
}
