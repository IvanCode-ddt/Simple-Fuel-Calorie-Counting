import { useEffect, useRef, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { playClick, playPop } from '../utils/sound'

const MIN_WEEK = 1
const MAX_WEEK = 150
const ITEM_HEIGHT = 36

function clampWeek(value) {
  return Math.min(MAX_WEEK, Math.max(MIN_WEEK, Math.round(Number(value) || MIN_WEEK)))
}

export default function WeekWheelPicker({
  value,
  safetyBand,
  direction,
  weeklyKg,
  estimatedDate,
  minSafeWeeks,
  isUnsafe,
  onChange,
  onApplySafe,
}) {
  const wheelRef = useRef(null)
  const selectedWeekRef = useRef(clampWeek(value))
  const wheelInitialized = useRef(false)
  const isProgrammaticScrollRef = useRef(false)
  const programmaticTimerRef = useRef(null)
  const dragRef = useRef(null)
  const selectedWeek = clampWeek(value)
  const [inputValue, setInputValue] = useState(String(selectedWeek))
  const [lastSelectedWeek, setLastSelectedWeek] = useState(selectedWeek)
  const [isDragging, setIsDragging] = useState(false)

  if (selectedWeek !== lastSelectedWeek) {
    setLastSelectedWeek(selectedWeek)
    setInputValue(String(selectedWeek))
  }

  function releaseProgrammaticScroll() {
    window.clearTimeout(programmaticTimerRef.current)
    programmaticTimerRef.current = window.setTimeout(() => {
      isProgrammaticScrollRef.current = false
    }, 140)
  }

  function scrollToWeek(week, behavior = 'smooth') {
    const targetWeek = clampWeek(week)
    isProgrammaticScrollRef.current = true
    selectedWeekRef.current = targetWeek
    wheelRef.current?.scrollTo({
      top: (targetWeek - 1) * ITEM_HEIGHT,
      behavior,
    })
    releaseProgrammaticScroll()
  }

  useEffect(() => {
    if (!wheelInitialized.current || selectedWeekRef.current !== selectedWeek) {
      wheelInitialized.current = true
      scrollToWeek(selectedWeek)
    }
  }, [selectedWeek])

  useEffect(() => () => window.clearTimeout(programmaticTimerRef.current), [])

  function handleScroll(event) {
    if (isProgrammaticScrollRef.current) {
      releaseProgrammaticScroll()
      return
    }
    const week = clampWeek(Math.round(event.currentTarget.scrollTop / ITEM_HEIGHT) + 1)
    if (week === selectedWeekRef.current) return
    selectedWeekRef.current = week
    setInputValue(String(week))
    playClick()
    onChange(week)
  }

  function snapToNearestWeek() {
    const week = clampWeek(Math.round((wheelRef.current?.scrollTop || 0) / ITEM_HEIGHT) + 1)
    if (week !== selectedWeekRef.current) {
      selectedWeekRef.current = week
      setInputValue(String(week))
      onChange(week)
    }
    scrollToWeek(week)
  }

  function startMouseDrag(event) {
    if (event.button !== 0) return
    event.preventDefault()
    dragRef.current = { pointerY: event.clientY, scrollTop: event.currentTarget.scrollTop }
    setIsDragging(true)
  }

  function moveMouseDrag(event) {
    if (!dragRef.current || !wheelRef.current) return
    event.preventDefault()
    wheelRef.current.scrollTop = dragRef.current.scrollTop - (event.clientY - dragRef.current.pointerY)
  }

  function endMouseDrag() {
    if (!dragRef.current) return
    dragRef.current = null
    setIsDragging(false)
    snapToNearestWeek()
  }

  function updateFromInput(rawValue) {
    setInputValue(rawValue)
    if (rawValue === '') return
    const parsed = Number(rawValue)
    if (!Number.isFinite(parsed)) return
    const week = clampWeek(parsed)
    if (week !== selectedWeekRef.current) {
      onChange(week)
    }
  }

  function finishInput() {
    const week = clampWeek(inputValue)
    setInputValue(String(week))
    if (week !== selectedWeekRef.current) {
      onChange(week)
    }
  }

  function stepWeek(step) {
    const week = clampWeek(selectedWeek + step)
    if (week === selectedWeek) return
    playClick()
    onChange(week)
  }

  function applySafeWeeks() {
    if (!minSafeWeeks || minSafeWeeks > MAX_WEEK) return
    const safeWeek = clampWeek(minSafeWeeks)
    playPop()
    setInputValue(String(safeWeek))
    selectedWeekRef.current = safeWeek
    onApplySafe(safeWeek)
    scrollToWeek(safeWeek)
  }

  return (
    <div className={`week-picker week-picker-${safetyBand}`}>
      <div className="week-picker-main">
        <div className="week-picker-control">
          <div className={`week-wheel-wrap ${isDragging ? 'is-dragging' : ''}`}>
            <div className="week-wheel-fade week-wheel-fade-top" aria-hidden="true" />
            <div className="week-wheel-fade week-wheel-fade-bottom" aria-hidden="true" />
            <div className="week-wheel-selection" aria-hidden="true" />
            <div
              ref={wheelRef}
              className="week-wheel"
              role="listbox"
              aria-label="Chọn số tuần"
              aria-activedescendant={`week-option-${selectedWeek}`}
              tabIndex={0}
              onScroll={handleScroll}
              onMouseDown={startMouseDrag}
              onMouseMove={moveMouseDrag}
              onMouseUp={endMouseDrag}
              onMouseLeave={endMouseDrag}
            >
              <div className="week-wheel-spacer" aria-hidden="true" />
              {Array.from({ length: MAX_WEEK }, (_, index) => {
                const week = index + 1
                const distance = Math.abs(week - selectedWeek)
                return (
                  <div
                    className={`week-wheel-item ${week === selectedWeek ? 'selected' : ''} ${distance === 1 ? 'near' : distance > 1 ? 'far' : ''}`}
                    id={`week-option-${week}`}
                    role="option"
                    aria-selected={week === selectedWeek}
                    key={week}
                  >
                    {week}
                  </div>
                )
              })}
              <div className="week-wheel-spacer" aria-hidden="true" />
            </div>
          </div>
          <div className="week-number-control">
            <label htmlFor="target-weeks">Số tuần</label>
            <div className="week-number-stepper">
              <button type="button" onClick={() => stepWeek(-1)} aria-label="Giảm một tuần"><Minus size={15} /></button>
              <input
                id="target-weeks"
                type="number"
                min={MIN_WEEK}
                max={MAX_WEEK}
                step="1"
                value={inputValue}
                onChange={(event) => updateFromInput(event.target.value)}
                onBlur={finishInput}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur()
                }}
                aria-label="Số tuần dự tính"
              />
              <button type="button" onClick={() => stepWeek(1)} aria-label="Tăng một tuần"><Plus size={15} /></button>
            </div>
            <span className="week-month-estimate">
              ~{(selectedWeek / 4.345).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tháng
            </span>
          </div>
        </div>
        <div className="week-picker-details">
          <p className="week-picker-estimate">
            <strong>~{weeklyKg.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg/tuần</strong>
            <span>•</span>
            <span>Đạt mục tiêu ngày {estimatedDate}</span>
          </p>
          {(isUnsafe || selectedWeek < minSafeWeeks) && (
            <div className="week-picker-warning" role="alert">
              <p>
                {direction === 'gain'
                  ? 'Tăng cân quá nhanh có thể vượt khả năng tổng hợp cơ, khiến phần năng lượng dư tích thành mỡ thừa.'
                  : 'Giảm cân quá nhanh có thể gây mất cơ, tụt trao đổi chất và mệt mỏi.'}
              </p>
              {minSafeWeeks > 0 && minSafeWeeks <= MAX_WEEK ? (
                <button type="button" onClick={applySafeWeeks}>
                  Đặt nhanh nhất trong ngưỡng an toàn ({minSafeWeeks} tuần)
                </button>
              ) : minSafeWeeks > MAX_WEEK ? (
                <strong>Thời gian an toàn tối thiểu là {minSafeWeeks} tuần; bộ chọn hiện hỗ trợ tối đa {MAX_WEEK} tuần.</strong>
              ) : (
                <strong>Với mức duy trì hiện tại, không có mức thâm hụt phù hợp với ngưỡng calo sàn an toàn.</strong>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
