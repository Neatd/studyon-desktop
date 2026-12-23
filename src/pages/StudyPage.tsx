import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button, Card, Dot, Select } from '../components/ui'
import { PageHeader } from '../components/PageHeader'
import { toast } from '../components/toast'
import clsx from '../components/clsx'
import { PoseOverlay } from '../features/posture/PoseOverlay'
import { ISSUE_GUIDES } from '../features/posture/postureGuides'
import { ISSUE_MESSAGES, type PostureIssue } from '../features/posture/postureRules'
import { useCamera } from '../features/posture/useCamera'
import { usePostureDetector, type PoseModelChoice } from '../features/posture/usePostureDetector'
import * as T from '../features/timer/timer'
import { useData } from '../lib/hooks'
import { notify } from '../lib/notify'
import { getSetting, listSubjects, saveSession, setTaskDone } from '../lib/repo'
import { START_STUDY, type StartStudy } from '../lib/studyBus'
import { confirmDialog } from '../components/Modal'
import { formatClock, formatDuration, toDateTime } from '../lib/time'

const PRESETS: Record<string, { mode: T.TimerMode; cfg: T.TimerConfig; label: string }> = {
  p25: { mode: 'pomodoro', cfg: { focusMin: 25, breakMin: 5 }, label: '뽀모도로 25 / 5' },
  p50: { mode: 'pomodoro', cfg: { focusMin: 50, breakMin: 10 }, label: '뽀모도로 50 / 10' },
  free: { mode: 'free', cfg: T.DEFAULT_CONFIG, label: '자유 측정' },
}

