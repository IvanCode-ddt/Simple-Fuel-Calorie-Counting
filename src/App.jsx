import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import {
  Activity, CalendarDays, Dumbbell, Flame, LogOut, Menu, Target, User, UserRound, Volume2, VolumeX, X,
} from 'lucide-react'
import AuthScreen from './components/AuthScreen'
import DailyTracker from './components/DailyTracker'
import ProfileForm from './components/ProfileForm'
import { allowedEmails, isFirebaseConfigured } from './firebaseConfig'
import { dateKey } from './utils/nutrition'
import { getSoundEnabled, playClick, playError, primeAudio, setSoundEnabled } from './utils/sound'
import './App.css'

const Progress = lazy(() => import('./components/Progress'))

const navigation = [
  { id: 'today', label: 'Hôm nay', icon: CalendarDays },
  { id: 'progress', label: 'Tiến độ', icon: Activity },
  { id: 'profile', label: 'Hồ sơ', icon: User },
  { id: 'goals', label: 'Mục tiêu', icon: Target },
  { id: 'workout', label: 'Lịch tập', icon: Dumbbell, soon: true },
]

function ComingSoon() {
  return (
    <section className="coming-page">
      <div className="coming-art"><span className="coming-sun" /><span className="coming-hill hill-one" /><span className="coming-hill hill-two" /><Dumbbell size={36} /></div>
      <span className="eyebrow">COMING SOON</span>
      <h1>Lịch tập<span className="heading-period">.</span></h1>
      <p>Tính năng theo dõi lịch tập đang được phát triển.</p>
    </section>
  )
}

function Brand() {
  return <a className="brand" href="#" onClick={(event) => event.preventDefault()} aria-label="Simple Fuel"><span className="brand-symbol"><Flame size={18} fill="currentColor" /></span><span>simple<span>fuel</span></span></a>
}

function readProfileCache(uid) {
  try {
    const stored = localStorage.getItem(`sf_profile_${uid}`)
    if (!stored) return null
    const cached = JSON.parse(stored)
    return cached && typeof cached === 'object' && !Array.isArray(cached) ? cached : null
  } catch {
    return null
  }
}

function writeProfileCache(uid, profileData) {
  localStorage.setItem(`sf_profile_${uid}`, JSON.stringify(profileData))
}

