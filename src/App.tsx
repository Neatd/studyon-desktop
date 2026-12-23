import { useEffect, useState } from 'react'
import clsx from './components/clsx'
import { Toaster } from './components/toast'
import { ConfirmHost } from './components/Modal'
import { UpdateNotice } from './components/UpdateNotice'
import { START_STUDY } from './lib/studyBus'
import { HomePage } from './pages/HomePage'
import { StudyPage } from './pages/StudyPage'
import { PlannerPage } from './pages/PlannerPage'
import { RecordsPage } from './pages/RecordsPage'
import { TutorPage } from './pages/TutorPage'
import { ReviewPage } from './pages/ReviewPage'
import { ASK_TUTOR } from './lib/tutorBus'
import { runAutoBackup } from './lib/backup'
import { SettingsPage } from './pages/SettingsPage'
import { isTauri } from './lib/sqlite'

export type PageKey = 'home' | 'study' | 'planner' | 'review' | 'records' | 'tutor' | 'settings'

const MENU: { key: PageKey; label: string; icon: string }[] = [
  { key: 'home', label: '홈', icon: 'M3 10.5 12 3l9 7.5V21H3z' },
  { key: 'study', label: '공부하기', icon: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0' },
  { key: 'planner', label: '플래너', icon: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4' },
  { key: 'review', label: '복습', icon: 'M4 6h11v13H4zM8 3h12v13' },
  { key: 'records', label: '기록', icon: 'M5 20V10M12 20V4M19 20v-7' },
  { key: 'tutor', label: '튜터', icon: 'M4 5h16v11H8l-4 4z' },
  { key: 'settings', label: '설정', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4' },
]

export default function App() {
  const [page, setPage] = useState<PageKey>('home')

  // 플래너에서 "공부 시작"을 누르면 공부하기 화면으로
  useEffect(() => {
    const go = () => setPage('study')
    const tutor = () => setPage('tutor')
    window.addEventListener(START_STUDY, go)
    window.addEventListener(ASK_TUTOR, tutor)
    return () => {
      window.removeEventListener(START_STUDY, go)
      window.removeEventListener(ASK_TUTOR, tutor)
    }
  }, [])

  // 일주일에 한 번 자동 백업 (앱을 켤 때 확인)
  useEffect(() => {
    runAutoBackup().catch((e) => console.warn('자동 백업 실패', e))
  }, [])

  return (
    <div className="flex h-full">
      <nav className="flex w-56 shrink-0 flex-col border-r border-slate-200 bg-white px-3 py-5">
        <div className="mb-6 px-3">
          <div className="text-lg font-bold tracking-tight text-indigo-600">StudyOn</div>
          <div className="text-xs text-slate-400">오프라인 학습 도우미</div>
        </div>
        <ul className="flex flex-col gap-1">
          {MENU.map((m) => (
            <li key={m.key}>
              <button
                type="button"
                onClick={() => setPage(m.key)}
                className={clsx(
                  'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  page === m.key ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100',
                )}
              >
                <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d={m.icon} />
                </svg>
                {m.label}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-auto px-3 text-[11px] leading-relaxed text-slate-400">
          {isTauri ? '모든 데이터는 이 컴퓨터에만 저장돼요.' : '미리보기 모드: 새로고침하면 데이터가 지워져요.'}
        </div>
      </nav>

      {/* 페이지를 숨기기만 하고 내리지 않는다 → 다른 화면을 봐도 타이머와 자세 인식이 계속 돈다 */}
      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-8 py-7">
          <div hidden={page !== 'home'}><HomePage go={setPage} /></div>
          <div hidden={page !== 'study'}><StudyPage /></div>
          <div hidden={page !== 'planner'}><PlannerPage /></div>
          <div hidden={page !== 'review'}><ReviewPage /></div>
          <div hidden={page !== 'records'}><RecordsPage /></div>
          <div hidden={page !== 'tutor'}><TutorPage /></div>
          <div hidden={page !== 'settings'}><SettingsPage /></div>
        </div>
      </main>
      <Toaster />
      <ConfirmHost />
      <UpdateNotice />
    </div>
  )
}