export function StudyPage() {
  const subjects = useData(() => listSubjects(), [], [])
  const poseModel = useData(async () => ((await getSetting('posture.model')) ?? 'auto') as PoseModelChoice, [], 'auto')
  const [subjectId, setSubjectId] = useState<number | null>(null)
  const [preset, setPreset] = useState('p25')
  const { mode, cfg } = PRESETS[preset]
  const [timer, setTimer] = useState(() => T.initialTimer(mode))
  const [now, setNow] = useState(() => Date.now())
  const started = timer.startedAt !== null

  // 플래너에서 넘어온 할 일 (아직 시작 전일 때만 바꾼다)
  const [linked, setLinked] = useState<StartStudy | null>(null)
  const startedRef = useRef(started)
  startedRef.current = started
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<StartStudy>).detail
      if (startedRef.current) {
        toast('진행 중인 공부를 먼저 종료해 주세요')
        return
      }
      setLinked(d)
      if (d.subjectId !== null) setSubjectId(d.subjectId)
    }
    window.addEventListener(START_STUDY, on)
    return () => window.removeEventListener(START_STUDY, on)
  }, [])

  // 과목 목록이 처음 들어오면 첫 과목을 고른다
  useEffect(() => {
    if (subjectId === null && subjects.length > 0) setSubjectId(subjects[0].id)
  }, [subjects, subjectId])

  // 0.5초마다 시간을 다시 계산하고, 뽀모도로 단계가 끝나면 알린다
  const timerRef = useRef(timer)
  timerRef.current = timer
  useEffect(() => {
    if (!timer.running) return
    const id = window.setInterval(() => {
      const t = Date.now()
      setNow(t)
      const { state, event } = T.tick(timerRef.current, t, cfg)
      if (state === timerRef.current) return
      timerRef.current = state
      setTimer(state)
      if (event === 'focusDone') notify('집중 시간 끝', `${cfg.breakMin}분 쉬어요. 일어나서 스트레칭 한 번!`)
      if (event === 'breakDone') notify('휴식 끝', '다시 집중해 볼까요?')
    }, 500)
    return () => window.clearInterval(id)
  }, [timer.running, cfg])

  // ── 자세 교정 ─────────────────────────────
  const [cameraOn, setCameraOn] = useState(false)
  const camera = useCamera(cameraOn)
  const [alert, setAlert] = useState<PostureIssue[] | null>(null)
  const onWarning = useCallback((issues: PostureIssue[]) => {
    setAlert(issues)
    const text = issues.map((i) => ISSUE_MESSAGES[i]).join(', ') || '자세를 확인해 주세요'
    // 다른 창을 보고 있을 때만 시스템 알림 (앱을 보고 있으면 화면 표시로 충분)
    if (!document.hasFocus()) notify('자세를 바로 해 주세요', text)
  }, [])
  const posture = usePostureDetector(camera.videoRef, { enabled: cameraOn && camera.ready, model: poseModel, onWarning })
  useEffect(() => {
    if (posture.result.status === 'good') setAlert(null)
  }, [posture.result.status])

  // ── 버튼 동작 ─────────────────────────────
  const startOrPause = () => setTimer((s) => (s.running ? T.pause(s, Date.now()) : T.start(s, Date.now())))

  const finish = async () => {
    const end = Date.now()
    const sec = T.focusTotal(timer, end)
    const stats = cameraOn ? posture.takeSessionStats() : null
    setTimer(T.initialTimer(mode))
    setNow(end)
    if (sec < 60) {
      toast('1분 미만은 기록하지 않아요')
      return
    }
    await saveSession({
      subject_id: subjectId,
      started_at: toDateTime(new Date(timer.startedAt ?? end)),
      ended_at: toDateTime(new Date(end)),
      focus_sec: sec,
      posture_score: stats?.score ?? null,
      posture_warnings: stats?.warnings ?? 0,
      issue_counts: JSON.stringify(stats?.issueCounts ?? {}),
      memo: linked?.title ?? '',
      task_id: linked?.taskId ?? null,
    })
    toast(`${formatDuration(sec)} 기록했어요`)
    if (linked) {
      const task = linked
      setLinked(null)
      if (await confirmDialog(`"${task.title}" 을(를) 완료로 표시할까요?`, { ok: '완료' })) await setTaskDone(task.taskId, true)
    }
  }

  const changePreset = (key: string) => {
    setPreset(key)
    setTimer(T.initialTimer(PRESETS[key].mode))
  }

  const shown = T.displaySeconds(timer, now, cfg)
  const total = T.focusTotal(timer, now)
  const progress = mode === 'pomodoro' ? 1 - shown / T.phaseLength(timer, cfg) : 0
  const subject = useMemo(() => subjects.find((s) => s.id === subjectId), [subjects, subjectId])
  const isBreak = timer.phase === 'break'

  return (
    <>
      <PageHeader title="공부하기" desc="타이머를 켜고, 원하면 자세 교정도 함께 켜세요. 다른 메뉴로 가도 계속 돌아가요." />
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-4">
        <Card>
          <div className="flex gap-2">
            <Select className="flex-1" value={subjectId ?? ''} disabled={started} onChange={(e) => setSubjectId(Number(e.target.value))}>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Select value={preset} disabled={started} onChange={(e) => changePreset(e.target.value)}>
              {Object.entries(PRESETS).map(([k, p]) => (
                <option key={k} value={k}>
                  {p.label}
                </option>
              ))}
            </Select>
          </div>

          {linked && (
            <div className="mt-3 flex items-center justify-between rounded-lg bg-indigo-50 px-3 py-2 text-sm text-indigo-800">
              <span className="truncate">할 일: {linked.title}</span>
              <button type="button" className="ml-2 shrink-0 text-indigo-400 hover:text-indigo-700" onClick={() => setLinked(null)} disabled={started} aria-label="연결 해제">
                ×
              </button>
            </div>
          )}

          <div className="my-8 flex flex-col items-center">
            <div className={clsx('mb-2 rounded-full px-3 py-1 text-xs font-semibold', isBreak ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-700')}>
              {isBreak ? '휴식 중' : mode === 'pomodoro' ? `집중 ${timer.rounds + 1}회차` : '집중'}
            </div>
            <div className="text-7xl font-semibold tracking-tight tabular-nums text-slate-900">{formatClock(shown)}</div>
            <div className="mt-3 flex items-center gap-2 text-sm text-slate-500">
              {subject && <Dot color={subject.color} />}
              {subject?.name ?? '과목 없음'} · 누적 집중 {formatDuration(total)}
            </div>
            {mode === 'pomodoro' && (
              <div className="mt-5 h-1.5 w-64 overflow-hidden rounded-full bg-slate-100">
                <div className={clsx('h-full rounded-full', isBreak ? 'bg-emerald-500' : 'bg-indigo-500')} style={{ width: `${progress * 100}%` }} />
              </div>
            )}
          </div>

          <div className="flex justify-center gap-2">
            <Button className="w-28" onClick={startOrPause} disabled={subjects.length === 0}>
              {timer.running ? '일시정지' : started ? '이어서' : '시작'}
            </Button>
            {isBreak && (
              <Button variant="secondary" onClick={() => setTimer((s) => T.skipBreak(s, Date.now()))}>
                휴식 건너뛰기
              </Button>
            )}
            <Button variant="secondary" className="w-28" onClick={finish} disabled={!started}>
              종료하고 기록
            </Button>
          </div>
        </Card>

        <Card
          title="자세 교정"
          action={
            <Button variant={cameraOn ? 'secondary' : 'primary'} onClick={() => setCameraOn((v) => !v)}>
              {cameraOn ? '끄기' : '켜기'}
            </Button>
          }
        >
          <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-900">
            <video ref={camera.videoRef} muted playsInline className={clsx('size-full -scale-x-100 object-cover', !cameraOn && 'hidden')} />
            {cameraOn && <PoseOverlay landmarks={posture.landmarks} status={posture.result.status} />}
            {!cameraOn && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-sm text-slate-300">
                <span>카메라가 꺼져 있어요</span>
                <span className="text-xs text-slate-400">영상은 저장하거나 전송하지 않아요</span>
              </div>
            )}
            {cameraOn && alert && (
              <div className="absolute inset-x-3 bottom-3 rounded-lg bg-rose-600/90 px-3 py-2 text-sm text-white">
                {alert.map((i) => ISSUE_MESSAGES[i]).join(' · ')}
              </div>
            )}
          </div>

          {cameraOn && (
            <div className="mt-4 flex flex-col gap-3 text-sm">
              {(camera.error || posture.error) && <p className="rounded-lg bg-rose-50 px-3 py-2 text-rose-700">{camera.error ?? posture.error}</p>}
              <div className="grid grid-cols-3 gap-3">
                <Mini label="지금 상태" value={STATUS[posture.result.status]} />
                <Mini label="자세 품질" value={posture.quality === null ? '—' : `${posture.quality}점`} />
                <Mini label="이번 경고" value={`${posture.warnings}회`} />
              </div>
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                <span className="text-slate-600">
                  {posture.calibrating
                    ? '바른 자세로 4초만 앉아 있어 주세요…'
                    : posture.calibrated
                      ? '내 기준 자세로 판정하고 있어요'
                      : '기준 자세를 잡으면 더 정확해져요'}
                </span>
                <Button variant="secondary" onClick={posture.calibrate} disabled={posture.calibrating || !posture.modelReady}>
                  기준 잡기
                </Button>
              </div>
              {alert && alert[0] && <p className="text-xs text-slate-500">팁: {ISSUE_GUIDES[alert[0]].tip}</p>}
              {!posture.modelReady && !posture.error && <p className="text-xs text-slate-500">자세 인식 모델을 불러오는 중…</p>}
            </div>
          )}
        </Card>
      </div>
    </>
  )
}

const STATUS = { good: '바른 자세', bad: '자세 확인', unknown: '인식 중' } as const

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 px-3 py-2">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-0.5 font-semibold text-slate-800">{value}</div>
    </div>
  )
}
