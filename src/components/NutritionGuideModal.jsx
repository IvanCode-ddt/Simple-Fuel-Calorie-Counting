import { useEffect, useState } from 'react'
import { BookOpen, X } from 'lucide-react'
import { playClick } from '../utils/sound'

const topics = [
  { id: 'all', label: 'Tất cả' },
  { id: 'macros', label: 'Calories & Macros' },
  { id: 'fiber-water', label: 'Chất xơ & Nước' },
  { id: 'micronutrients', label: 'Vitamin & Khoáng' },
  { id: 'pace', label: 'Tốc độ & Lộ trình' },
]

const micronutrients = [
  ['Vitamin nhóm B', 'Hỗ trợ chuyển hóa thức ăn thành năng lượng và góp phần giảm mệt mỏi.'],
  ['Vitamin D3 & Canxi', 'Hỗ trợ xương chắc khỏe, co cơ và duy trì hormone bình thường.'],
  ['Vitamin C & Kẽm (Zinc)', 'Hỗ trợ miễn dịch và quá trình phục hồi mô sau buổi tập.'],
  ['Magie & Điện giải', 'Kali, natri và magie hỗ trợ cân bằng dịch, chức năng cơ và chất lượng giấc ngủ.'],
]

export default function NutritionGuideModal({ onClose }) {
  const [activeTopic, setActiveTopic] = useState('all')

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  function chooseTopic(topic) {
    playClick()
    setActiveTopic(topic)
  }

  const showMacros = activeTopic === 'all' || activeTopic === 'macros'
  const showFiberWater = activeTopic === 'all' || activeTopic === 'fiber-water'
  const showMicronutrients = activeTopic === 'all' || activeTopic === 'micronutrients'
  const showPace = activeTopic === 'all' || activeTopic === 'pace'

  return (
    <div className="nutrition-guide-backdrop" role="presentation" onClick={onClose}>
      <section
        className="nutrition-guide-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="nutrition-guide-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="nutrition-guide-header">
          <div className="nutrition-guide-heading">
            <span className="nutrition-guide-icon"><BookOpen size={18} /></span>
            <div>
              <h2 id="nutrition-guide-title">Cẩm nang dinh dưỡng</h2>
              <p>Thông tin cơ bản để điều chỉnh bữa ăn và tập luyện</p>
            </div>
          </div>
          <button type="button" className="nutrition-guide-close" onClick={onClose} aria-label="Đóng cẩm nang"><X size={19} /></button>
        </header>

        <nav className="nutrition-guide-tabs" aria-label="Chủ đề cẩm nang">
          {topics.map((topic) => (
            <button
              className={activeTopic === topic.id ? 'active' : ''}
              type="button"
              key={topic.id}
              onClick={() => chooseTopic(topic.id)}
            >
              {topic.label}
            </button>
          ))}
        </nav>

        <div className="nutrition-guide-content">
          {showMacros && (
            <section className="guide-section">
              <h3>Calories &amp; cân bằng năng lượng</h3>
              <p>Năng lượng nạp vào so với năng lượng cơ thể tiêu thụ quyết định xu hướng cân nặng. Thâm hụt calo hỗ trợ giảm mỡ, dư nhẹ hỗ trợ tăng cơ, còn mức cân bằng giúp duy trì cân nặng.</p>
              <div className="guide-energy-facts">
                <span>1g Protein <strong>4 kcal</strong></span>
                <span>1g Carbs <strong>4 kcal</strong></span>
                <span>1g Fat <strong>9 kcal</strong></span>
              </div>
              <h3>Nhóm chất đa lượng (Macros)</h3>
              <div className="guide-macro-list">
                <article>
                  <h4>Protein (Đạm)</h4>
                  <p>Xây dựng và phục hồi cơ bắp. Mức tham khảo: <strong>1,6–2,2g/kg cân nặng/ngày</strong>.</p>
                  <small>Nguồn: ức gà, thịt bò nạc, trứng, cá, tôm, đậu hũ, sữa chua Hy Lạp, whey.</small>
                </article>
                <article>
                  <h4>Carbs (Tinh bột)</h4>
                  <p>Nhiên liệu chính cho buổi tập và não bộ. Ưu tiên nguồn hấp thu chậm để no lâu và hỗ trợ ổn định đường huyết.</p>
                  <small>Nguồn: cơm, khoai lang, yến mạch, bánh mì nguyên cám.</small>
                </article>
                <article>
                  <h4>Fat (Chất béo tốt)</h4>
                  <p>Hỗ trợ sản xuất hormone và hấp thu vitamin A, D, E, K. Mức tham khảo: <strong>0,7–1g/kg cân nặng/ngày</strong>.</p>
                  <small>Nguồn: lòng đỏ trứng, cá béo, quả bơ, dầu ô liu, các loại hạt.</small>
                </article>
              </div>
            </section>
          )}

          {showFiberWater && (
            <section className="guide-section">
              <h3>Chất xơ &amp; nước uống</h3>
              <div className="guide-macro-list">
                <article>
                  <h4>Chất xơ (Fiber)</h4>
                  <p>Nuôi lợi khuẩn đường ruột, làm chậm hấp thu đường và giúp no lâu khi ăn kiêng.</p>
                  <small>Mục tiêu tham khảo: khoảng 14g trên mỗi 1.000 kcal, thường vào khoảng 25–35g/ngày. Nguồn: rau xanh, trái cây, đậu và ngũ cốc.</small>
                </article>
                <article>
                  <h4>Nước uống</h4>
                  <p>Hỗ trợ sức mạnh cơ bắp, trao đổi chất và điều hòa thân nhiệt.</p>
                  <small>Mục tiêu tham khảo: 35–40ml/kg cân nặng/ngày; uống thêm khoảng 300–500ml khi tập ra nhiều mồ hôi.</small>
                </article>
              </div>
            </section>
          )}

          {showMicronutrients && (
            <section className="guide-section">
              <h3>Vitamin &amp; khoáng chất (Vi chất)</h3>
              <div className="guide-micronutrient-grid">
                {micronutrients.map(([name, description]) => (
                  <article key={name}>
                    <h4>{name}</h4>
                    <p>{description}</p>
                  </article>
                ))}
              </div>
              <p className="guide-practical-tip"><strong>Mẹo áp dụng:</strong> Ăn đa dạng 2–3 màu rau và trái cây mỗi ngày để bổ sung vi chất; không cần tính chi li từng miligam.</p>
            </section>
          )}

          {showPace && (
            <section className="guide-section">
              <h3>Tốc độ &amp; lộ trình</h3>
              <div className="guide-macro-list">
                <article>
                  <h4>Quy tắc 7.700 kcal</h4>
                  <p>Quy tắc ước tính thường dùng: 1 kg thay đổi trọng lượng cơ thể tương đương khoảng 7.700 kcal. Muốn giảm 1 kg mỡ trong một tuần cần thâm hụt xấp xỉ 1.100 kcal mỗi ngày — mức rất lớn và khó duy trì an toàn với nhiều người.</p>
                </article>
                <article>
                  <h4>Sự thật về giảm cân cấp tốc</h4>
                  <p>Khi cân giảm 2–3 kg/tuần, nhất là trong 1–2 tuần đầu, phần lớn mức giảm nhanh có thể đến từ nước và glycogen; một phần khối nạc cũng có thể mất. Tỷ lệ 70–80% chỉ là ước tính, thay đổi theo chế độ ăn và từng người.</p>
                  <p>Ăn kiêng quá gắt có thể kéo giảm BMR và hiệu suất tập, ảnh hưởng khối cơ, gây mệt mỏi, rụng tóc hoặc rối loạn nội tiết; cân nặng cũng dễ bật lại khi ăn bình thường. Tốc độ tham khảo thường là 0,5–1% cân nặng mỗi tuần (khoảng 0,3–0,8 kg/tuần tùy thể trạng).</p>
                </article>
                <article>
                  <h4>Sự thật về tăng cân nhanh</h4>
                  <p>Cơ thể có giới hạn tổng hợp cơ bắp tự nhiên. Ăn dư trên 500–600 kcal/ngày thường không làm cơ phát triển nhanh tương ứng; phần dư có thể tích thành mỡ.</p>
                  <p>Tốc độ tham khảo để tăng cơ sạch là 0,25–0,5% cân nặng mỗi tuần, tương đương khoảng 1–1,5 kg/tháng tùy người.</p>
                </article>
                <article>
                  <h4>Cân nặng dao động theo ngày là bình thường</h4>
                  <p>Cân có thể dao động ±0,5–1,5 kg sau một đêm do ăn mặn giữ nước, lượng tinh bột nạp vào hoặc thức ăn chưa tiêu hóa hết. Hãy xem xu hướng trung bình theo tuần thay vì kết luận từ một lần cân.</p>
                </article>
              </div>
            </section>
          )}
        </div>
      </section>
    </div>
  )
}
