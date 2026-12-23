import { useCallback, useEffect, useState } from 'react'
import { CHANGED } from './repo'

/** 비동기로 읽은 값을 들고 있다가, 데이터가 바뀌면(CHANGED 이벤트) 다시 읽는다 */
export function useData<T>(load: () => Promise<T>, deps: unknown[], initial: T): T {
  const [value, setValue] = useState<T>(initial)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps)
  useEffect(() => {
    let alive = true
    const go = () => {
      run()
        .then((v) => alive && setValue(v))
        .catch((e) => console.error(e))
    }
    go()
    window.addEventListener(CHANGED, go)
    return () => {
      alive = false
      window.removeEventListener(CHANGED, go)
    }
  }, [run])
  return value
}

/** 1분마다 바뀌는 "지금" (자정이 지나면 오늘 날짜가 바뀌도록) */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), intervalMs)
    return () => window.clearInterval(t)
  }, [intervalMs])
  return now
}
