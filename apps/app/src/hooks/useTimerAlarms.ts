import { useEffect, useRef } from 'react'
import { cancel, isPermissionGranted, requestPermission, Schedule, sendNotification } from '@tauri-apps/plugin-notification'
import { isNativeApp } from '@/lib/nativeApp'
import { useNativeAppOutdated } from './useNativeAppOutdated'
import { planTimerAlarms, type TimerAlarm } from '@/lib/timerAlarms'
import type { TimerState } from '@/types'

// In the Android app, every running timer has an OS alarm at its end: the app's page is paused in the background, so
// it can't notify on its own. Pausing, resetting or removing a timer cancels its alarm. Does nothing on the website,
// or in an app too old to have the notification plugin.
export function useTimerAlarms({ timers, title }: { timers: TimerState[]; title: string }) {
  const scheduled = useRef<TimerAlarm[]>([])
  const outdated = useNativeAppOutdated()
  const native = outdated === false && isNativeApp

  useEffect(() => {
    if (!native) return
    const plan = planTimerAlarms({ timers, scheduled: scheduled.current, now: Date.now() })
    if (plan.schedule.length === 0 && plan.cancel.length === 0) return
    const cancelled = new Set(plan.cancel)
    scheduled.current = [...scheduled.current.filter(alarm => !cancelled.has(alarm.id)), ...plan.schedule]
    void (async () => {
      if (plan.cancel.length > 0) await cancel(plan.cancel)
      if (plan.schedule.length === 0) return
      const allowed = (await isPermissionGranted()) || (await requestPermission()) === 'granted'
      if (!allowed) return
      for (const alarm of plan.schedule) {
        sendNotification({ id: alarm.id, title, body: alarm.label, schedule: Schedule.at(new Date(alarm.endsAt), false, true) })
      }
    })().catch(error => console.error('Timer alarms failed', error))
  }, [native, timers, title])
}
