import { useEffect, useState } from 'react'
import { HelpCircle, X } from 'lucide-react'
import { playClick } from '../utils/sound'

const helpContent = {
  water: {
    title: 'Mục tiêu nước uống',
    body: (
      <>
        <p><strong>Cách tính:</strong> Mặc định lấy cân nặng hiện tại (kg) × 35 ml. Ví dụ: 70 kg cần khoảng 2.450 ml/ngày.</p>
        <p><strong>Vai trò:</strong> Nước chiếm khoảng 70% khối lượng cơ bắp, giúp duy trì sức bền khi tập, hỗ trợ trao đổi chất và giảm cảm giác thèm ăn giả.</p>
        <p><strong>Lưu ý:</strong> Nếu tập ra nhiều mồ hôi hoặc trời nóng, nên uống thêm 300–500 ml. Bạn có thể chỉnh mục tiêu trong tab Hồ sơ.</p>
      </>
    ),
  },
  micronutrients: {
    title: 'Vi chất & rau quả',
    body: (
      <>
        <p><strong>Cách hoạt động:</strong> Checklist giúp kiểm soát nhanh 3 nhóm nguồn cung cấp vi chất thiết yếu mỗi ngày, thay vì phải đếm từng miligam vitamin.</p>
        <p><strong>Rau xanh:</strong> Ăn ít nhất 200–300g rau như cải, súp lơ, rau muống, xà lách để bổ sung chất xơ, kali, magie và vitamin nhóm B.</p>
        <p><strong>Trái cây:</strong> Ăn 1–2 phần mỗi ngày, chẳng hạn chuối, cam, ổi, táo hoặc bưởi để bổ sung vitamin C và chất chống oxy hóa.</p>
        <p><strong>Vitamin / TPBS:</strong> Nếu bận rộn, ít ăn rau quả, có thể cân nhắc multivitamin, vitamin D3+K2 hoặc dầu cá (Omega-3).</p>
      </>
    ),
  },
}

export default function DailyStatsHelp({ kind }) {
  const [isOpen, setIsOpen] = useState(false)
  const content = helpContent[kind]

  useEffect(() => {
    if (!isOpen) return undefined
    function handleKeyDown(event) {
      if (event.key === 'Escape') setIsOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  function openHelp() {
    playClick()
    setIsOpen(true)
  }

  return (
    <>
      <button className="daily-help-button" type="button" onClick={openHelp} aria-label={`Giải thích: ${content.title}`} title={content.title}>
        <HelpCircle size={16} />
      </button>
      {isOpen && (
        <div className="daily-help-backdrop" role="presentation" onClick={() => setIsOpen(false)}>
          <section className="daily-help-modal" role="dialog" aria-modal="true" aria-labelledby={`help-${kind}-title`} onClick={(event) => event.stopPropagation()}>
            <header>
              <h2 id={`help-${kind}-title`}>{content.title}</h2>
              <button type="button" onClick={() => setIsOpen(false)} aria-label="Đóng giải thích"><X size={18} /></button>
            </header>
            <div className="daily-help-content">{content.body}</div>
            <button className="daily-help-dismiss" type="button" onClick={() => setIsOpen(false)}>Đóng</button>
          </section>
        </div>
      )}
    </>
  )
}
