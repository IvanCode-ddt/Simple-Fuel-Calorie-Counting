import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import {
  Activity, CalendarDays, Dumbbell, Flame, LogOut, Menu, UserRound, X,
} from 'lucide-react'
import AuthScreen from './components/AuthScreen'
import DailyTracker from './components/DailyTracker'
import ProfileForm from './components/ProfileForm'
import { allowedEmails, isFirebaseConfigured } from './firebaseConfig'
import { dateKey } from './utils/nutrition'
import './App.css'

const Progress = lazy(() => import('./components/Progress'))

const navigation = [
  { id: 'today', label: 'Hôm nay', icon: CalendarDays },
  { id: 'progress', label: 'Tiến độ', icon: Activity },
  { id: 'profile', label: 'Hồ sơ', icon: UserRound },
  { id: 'workout', label: 'Lịch tập', icon: Dumbbell, soon: true },
]

function ComingSoon() {
  return (
    <section className="coming-page">
      <div className="coming-art"><span className="coming-sun" /><span className="coming-hill hill-one" /><span className="coming-hill hill-two" /><Dumbbell size={36} /></div>
      <span className="eyebrow">ĐANG ĐƯỢC CHUẨN BỊ</span>
      <h1>Lịch tập của bạn<br />sắp xuất hiện<span className="heading-period">.</span></h1>
      <p>Chúng mình đang xây dựng những kế hoạch tập luyện nhẹ nhàng, phù hợp với mục tiêu và nhịp sống của bạn.</p>
      <span className="coming-pill"><Flame size={15} /> Coming Soon</span>
    </section>
  )
}

function Brand() {
  return <a className="brand" href="#" onClick={(event) => event.preventDefault()} aria-label="Simple Fuel"><span className="brand-symbol"><Flame size={18} fill="currentColor" /></span><span>simple<span>fuel</span></span></a>
}

