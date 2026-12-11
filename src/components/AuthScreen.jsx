import { Flame, Leaf, ShieldCheck } from 'lucide-react'

export default function AuthScreen({ onSignIn, loading, error, firebaseReady, allowlistReady }) {
  return (
    <main className="auth-page">
      <div className="auth-orbit auth-orbit-one" />
      <div className="auth-orbit auth-orbit-two" />
      <section className="auth-card">
        <div className="brand-mark"><Flame size={25} fill="currentColor" /></div>
        <span className="eyebrow">ĂN TỐT HƠN, SỐNG KHỎE HƠN</span>
        <h1>Simple<span>Fuel</span></h1>
        <p className="auth-copy">Chăm sóc cơ thể mỗi ngày, bắt đầu từ những điều đơn giản.</p>
        <div className="auth-benefits">
          <div><span className="benefit-icon"><Leaf size={17} /></span><span>Theo dõi dinh dưỡng dễ dàng</span></div>
          <div><span className="benefit-icon"><ShieldCheck size={17} /></span><span>Dữ liệu riêng tư, an toàn</span></div>
        </div>
        {error && <div className="notice notice-error" role="alert">{error}</div>}
        {!firebaseReady && (
          <div className="notice notice-info">
            Thêm cấu hình Firebase vào tệp <code>.env</code> để bật đăng nhập.
          </div>
        )}
        {firebaseReady && !allowlistReady && (
          <div className="notice notice-info">
            Chưa có email được cấp quyền. Hãy cấu hình <code>VITE_ALLOWED_EMAILS</code>.
          </div>
        )}
        <button
          className="google-button"
          type="button"
          onClick={onSignIn}
          disabled={loading || !firebaseReady || !allowlistReady}
        >
          <span className="google-g">G</span>
          {loading ? 'Đang kết nối...' : 'Đăng nhập bằng Google'}
        </button>
        <p className="auth-footnote">Chỉ dành cho tài khoản được mời tham gia.</p>
      </section>
      <div className="auth-footer">Dinh dưỡng cân bằng · Tiến độ bền vững</div>
    </main>
  )
}
