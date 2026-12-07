import { NotFoundException } from '@nestjs/common'
import { AppSignInController } from './app-sign-in.controller'
import type { AppSignInService } from './app-sign-in.service'
import type { ActivityLogService } from '../activity-log/activity-log.service'

describe('AppSignInController', () => {
  const ticketFor = jest.fn()
  const claim = jest.fn()
  const record = jest.fn()
  const controller = new AppSignInController(
    { ticketFor, claim } as unknown as AppSignInService,
    { record } as unknown as ActivityLogService,
  )
  const req = { userId: 'user_1' } as Parameters<AppSignInController['ticket']>[0]
  const challenge = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'

  beforeEach(() => jest.clearAllMocks())

  it('POST /auth/app-ticket returns a ticket for the signed-in user and logs it', async () => {
    ticketFor.mockResolvedValue({ ticket: 'tkt_1' })

    await expect(controller.ticket(req, {})).resolves.toEqual({ ticket: 'tkt_1' })
    expect(ticketFor).toHaveBeenCalledWith({ userId: 'user_1', challenge: undefined })
    expect(record).toHaveBeenCalledWith('user_1', undefined, 'app_signed_in')
  })

  it('passes the app challenge on so the ticket is parked for the app', async () => {
    ticketFor.mockResolvedValue({ ticket: 'tkt_1' })

    await controller.ticket(req, { challenge })
    expect(ticketFor).toHaveBeenCalledWith({ userId: 'user_1', challenge })
  })

  it('refuses an empty ticket instead of sending it to the app', async () => {
    ticketFor.mockResolvedValue({ ticket: '' })

    await expect(controller.ticket(req, {})).rejects.toThrow()
    expect(record).not.toHaveBeenCalled()
  })

  it('POST /auth/app-ticket/claim hands the parked ticket to the verifier holder', async () => {
    claim.mockResolvedValue({ ticket: 'tkt_2' })

    await expect(controller.claim({ verifier: 'v'.repeat(43) })).resolves.toEqual({ ticket: 'tkt_2' })
    expect(claim).toHaveBeenCalledWith({ verifier: 'v'.repeat(43) })
  })

  it('answers 404 when no ticket waits for the verifier', async () => {
    claim.mockResolvedValue(null)

    await expect(controller.claim({ verifier: 'v'.repeat(43) })).rejects.toBeInstanceOf(NotFoundException)
  })
})