function App() {
  const [user, setUser] = useState(null)
  const [services, setServices] = useState(null)
  const [authLoading, setAuthLoading] = useState(isFirebaseConfigured)
  const [signInLoading, setSignInLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [appError, setAppError] = useState('')
  const [profile, setProfile] = useState(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingFood, setSavingFood] = useState(false)
  const [savingWeight, setSavingWeight] = useState(false)
  const [logs, setLogs] = useState([])
  const [savedFoods, setSavedFoods] = useState([])
  const [weightLogs, setWeightLogs] = useState([])
  const [activeTab, setActiveTab] = useState('today')
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()))
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (!isFirebaseConfigured) return undefined
    let cancelled = false
    let unsubscribe
    import('./firebase')
      .then(({ initializeFirebase }) => initializeFirebase())
      .then((loadedServices) => {
        if (cancelled || !loadedServices) return
        setServices(loadedServices)
        unsubscribe = loadedServices.authSdk.onAuthStateChanged(loadedServices.auth, async (currentUser) => {
          if (!currentUser) {
            setUser(null)
            setProfile(null)
            setLogs([])
            setSavedFoods([])
            setWeightLogs([])
            setAuthLoading(false)
            return
          }
          const email = currentUser.email?.trim().toLowerCase() || ''
          if (!allowedEmails.includes(email)) {
            setAuthError('Tài khoản của bạn chưa được cấp quyền truy cập Simple-Fuel.')
            setUser(null)
            try {
              await loadedServices.authSdk.signOut(loadedServices.auth)
            } catch (error) {
              setAuthError(`Không thể kết thúc phiên đăng nhập: ${error.message}`)
            }
            setAuthLoading(false)
            return
          }
          setAuthError('')
          setUser(currentUser)
          setProfileLoading(true)
          setAuthLoading(false)
        })
      })
      .catch((error) => {
        setAuthError(`Không thể khởi tạo Firebase: ${error.message}`)
        setAuthLoading(false)
      })
    return () => {
      cancelled = true
      unsubscribe?.()
    }
  }, [])

  useEffect(() => {
    if (!user || !services?.db) return undefined
    const { db, firestoreSdk } = services

    const profileUnsubscribe = firestoreSdk.onSnapshot(firestoreSdk.doc(db, 'users', user.uid), (snapshot) => {
      if (snapshot.exists()) {
        setProfile(snapshot.data())
      } else {
        setProfile(null)
        setActiveTab('profile')
      }
      setProfileLoading(false)
    }, (error) => {
      setAppError(`Không thể tải hồ sơ: ${error.message}`)
      setProfileLoading(false)
    })
    const foodUnsubscribe = firestoreSdk.onSnapshot(firestoreSdk.collection(db, 'users', user.uid, 'foodLogs'), (snapshot) => {
      setLogs(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
    }, (error) => setAppError(`Không thể tải nhật ký ăn uống: ${error.message}`))
    const savedFoodUnsubscribe = firestoreSdk.onSnapshot(firestoreSdk.collection(db, 'users', user.uid, 'savedFoods'), (snapshot) => {
      setSavedFoods(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
    }, (error) => setAppError(`Không thể tải món ăn đã lưu: ${error.message}`))
    const weightUnsubscribe = firestoreSdk.onSnapshot(firestoreSdk.collection(db, 'users', user.uid, 'weightLogs'), (snapshot) => {
      setWeightLogs(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
    }, (error) => setAppError(`Không thể tải lịch sử cân nặng: ${error.message}`))
    return () => {
      profileUnsubscribe()
      foodUnsubscribe()
      savedFoodUnsubscribe()
      weightUnsubscribe()
    }
  }, [user, services])

  const selectedLogs = useMemo(
    () => logs.filter((item) => item.date === selectedDate).sort((a, b) => {
      const first = a.createdAt?.toMillis?.() || 0
      const second = b.createdAt?.toMillis?.() || 0
      return first - second
    }),
    [logs, selectedDate],
  )

  async function handleSignIn() {
    if (!services?.auth || !allowedEmails.length) return
    setSignInLoading(true)
    setAuthError('')
    try {
      const result = await services.authSdk.signInWithPopup(services.auth, services.googleProvider)
      const email = result.user.email?.trim().toLowerCase() || ''
      if (!allowedEmails.includes(email)) {
        setAuthError('Tài khoản của bạn chưa được cấp quyền truy cập Simple-Fuel.')
        await services.authSdk.signOut(services.auth)
      } else {
        setProfileLoading(true)
        setUser(result.user)
      }
    } catch (error) {
      setAuthError(`Không thể đăng nhập bằng Google: ${error.message}`)
    } finally {
      setSignInLoading(false)
    }
  }

  async function handleSignOut() {
    if (!services?.auth) return
    try {
      await services.authSdk.signOut(services.auth)
      setProfile(null)
      setActiveTab('today')
      setAppError('')
    } catch (error) {
      setAppError(`Không thể đăng xuất: ${error.message}`)
    }
  }

  async function saveProfile(values) {
    if (!services?.db || !user) throw new Error('Dịch vụ lưu trữ chưa sẵn sàng.')
    setSavingProfile(true)
    try {
      await services.firestoreSdk.setDoc(services.firestoreSdk.doc(services.db, 'users', user.uid), {
        ...values, updatedAt: services.firestoreSdk.serverTimestamp(),
      }, { merge: true })
      setActiveTab('today')
    } catch (error) {
      setAppError(`Không thể lưu hồ sơ: ${error.message}`)
      throw error
    } finally {
      setSavingProfile(false)
    }
  }

  async function addFood(values, date) {
    if (!services?.db || !user) throw new Error('Dịch vụ lưu trữ chưa sẵn sàng.')
    setSavingFood(true)
    try {
      await services.firestoreSdk.addDoc(
        services.firestoreSdk.collection(services.db, 'users', user.uid, 'foodLogs'),
        { ...values, date, createdAt: services.firestoreSdk.serverTimestamp() },
      )
    } catch (error) {
      setAppError(`Không thể thêm món ăn: ${error.message}`)
      throw error
    } finally {
      setSavingFood(false)
    }
  }

  async function saveFood(values) {
    if (!services?.db || !user) throw new Error('Dịch vụ lưu trữ chưa sẵn sàng.')
    try {
      await services.firestoreSdk.addDoc(
        services.firestoreSdk.collection(services.db, 'users', user.uid, 'savedFoods'),
        values,
      )
    } catch (error) {
      setAppError(`Không thể lưu món ăn: ${error.message}`)
      throw error
    }
  }

  async function addSavedFood(food, date) {
    return addFood({
      name: food.name,
      calories: Number(food.calories),
      protein: Number(food.protein),
      carbs: Number(food.carbs),
      fat: Number(food.fat),
    }, date)
  }

  async function deleteFood(logId) {
    if (!services?.db || !user) return
    try {
      await services.firestoreSdk.deleteDoc(
        services.firestoreSdk.doc(services.db, 'users', user.uid, 'foodLogs', logId),
      )
    } catch (error) {
      setAppError(`Không thể xóa món ăn: ${error.message}`)
    }
  }

  async function saveWeight(weight, date) {
    if (!services?.db || !user) throw new Error('Dịch vụ lưu trữ chưa sẵn sàng.')
    setSavingWeight(true)
    try {
      await Promise.all([
        services.firestoreSdk.setDoc(
          services.firestoreSdk.doc(services.db, 'users', user.uid, 'weightLogs', date),
          { date, weight, updatedAt: services.firestoreSdk.serverTimestamp() },
        ),
        services.firestoreSdk.setDoc(
          services.firestoreSdk.doc(services.db, 'users', user.uid),
          { currentWeight: weight, updatedAt: services.firestoreSdk.serverTimestamp() },
          { merge: true },
        ),
      ])
    } catch (error) {
      setAppError(`Không thể cập nhật cân nặng: ${error.message}`)
      throw error
    } finally {
      setSavingWeight(false)
    }
  }

  if (authLoading) {
    return <main className="loading-screen"><span className="loading-mark"><Flame size={22} fill="currentColor" /></span><span>Đang mở Simple Fuel...</span></main>
  }
  if (!user) {
    return <AuthScreen
      onSignIn={handleSignIn}
      loading={signInLoading}
      error={authError}
      firebaseReady={isFirebaseConfigured && Boolean(services)}
      allowlistReady={allowedEmails.length > 0}
    />
  }
  if (profileLoading) {
    return <main className="loading-screen"><span className="loading-mark"><Flame size={22} fill="currentColor" /></span><span>Đang tải hồ sơ của bạn...</span></main>
  }

  const userName = user.displayName?.split(' ')[0] || 'Bạn'
  const needsProfile = !profile

  function navigate(tab) {
    setActiveTab(tab)
    setMenuOpen(false)
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <Brand />
          {!needsProfile && (
            <nav className="desktop-nav" aria-label="Điều hướng chính">
              {navigation.map(({ id, label, icon: Icon, soon }) => (
                <button className={`nav-item ${activeTab === id ? 'active' : ''}`} type="button" onClick={() => navigate(id)} key={id}>
                  <Icon size={16} /><span>{label}</span>{soon && <small>Coming Soon</small>}
                </button>
              ))}
            </nav>
          )}
          <div className="account-area">
            <span className="account-greeting">Xin chào, <strong>{userName}</strong></span>
            <button type="button" className="avatar-button" onClick={() => navigate('profile')} aria-label="Mở hồ sơ">
              {user.photoURL ? <img src={user.photoURL} alt="" /> : <UserRound size={17} />}
            </button>
            <button type="button" className="sign-out-button" onClick={handleSignOut} aria-label="Đăng xuất"><LogOut size={17} /></button>
            {!needsProfile && <button className="mobile-menu-button" type="button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Mở menu">{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>}
          </div>
        </div>
        {menuOpen && !needsProfile && (
          <nav className="mobile-dropdown" aria-label="Điều hướng di động">
            {navigation.map(({ id, label, icon: Icon, soon }) => <button type="button" key={id} onClick={() => navigate(id)}><Icon size={17} />{label}{soon && <small>Coming Soon</small>}</button>)}
          </nav>
        )}
      </header>

      {appError && <div className="global-error" role="alert"><span>{appError}</span><button type="button" onClick={() => setAppError('')} aria-label="Đóng thông báo"><X size={16} /></button></div>}
      <main className={`main-content ${needsProfile ? 'first-profile-content' : ''}`}>
        {needsProfile || activeTab === 'profile' ? (
          <ProfileForm key={profile ? 'existing-profile' : 'new-profile'} profile={profile || {}} user={user} onSave={saveProfile} onCancel={profile ? () => navigate('today') : undefined} saving={savingProfile} />
        ) : activeTab === 'today' ? (
          <DailyTracker
            profile={profile}
            logs={selectedLogs}
            savedFoods={savedFoods}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            onAddFood={addFood}
            onDeleteFood={deleteFood}
            onSaveFood={saveFood}
            onQuickAddFood={addSavedFood}
            saving={savingFood}
          />
        ) : activeTab === 'progress' ? (
          <Suspense fallback={<div className="loading-screen panel-loading">Đang mở biểu đồ...</div>}>
            <Progress profile={profile} weightLogs={weightLogs} onSaveWeight={saveWeight} saving={savingWeight} />
          </Suspense>
        ) : <ComingSoon />}
      </main>
      {!needsProfile && (
        <nav className="mobile-tab-bar" aria-label="Điều hướng chính">
          {navigation.map(({ id, label, icon: Icon, soon }) => (
            <button type="button" key={id} className={activeTab === id ? 'active' : ''} onClick={() => navigate(id)}>
              <span className="mobile-tab-icon"><Icon size={19} />{soon && <i />}</span><small>{label}</small>
            </button>
          ))}
        </nav>
      )}
      <footer className="app-footer"><Brand /><span>Nuôi dưỡng phiên bản khỏe mạnh hơn của bạn.</span><button type="button" onClick={handleSignOut}><LogOut size={14} /> Đăng xuất</button></footer>
    </div>
  )
}

export default App
