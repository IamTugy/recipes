import { beforeEach, describe, expect, it, vi } from 'vitest'

const invoke = vi.fn()
vi.mock('@tauri-apps/api/core', () => ({ invoke: (command: string) => invoke(command) }))

const { ensureNotificationPermission } = await import('./notificationPermission')

beforeEach(() => invoke.mockReset())

describe('ensureNotificationPermission', () => {
  it('asks Android when the app has not asked yet', async () => {
    invoke.mockResolvedValueOnce(null).mockResolvedValueOnce('granted')
    await expect(ensureNotificationPermission()).resolves.toBe(true)
    expect(invoke).toHaveBeenNthCalledWith(2, 'plugin:notification|request_permission')
  })

  it('does not ask again once answered', async () => {
    invoke.mockResolvedValueOnce(false)
    await expect(ensureNotificationPermission()).resolves.toBe(false)
    expect(invoke).toHaveBeenCalledTimes(1)
  })
})
