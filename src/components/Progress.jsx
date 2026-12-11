import { useMemo, useState } from 'react'
import { Activity, ArrowDownRight, ArrowUpRight, CalendarDays, Scale, Sparkles } from 'lucide-react'
import {
  CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { dateKey, getWeightSuggestion } from '../utils/nutrition'
import { playError, playSuccess } from '../utils/sound'

function WeightTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tooltip">
      <span>{new Date(`${label}T00:00:00`).toLocaleDateString('vi-VN', { day: 'numeric', month: 'short' })}</span>
      <strong>{payload[0].value} kg</strong>
    </div>
  )
}

export default function Progress({ profile, weightLogs, onSaveWeight, saving }) {
  const [weight, setWeight] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [today] = useState(() => dateKey(new Date()))
  const todayLog = weightLogs.find((item) => item.date === today)
  const chartData = useMemo(() => weightLogs
    .filter((item) => Number(item.weight) > 0)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((item) => ({ ...item, weight: Number(item.weight) })), [weightLogs])
  const suggestion = getWeightSuggestion(weightLogs, profile.goal)
  const latestWeight = todayLog?.weight || chartData[chartData.length - 1]?.weight || profile.currentWeight
  const initialWeight = chartData[0]?.weight || profile.currentWeight
  const weightDifference = latestWeight && initialWeight ? Number(latestWeight) - Number(initialWeight) : 0

  async function submit(event) {
    event.preventDefault()
    const parsedWeight = Number(weight)
    if (!parsedWeight || parsedWeight < 30 || parsedWeight > 300) {
      setError('Vui lòng nhập cân nặng hợp lệ trong khoảng 30–300 kg.')
      playError()
      return
    }
    try {
      await onSaveWeight(parsedWeight, today)
      setError('')
      setSaved(true)
      setWeight('')
      playSuccess()
      window.setTimeout(() => setSaved(false), 2500)
    } catch {
      setError('Chưa thể lưu cân nặng. Vui lòng thử lại.')
      playError()
    }
  }

  return (
    <section className="progress-page">
      <header className="page-heading progress-heading">
        <div className="heading-icon"><Activity size={20} /></div>
        <div><span className="eyebrow">NHÌN LẠI HÀNH TRÌNH</span><h1>Tiến độ</h1><p>Thay đổi nhỏ, kết quả bền lâu.</p></div>
      </header>

      <div className="progress-summary-grid">
        <article className="panel weight-summary-card">
          <div className="summary-icon mint"><Scale size={19} /></div>
          <span className="summary-label">Cân nặng gần nhất</span>
          <strong>{latestWeight ? `${latestWeight} kg` : '—'}</strong>
          <span className={`summary-foot ${weightDifference > 0 ? 'warm-text' : ''}`}>
            {weightDifference < 0 ? <ArrowDownRight size={15} /> : weightDifference > 0 ? <ArrowUpRight size={15} /> : <Activity size={15} />}
            {weightDifference ? `${Math.abs(weightDifference).toFixed(1)} kg từ mốc đầu` : 'Bắt đầu ghi nhận cân nặng'}
          </span>
        </article>
        <article className="panel target-summary-card">
          <div className="summary-icon peach"><Sparkles size={18} /></div>
          <span className="summary-label">Mục tiêu của bạn</span>
          <strong>{profile.targetWeight || '—'} <small>kg</small></strong>
          <span className="summary-foot">Còn {Math.abs(Number(profile.targetWeight || 0) - Number(latestWeight || 0)).toFixed(1)} kg đến mục tiêu</span>
        </article>
        <form className="panel weight-entry-card" onSubmit={submit}>
          <span className="summary-label">Cập nhật cân nặng hôm nay</span>
          <div className="weight-entry-row"><div className="input-unit"><input type="number" min="30" max="300" step="0.1" value={weight} onChange={(event) => setWeight(event.target.value)} placeholder={todayLog ? String(todayLog.weight) : 'Ví dụ: 62.5'} /><i>kg</i></div><button className="button button-primary" type="submit" disabled={saving}>{saved ? 'Đã lưu' : saving ? 'Đang lưu' : 'Lưu'}</button></div>
          {error && <span className="inline-error" role="alert">{error}</span>}
          <span className="weight-entry-hint"><CalendarDays size={13} /> Lưu theo ngày, chỉ giữ mốc mới nhất</span>
        </form>
      </div>

      <section className="panel chart-panel">
        <div className="panel-heading">
          <div><h2>Biến động cân nặng</h2><p>Theo dõi xu hướng qua từng ngày</p></div>
          <span className="chart-legend"><i /> Cân nặng <i className="target-legend" /> Mục tiêu</span>
        </div>
        {chartData.length ? (
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 14, right: 12, left: -18, bottom: 4 }}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="4 5" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(value) => new Date(`${value}T00:00:00`).toLocaleDateString('vi-VN', { day: 'numeric', month: 'short' })} tickLine={false} axisLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} minTickGap={24} />
                <YAxis domain={['dataMin - 2', 'dataMax + 2']} tickLine={false} axisLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={(value) => `${value}`} />
                <Tooltip
                  content={<WeightTooltip />}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    color: '#f8fafc',
                    borderRadius: '0.5rem',
                  }}
                />
                {profile.targetWeight && <ReferenceLine y={Number(profile.targetWeight)} stroke="#fbbf24" strokeDasharray="5 5" />}
                <Line type="monotone" dataKey="weight" stroke="#34d399" strokeWidth={3} dot={{ r: 4, fill: '#34d399', stroke: '#0f172a', strokeWidth: 2 }} activeDot={{ r: 6, fill: '#34d399', stroke: '#0f172a', strokeWidth: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="empty-chart"><span className="empty-illustration"><Activity size={23} /></span><strong>Hành trình của bạn bắt đầu từ đây</strong><span>Ghi lại cân nặng hôm nay để xem biểu đồ tiến độ.</span></div>
        )}
      </section>

      <section className={`suggestion-card ${suggestion ? 'suggestion-active' : ''}`}>
        <span className="suggestion-icon"><Sparkles size={18} /></span>
        <div><span className="eyebrow">GỢI Ý ĐIỀU CHỈNH THÔNG MINH</span><p>{suggestion || 'Hãy ghi nhận cân nặng đều đặn trong 14 ngày để nhận gợi ý phù hợp với mục tiêu của bạn.'}</p></div>
        <span className="suggestion-sparkle">✳</span>
      </section>
    </section>
  )
}