function App() {
  const [user, setUser] = useState(null)
  const [servicesReady, setServicesReady] = useState(false)
  const servicesRef = useRef(null)
  const [authLoading, setAuthLoading] = useState(isFirebaseConfigured)
  const [signInLoading, setSignInLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [appError, setAppError] = useState('')
  const [appSuccess, setAppSuccess] = useState('')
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
  const [soundEnabledState, setSoundEnabledState] = useState(getSoundEnabled)
  const userId = user?.uid || ''

  useEffect(() => {
    const handleFirstInteraction = () => primeAudio()
    window.addEventListener('pointerdown', handleFirstInteraction, { once: true })
    window.addEventListener('keydown', handleFirstInteraction, { once: true })
    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction)
      window.removeEventListener('keydown', handleFirstInteraction)
    }
  }, [])

  useEffect(() => {
    if (!isFirebaseConfigured) return undefined
    let cancelled = false
    let unsubscribe
    import('./firebase')
      .then(({ initializeFirebase }) => initializeFirebase())
      .then((loadedServices) => {
        if (cancelled || !loadedServices) return
        servicesRef.current = loadedServices
        setServicesReady(true)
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
          const cachedProfile = readProfileCache(currentUser.uid)
          setProfile(cachedProfile)
          setProfileLoading(!cachedProfile)
          if (cachedProfile) setActiveTab('today')
          setUser(currentUser)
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
    if (!userId || !servicesRef.current) return undefined
    const services = servicesRef.current
    let cancelled = false
    let timerId
    let getDocTimeoutId
    let profileUnsubscribe
    let foodUnsubscribe
    let savedFoodUnsubscribe
    let weightUnsubscribe
    const cachedProfile = Boolean(readProfileCache(userId))
    let profileResolved = cachedProfile
    const openProfileIfEmpty = (message) => {
      if (!profileResolved) {
        setActiveTab('profile')
        if (message) setAppError(message)
      }
      setProfileLoading(false)
    }

    timerId = window.setTimeout(() => {
      openProfileIfEmpty('Hồ sơ chưa tải kịp. Bạn có thể tiếp tục cập nhật và lưu hồ sơ.')
    }, 4000)

    services.loadFirestore().then(({ db, firestoreSdk }) => {
      if (cancelled) return
      const profileRef = firestoreSdk.doc(db, 'users', userId)
      const syncProfile = (snapshot) => {
        if (cancelled) return
        if (!snapshot.exists() && snapshot.metadata.fromCache) return
        profileResolved = true
        window.clearTimeout(timerId)
        window.clearTimeout(getDocTimeoutId)
        if (snapshot.exists()) {
          const data = snapshot.data()
          setProfile(data)
          try {
            writeProfileCache(userId, data)
          } catch (error) {
            setAppError(`Không thể lưu bản sao hồ sơ trên thiết bị: ${error.message}`)
          }
          setProfileLoading(false)
        } else {
          profileResolved = false
          setProfile(null)
          setActiveTab('profile')
          setProfileLoading(false)
        }
      }

      const profileRequest = firestoreSdk.getDoc(profileRef)
        .then((snapshot) => ({ snapshot }))
        .catch((error) => ({ error }))
      const timeoutRequest = new Promise((resolve) => {
        getDocTimeoutId = window.setTimeout(() => resolve({ timedOut: true }), 4000)
      })
      Promise.race([profileRequest, timeoutRequest]).then((result) => {
        if (cancelled) return
        window.clearTimeout(getDocTimeoutId)
        if (result.timedOut) {
          openProfileIfEmpty('Tải hồ sơ quá 4 giây. Bạn có thể cập nhật và lưu hồ sơ ngay.')
        } else if (result.error) {
          setAppError(`Không thể tải hồ sơ từ Firestore: ${result.error.message}`)
          openProfileIfEmpty()
        } else {
          syncProfile(result.snapshot)
        }
      })

      profileUnsubscribe = firestoreSdk.onSnapshot(profileRef, syncProfile, (error) => {
        if (cancelled) return
        setAppError(`Không thể đồng bộ hồ sơ: ${error.message}`)
        openProfileIfEmpty()
      })
      foodUnsubscribe = firestoreSdk.onSnapshot(firestoreSdk.collection(db, 'users', userId, 'foodLogs'), (snapshot) => {
        if (!cancelled) setLogs(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
      }, (error) => setAppError(`Không thể tải nhật ký ăn uống: ${error.message}`))
      savedFoodUnsubscribe = firestoreSdk.onSnapshot(firestoreSdk.collection(db, 'users', userId, 'savedFoods'), (snapshot) => {
        if (!cancelled) setSavedFoods(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
      }, (error) => setAppError(`Không thể tải món ăn đã lưu: ${error.message}`))
      weightUnsubscribe = firestoreSdk.onSnapshot(firestoreSdk.collection(db, 'users', userId, 'weightLogs'), (snapshot) => {
        if (!cancelled) setWeightLogs(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
      }, (error) => setAppError(`Không thể tải lịch sử cân nặng: ${error.message}`))
    }).catch((error) => {
      if (cancelled) return
      setAppError(`Không thể kết nối Firestore: ${error.message}`)
      openProfileIfEmpty()
    })

    return () => {
      cancelled = true
      window.clearTimeout(timerId)
      window.clearTimeout(getDocTimeoutId)
      profileUnsubscribe?.()
      foodUnsubscribe?.()
      savedFoodUnsubscribe?.()
      weightUnsubscribe?.()
    }
  }, [userId])

  const selectedLogs = logs.filter((item) => item.date === selectedDate).sort((a, b) => {
    const first = a.createdAt?.toMillis?.() || 0
    const second = b.createdAt?.toMillis?.() || 0
    return first - second
  })

  async function getFirestoreContext() {
    const services = servicesRef.current
    if (!services) throw new Error('Dịch vụ Firebase chưa sẵn sàng.')
    return services.loadFirestore()
  }

  const loadCalorieLogs = useCallback(async (startDate, endDate) => {
    if (!userId || !servicesRef.current) throw new Error('Tài khoản chưa đăng nhập.')
    const { db, firestoreSdk } = await servicesRef.current.loadFirestore()
    const foodLogs = firestoreSdk.collection(db, 'users', userId, 'foodLogs')
    const constraints = []
    if (startDate) constraints.push(firestoreSdk.where('date', '>=', startDate))
    if (endDate) constraints.push(firestoreSdk.where('date', '<=', endDate))
    const logsQuery = constraints.length ? firestoreSdk.query(foodLogs, ...constraints) : foodLogs
    const snapshot = await firestoreSdk.getDocs(logsQuery)
    return snapshot.docs.map((item) => item.data())
  }, [userId])

  const loadDailyStats = useCallback(async (date) => {
    if (!userId || !servicesRef.current) throw new Error('Tài khoản chưa đăng nhập.')
    try {
      const { db, firestoreSdk } = await servicesRef.current.loadFirestore()
      const snapshot = await firestoreSdk.getDoc(
        firestoreSdk.doc(db, 'users', userId, 'dailyStats', date),
      )
      return snapshot.exists() ? snapshot.data() : null
    } catch (error) {
      setAppError(`Không thể tải thống kê trong ngày: ${error.message}`)
      throw error
    }
  }, [userId])

  const saveDailyStats = useCallback(async (date, stats) => {
    if (!userId || !servicesRef.current) throw new Error('Tài khoản chưa đăng nhập.')
    try {
      const { db, firestoreSdk } = await servicesRef.current.loadFirestore()
      await firestoreSdk.setDoc(
        firestoreSdk.doc(db, 'users', userId, 'dailyStats', date),
        {
          waterMl: Number(stats.waterMl) || 0,
          veggies: Boolean(stats.veggies),
          fruit: Boolean(stats.fruit),
          supplement: Boolean(stats.supplement),
          updatedAt: firestoreSdk.serverTimestamp(),
        },
        { merge: true },
      )
    } catch (error) {
      setAppError(`Không thể lưu thống kê trong ngày: ${error.message}`)
      throw error
    }
  }, [userId])

  async function handleSignIn() {
    const services = servicesRef.current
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
        const cachedProfile = readProfileCache(result.user.uid)
        setProfile(cachedProfile)
        setProfileLoading(!cachedProfile)
        if (cachedProfile) setActiveTab('today')
        setUser(result.user)
      }
    } catch (error) {
      setAuthError(`Không thể đăng nhập bằng Google: ${error.message}`)
      playError()
    } finally {
      setSignInLoading(false)
    }
  }

  async function handleSignOut() {
    const services = servicesRef.current
    if (!services?.auth) return
    try {
      await services.authSdk.signOut(services.auth)
      setProfile(null)
      setActiveTab('today')
      setAppError('')
      setAppSuccess('')
    } catch (error) {
      setAppError(`Không thể đăng xuất: ${error.message}`)
      playError()
    }
  }

  async function saveProfile(values) {
    if (!user) throw new Error('Tài khoản chưa đăng nhập.')
    setSavingProfile(true)
    setAppError('')
    setAppSuccess('')
    try {
      writeProfileCache(user.uid, values)
    } catch (error) {
      setAppError(`Không thể lưu hồ sơ trên thiết bị: ${error.message}`)
      setSavingProfile(false)
      throw error
    }
    setProfile(values)
    setProfileLoading(false)
    setAppSuccess('Đã lưu hồ sơ trên thiết bị. Đang đồng bộ lên đám mây...')
    try {
      const { db, firestoreSdk } = await getFirestoreContext()
      await firestoreSdk.setDoc(firestoreSdk.doc(db, 'users', user.uid), {
        ...values,
        updatedAt: firestoreSdk.serverTimestamp(),
      }, { merge: true })
      setAppSuccess('Hồ sơ đã được lưu và đồng bộ thành công.')
    } catch (error) {
      setAppError(`Không thể lưu hồ sơ: ${error.message}`)
      setAppSuccess('')
      throw error
    } finally {
      setSavingProfile(false)
    }
  }

  async function addFood(values, date) {
    if (!user) throw new Error('Tài khoản chưa đăng nhập.')
    setSavingFood(true)
    try {
      const { db, firestoreSdk } = await getFirestoreContext()
      await firestoreSdk.addDoc(
        firestoreSdk.collection(db, 'users', user.uid, 'foodLogs'),
        { ...values, date, createdAt: firestoreSdk.serverTimestamp() },
      )
    } catch (error) {
      setAppError(`Không thể thêm món ăn: ${error.message}`)
      throw error
    } finally {
      setSavingFood(false)
    }
  }

  async function saveFood(values) {
    if (!user) throw new Error('Tài khoản chưa đăng nhập.')
    try {
      const { db, firestoreSdk } = await getFirestoreContext()
      await firestoreSdk.addDoc(
        firestoreSdk.collection(db, 'users', user.uid, 'savedFoods'),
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
      fiber: Number(food.fiber) || 0,
    }, date)
  }

  async function deleteFood(logId) {
    if (!user) return
    try {
      const { db, firestoreSdk } = await getFirestoreContext()
      await firestoreSdk.deleteDoc(
        firestoreSdk.doc(db, 'users', user.uid, 'foodLogs', logId),
      )
    } catch (error) {
      setAppError(`Không thể xóa món ăn: ${error.message}`)
      throw error
    }
  }

  async function saveWeight(weight, date) {
    if (!user) throw new Error('Tài khoản chưa đăng nhập.')
    setSavingWeight(true)
    try {
      const { db, firestoreSdk } = await getFirestoreContext()
      await Promise.all([
        firestoreSdk.setDoc(
          firestoreSdk.doc(db, 'users', user.uid, 'weightLogs', date),
          { date, weight, updatedAt: firestoreSdk.serverTimestamp() },
        ),
        firestoreSdk.setDoc(
          firestoreSdk.doc(db, 'users', user.uid),
          { currentWeight: weight, updatedAt: firestoreSdk.serverTimestamp() },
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
      firebaseReady={isFirebaseConfigured && servicesReady}
      allowlistReady={allowedEmails.length > 0}
    />
  }
  if (profileLoading) {
    return <main className="loading-screen"><span className="loading-mark"><Flame size={22} fill="currentColor" /></span><span>Đang tải hồ sơ của bạn...</span></main>
  }

  const userName = user.displayName?.split(' ')[0] || 'Bạn'
  const needsProfile = !profile
  const visibleNavigation = needsProfile
    ? navigation.filter(({ id }) => id === 'profile' || id === 'goals')
    : navigation

  function navigate(tab) {
    playClick()
    setActiveTab(tab)
    setMenuOpen(false)
  }

  function toggleSound() {
    const nextEnabled = !soundEnabledState
    setSoundEnabled(nextEnabled)
    setSoundEnabledState(nextEnabled)
    if (nextEnabled) playClick()
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <Brand />
          <nav className="desktop-nav" aria-label="Điều hướng chính">
            {visibleNavigation.map(({ id, label, icon: Icon, soon }) => (
              <button className={`nav-item ${activeTab === id ? 'active' : ''}`} type="button" onClick={() => navigate(id)} key={id}>
                <Icon size={16} /><span>{label}</span>{soon && <small>Coming Soon</small>}
              </button>
            ))}
          </nav>
          <div className="account-area">
            <span className="account-greeting">Xin chào, <strong>{userName}</strong></span>
            <button type="button" className="avatar-button" onClick={() => navigate('profile')} aria-label="Mở hồ sơ">
              {user.photoURL ? <img src={user.photoURL} alt="" /> : <UserRound size={17} />}
            </button>
            <button
              type="button"
              className="sound-toggle"
              onClick={toggleSound}
              aria-label={soundEnabledState ? 'Tắt âm thanh' : 'Bật âm thanh'}
              aria-pressed={soundEnabledState}
              title={soundEnabledState ? 'Tắt âm thanh' : 'Bật âm thanh'}
            >
              {soundEnabledState ? <Volume2 size={17} /> : <VolumeX size={17} />}
            </button>
            <button type="button" className="sign-out-button" onClick={handleSignOut} aria-label="Đăng xuất"><LogOut size={17} /></button>
            <button className="mobile-menu-button" type="button" onClick={() => { playClick(); setMenuOpen(!menuOpen) }} aria-label="Mở menu">{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
          </div>
        </div>
        {menuOpen && (
          <nav className="mobile-dropdown" aria-label="Điều hướng di động">
            {visibleNavigation.map(({ id, label, icon: Icon, soon }) => <button type="button" key={id} onClick={() => navigate(id)}><Icon size={17} />{label}{soon && <small>Coming Soon</small>}</button>)}
          </nav>
        )}
      </header>

      {appError && <div className="global-error" role="alert"><span>{appError}</span><button type="button" onClick={() => setAppError('')} aria-label="Đóng thông báo"><X size={16} /></button></div>}
      {appSuccess && <div className="global-success" role="status"><span>{appSuccess}</span><button type="button" onClick={() => setAppSuccess('')} aria-label="Đóng thông báo"><X size={16} /></button></div>}
      <main className={`main-content ${needsProfile ? 'first-profile-content' : ''}`}>
        {activeTab === 'profile' || activeTab === 'goals' ? (
          <ProfileForm key={userId} view={activeTab} profile={profile || {}} user={user} onSave={saveProfile} onNavigate={navigate} saving={savingProfile} />
        ) : needsProfile ? (
          <ProfileForm key={userId} view="profile" profile={{}} user={user} onSave={saveProfile} onNavigate={navigate} saving={savingProfile} />
        ) : activeTab === 'today' ? (
          <DailyTracker
            profile={profile}
            userId={userId}
            logs={selectedLogs}
            calorieRefreshKey={logs.length}
            savedFoods={savedFoods}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            onAddFood={addFood}
            onDeleteFood={deleteFood}
            onSaveFood={saveFood}
            onQuickAddFood={addSavedFood}
            onLoadCalorieLogs={loadCalorieLogs}
            onLoadDailyStats={loadDailyStats}
            onSaveDailyStats={saveDailyStats}
            saving={savingFood}
          />
        ) : activeTab === 'progress' ? (
          <Suspense fallback={<div className="loading-screen panel-loading">Đang mở biểu đồ...</div>}>
            <Progress profile={profile} weightLogs={weightLogs} onSaveWeight={saveWeight} saving={savingWeight} />
          </Suspense>
        ) : <ComingSoon />}
      </main>
      <nav className="mobile-tab-bar" aria-label="Điều hướng chính" style={{ gridTemplateColumns: `repeat(${visibleNavigation.length}, minmax(0, 1fr))` }}>
        {visibleNavigation.map(({ id, label, icon: Icon, soon }) => (
          <button type="button" key={id} className={activeTab === id ? 'active' : ''} onClick={() => navigate(id)}>
            <span className="mobile-tab-icon"><Icon size={19} />{soon && <i />}</span><small>{label}</small>
          </button>
        ))}
      </nav>
      <footer className="app-footer"><Brand /><span>Nuôi dưỡng phiên bản khỏe mạnh hơn của bạn.</span><button type="button" onClick={handleSignOut}><LogOut size={14} /> Đăng xuất</button></footer>
    </div>
  )
}

export default App
