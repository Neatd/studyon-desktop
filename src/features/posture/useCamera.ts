import { useEffect, useRef, useState } from 'react'

const CAMERA_HELP = navigator.userAgent.includes('Windows')
  ? '카메라를 사용할 수 없습니다. 설정 › 개인 정보 및 보안 › 카메라에서 "데스크톱 앱이 카메라에 액세스하도록 허용"을 켜 주세요.'
  : '카메라를 사용할 수 없습니다. 시스템 설정 › 개인정보 보호 및 보안 › 카메라에서 StudyOn 권한을 확인해주세요.'

/**
 * 웹캠 스트림을 video 엘리먼트에 연결한다. enabled 가 false 가 되거나 언마운트되면 카메라를 끈다.
 */
export function useCamera(enabled: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!enabled) return
    let stream: MediaStream | null = null
    let cancelled = false

    navigator.mediaDevices
      ?.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' }, audio: false })
      .then(async (s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop())
          return
        }
        stream = s
        const video = videoRef.current
        if (video) {
          video.srcObject = s
          await video.play().catch(() => undefined)
          setReady(true)
        }
      })
      .catch(() => setError(CAMERA_HELP))

    return () => {
      cancelled = true
      stream?.getTracks().forEach((t) => t.stop())
      setReady(false)
    }
  }, [enabled])

  return { videoRef, ready, error }
}
