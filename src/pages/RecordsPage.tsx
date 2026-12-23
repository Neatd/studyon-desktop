import { useState } from 'react'
import { confirmDialog } from '../components/Modal'
import { Card, Dot, Empty, Select, Stat } from '../components/ui'
import { PageHeader } from '../components/PageHeader'
import { ISSUE_LABELS, type PostureIssue } from '../features/posture/postureRules'
import { useData, useNow } from '../lib/hooks'
import { deleteSession, listSessions, listSubjects } from '../lib/repo'
import { averagePosture, secondsByDay, secondsBySubject } from '../lib/stats'
import { addDays, formatDuration, toDateKey, weekdayLabel } from '../lib/time'

const RANGES = { 7: '최근 7일', 14: '최근 14일', 30: '최근 30일' } as const

export function RecordsPage() {
  const now = useNow()
  const [range, setRange] = useState<7 | 14 | 30>(7)
  const first = addDays(now, -(range - 1))
  const keys = Array.from({ length: range }, (_, i) => toDateKey(addDays(first, i)))
  const from = keys[0]
  const to = toDateKey(addDays(now, 1))

  const sessions = useData(() => listSessions(from, to), [from, to], [])
  const subjects = useData(() => listSubjects(true), [], [])
  const daily = secondsByDay(sessions, keys)
  const max = Math.max(3600, ...daily)
  const total = daily.reduce((a, b) => a + b, 0)
  const studyDays = daily.filter((d) => d > 0).length
  const posture = averagePosture(sessions)
  const bySubject = [...secondsBySubject(sessions).entries()].sort((a, b) => b[1] - a[1])

  const issueTotals: Partial<Record<PostureIssue, number>> = {}
  for (const s of sessions) {
    try {
      for (const [k, v] of Object.entries(JSON.parse(s.issue_counts) as Record<string, number>)) {
        issueTotals[k as PostureIssue] = (issueTotals[k as PostureIssue] ?? 0) + v
      }
    } catch {
      // 잘못 저장된 값은 건너뛴다
    }
  }
  const issues = Object.entries(issueTotals).sort((a, b) => b[1] - a[1]) as [PostureIssue, number][]

  return (
    <>
      <PageHeader
        title="기록"
        desc="공부 시간과 자세 기록을 돌아봐요."
        action={
          <Select value={range} onChange={(e) => setRange(Number(e.target.value) as 7 | 14 | 30)}>
            {Object.entries(RANGES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        }
      />

      <div className="grid grid-cols-4 gap-4">
        <Card><Stat label="총 공부 시간" value={formatDuration(total)} /></Card>
        <Card><Stat label="하루 평균" value={formatDuration(total / range)} /></Card>
        <Card><Stat label="공부한 날" value={`${studyDays}일`} sub={`${range}일 중`} /></Card>
        <Card><Stat label="평균 자세 점수" value={posture === null ? '—' : `${posture}점`} /></Card>
      </div>

      <Card title="날짜별 공부 시간" className="mt-4">
        <div className="flex h-48 items-end gap-1.5">
          {daily.map((sec, i) => {
            const d = addDays(first, i)
            return (
              <div key={keys[i]} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`${keys[i]} · ${formatDuration(sec)}`}>
                <span className="text-[10px] text-slate-400">{sec >= 60 && range <= 14 ? formatDuration(sec).replace('시간', 'h').replace('분', 'm').replace(' ', '') : ''}</span>
                <div className="w-full rounded-t-md bg-indigo-500" style={{ height: `${(sec / max) * 100}%`, minHeight: sec > 0 ? 3 : 0 }} />
                <span className="text-[10px] text-slate-500">{range <= 14 ? `${d.getDate()}(${weekdayLabel(d)})` : d.getDate()}</span>
              </div>
            )
          })}
        </div>
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <Card title="과목별">
          {bySubject.length === 0 ? (
            <Empty>아직 기록이 없어요.</Empty>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {bySubject.map(([id, sec]) => {
                const s = subjects.find((x) => x.id === id)
                return (
                  <li key={id ?? 'none'} className="flex items-center gap-2 text-sm">
                    <Dot color={s?.color ?? '#94a3b8'} />
                    <span className="flex-1 text-slate-700">{s?.name ?? '과목 없음'}</span>
                    <span className="text-slate-500">{formatDuration(sec)}</span>
                    <span className="w-12 text-right text-xs text-slate-400">{Math.round((sec / total) * 100)}%</span>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
        <Card title="자주 나온 자세 문제">
          {issues.length === 0 ? (
            <Empty>자세 교정을 켜고 공부하면 여기에 쌓여요.</Empty>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {issues.map(([k, n]) => (
                <li key={k} className="flex justify-between text-sm">
                  <span className="text-slate-700">{ISSUE_LABELS[k]}</span>
                  <span className="text-slate-500">{n}회</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="공부 기록" className="mt-4">
        {sessions.length === 0 ? (
          <Empty>타이머를 종료하면 여기에 기록돼요.</Empty>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-2 font-medium">시작</th>
                <th className="py-2 font-medium">과목</th>
                <th className="py-2 font-medium">집중 시간</th>
                <th className="py-2 font-medium">자세 점수</th>
                <th className="py-2 font-medium">경고</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => {
                const subject = subjects.find((x) => x.id === s.subject_id)
                return (
                  <tr key={s.id} className="group border-b border-slate-100 last:border-0">
                    <td className="py-2.5 text-slate-600">{s.started_at.slice(5, 16)}</td>
                    <td className="py-2.5">
                      <span className="flex items-center gap-2 text-slate-800">
                        <Dot color={subject?.color ?? '#94a3b8'} />
                        {subject?.name ?? '과목 없음'}
                      </span>
                    </td>
                    <td className="py-2.5 text-slate-800">{formatDuration(s.focus_sec)}</td>
                    <td className="py-2.5 text-slate-800">{s.posture_score === null ? '—' : `${s.posture_score}점`}</td>
                    <td className="py-2.5 text-slate-800">{s.posture_warnings}회</td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        className="text-xs text-slate-400 opacity-0 hover:text-rose-600 group-hover:opacity-100"
                        onClick={async () => {
                          if (await confirmDialog('이 기록을 지울까요? 되돌릴 수 없어요.', { ok: '삭제', danger: true })) deleteSession(s.id)
                        }}
                      >
                        삭제
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>
    </>
  )
}
