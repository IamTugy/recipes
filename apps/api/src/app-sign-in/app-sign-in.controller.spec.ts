import { AppSignInController } from './app-sign-in.controller'
import type { AppSignInService } from './app-sign-in.service'
import type { ActivityLogService } from '../activity-log/activity-log.service'

describe('AppSignInController', () => {
  const ticketFor = jest.fn()
  const record = jest.fn()
  const controller = new AppSignInController(
    { ticketFor } as unknown as AppSignInService,
    { record } as unknown as ActivityLogService,
  )

  beforeEach(() => jest.clearAllMocks())

  it('POST /auth/app-ticket returns a ticket for the signed-in user and logs it', async () => {
    ticketFor.mockResolvedValue({ ticket: 'tkt_1' })
    const req = { userId: 'user_1' } as Parameters<AppSignInController['ticket']>[0]

    await expect(controller.ticket(req)).resolves.toEqual({ ticket: 'tkt_1' })
    expect(ticketFor).toHaveBeenCalledWith({ userId: 'user_1' })
    expect(record).toHaveBeenCalledWith('user_1', undefined, 'app_signed_in')
  })

  it('refuses an empty ticket instead of sending it to the app', async () => {
    ticketFor.mockResolvedValue({ ticket: '' })
    const req = { userId: 'user_1' } as Parameters<AppSignInController['ticket']>[0]

    await expect(controller.ticket(req)).rejects.toThrow()
    expect(record).not.toHaveBeenCalled()
  })
})
