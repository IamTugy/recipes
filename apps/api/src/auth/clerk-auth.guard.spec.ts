import { ExecutionContext, UnauthorizedException } from '@nestjs/common'
import { ClerkAuthGuard } from './clerk-auth.guard'
import { GUEST_READABLE_KEY } from './public.decorator'

const mockGetUser = jest.fn()

jest.mock('@clerk/backend', () => ({
  verifyToken: jest.fn(),
  createClerkClient: jest.fn(() => ({ users: { getUser: mockGetUser } })),
}))

import { verifyToken, createClerkClient } from '@clerk/backend'

function contextWithHeader(header?: string): ExecutionContext {
  const req: any = { headers: header ? { authorization: header } : {} }
  return {
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => ({}) }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext
}

describe('ClerkAuthGuard', () => {
  const usersService = { upsertFromClerk: jest.fn() }
  const configService = { get: () => 'sk_test_xxx' }
  const reflector = { getAllAndOverride: () => false }

  beforeEach(() => {
    jest.clearAllMocks()
    mockGetUser.mockResolvedValue({ emailAddresses: [{ emailAddress: 'a@b.com' }], firstName: 'A', lastName: 'B', imageUrl: 'https://img.clerk.dev/a.jpg' })
  })

  it('rejects when no Authorization header is present', async () => {
    const guard = new ClerkAuthGuard(reflector as any, configService as any, usersService as any)
    await expect(guard.canActivate(contextWithHeader())).rejects.toThrow(UnauthorizedException)
  })

  it('rejects when token verification fails', async () => {
    ;(verifyToken as jest.Mock).mockRejectedValue(new Error('bad token'))
    const guard = new ClerkAuthGuard(reflector as any, configService as any, usersService as any)
    await expect(guard.canActivate(contextWithHeader('Bearer badtoken'))).rejects.toThrow(UnauthorizedException)
  })

  it('attaches userId and upserts the user on valid token', async () => {
    ;(verifyToken as jest.Mock).mockResolvedValue({ sub: 'user_1' })
    const guard = new ClerkAuthGuard(reflector as any, configService as any, usersService as any)
    const req: any = { headers: { authorization: 'Bearer goodtoken' } }
    const context = {
      switchToHttp: () => ({ getRequest: () => req, getResponse: () => ({}) }),
      getHandler: () => undefined,
      getClass: () => undefined,
    } as unknown as ExecutionContext

    await expect(guard.canActivate(context)).resolves.toBe(true)
    expect(req.userId).toBe('user_1')
    expect(usersService.upsertFromClerk).toHaveBeenCalledWith('user_1', 'a@b.com', 'A B', 'https://img.clerk.dev/a.jpg')
  })

  it('falls back to just the first name when Clerk has no last name', async () => {
    ;(verifyToken as jest.Mock).mockResolvedValue({ sub: 'user_1' })
    mockGetUser.mockResolvedValue({ emailAddresses: [{ emailAddress: 'a@b.com' }], firstName: 'A', imageUrl: 'https://img.clerk.dev/a.jpg' })
    const guard = new ClerkAuthGuard(reflector as any, configService as any, usersService as any)
    const context = contextWithHeader('Bearer goodtoken')

    await guard.canActivate(context)

    expect(usersService.upsertFromClerk).toHaveBeenCalledWith('user_1', 'a@b.com', 'A', 'https://img.clerk.dev/a.jpg')
  })

  it('allows public routes through without a token', async () => {
    const publicReflector = { getAllAndOverride: () => true }
    const guard = new ClerkAuthGuard(publicReflector as any, configService as any, usersService as any)
    await expect(guard.canActivate(contextWithHeader())).resolves.toBe(true)
    expect(usersService.upsertFromClerk).not.toHaveBeenCalled()
  })

  describe('guest-readable routes', () => {
    const guestReflector = { getAllAndOverride: (key: string) => key === GUEST_READABLE_KEY }
    const request = (init: { method: string; authorization?: string }) => {
      const req: any = { method: init.method, headers: init.authorization ? { authorization: init.authorization } : {} }
      const context = {
        switchToHttp: () => ({ getRequest: () => req, getResponse: () => ({}) }),
        getHandler: () => undefined,
        getClass: () => undefined,
      } as unknown as ExecutionContext
      return { req, context }
    }

    it('lets a GET without a token through with no user', async () => {
      const guard = new ClerkAuthGuard(guestReflector as any, configService as any, usersService as any)
      const { req, context } = request({ method: 'GET' })
      await expect(guard.canActivate(context)).resolves.toBe(true)
      expect(req.userId).toBeUndefined()
    })

    it('still refuses a write without a token', async () => {
      const guard = new ClerkAuthGuard(guestReflector as any, configService as any, usersService as any)
      await expect(guard.canActivate(request({ method: 'POST' }).context)).rejects.toThrow(UnauthorizedException)
    })

    it('still checks a token when one is sent', async () => {
      ;(verifyToken as jest.Mock).mockRejectedValue(new Error('bad token'))
      const guard = new ClerkAuthGuard(guestReflector as any, configService as any, usersService as any)
      await expect(guard.canActivate(request({ method: 'GET', authorization: 'Bearer bad' }).context)).rejects.toThrow(UnauthorizedException)
    })
  })

  it('constructs the Clerk client once, not per request', async () => {
    ;(createClerkClient as jest.Mock).mockClear()
    ;(verifyToken as jest.Mock).mockResolvedValue({ sub: 'user_1' })
    const guard = new ClerkAuthGuard(reflector as any, configService as any, usersService as any)
    expect(createClerkClient).toHaveBeenCalledTimes(1)

    await guard.canActivate(contextWithHeader('Bearer goodtoken'))
    await guard.canActivate(contextWithHeader('Bearer goodtoken'))
    expect(createClerkClient).toHaveBeenCalledTimes(1)
  })

  it('still authorizes when the Clerk getUser call fails', async () => {
    ;(verifyToken as jest.Mock).mockResolvedValue({ sub: 'user_1' })
    mockGetUser.mockRejectedValue(new Error('clerk is down'))
    const guard = new ClerkAuthGuard(reflector as any, configService as any, usersService as any)
    const context = contextWithHeader('Bearer goodtoken')
    const req = context.switchToHttp().getRequest()

    await expect(guard.canActivate(context)).resolves.toBe(true)
    expect(req.userId).toBe('user_1')
    expect(usersService.upsertFromClerk).not.toHaveBeenCalled()
  })

  it('still authorizes when the profile upsert fails', async () => {
    ;(verifyToken as jest.Mock).mockResolvedValue({ sub: 'user_1' })
    usersService.upsertFromClerk.mockRejectedValue(new Error('mongo is down'))
    const guard = new ClerkAuthGuard(reflector as any, configService as any, usersService as any)
    const context = contextWithHeader('Bearer goodtoken')
    const req = context.switchToHttp().getRequest()

    await expect(guard.canActivate(context)).resolves.toBe(true)
    expect(req.userId).toBe('user_1')
  })

  it('authenticates as the owner via the personal API key, bypassing Clerk entirely', async () => {
    const apiKeyConfig = { get: (key: string) => (key === 'RECIPES_API_KEY' ? 'secret123' : key === 'OWNER_USER_ID' ? 'owner_1' : 'sk_test_xxx') }
    const guard = new ClerkAuthGuard(reflector as any, apiKeyConfig as any, usersService as any)
    const context = contextWithHeader('Bearer secret123')
    const req = context.switchToHttp().getRequest()

    await expect(guard.canActivate(context)).resolves.toBe(true)
    expect(req.userId).toBe('owner_1')
    expect(verifyToken).not.toHaveBeenCalled()
    expect(usersService.upsertFromClerk).not.toHaveBeenCalled()
  })

  it('accepts an MCP-issued JWT and sets userId from its claim', async () => {
    const { SignJWT } = await import('jose')
    const secret = new TextEncoder().encode('test-mcp-secret')
    const token = await new SignJWT({ userId: 'user_from_mcp' })
      .setProtectedHeader({ alg: 'HS256' })
      .sign(secret)

    const config = { get: (key: string) => (key === 'MCP_JWT_SECRET' ? 'test-mcp-secret' : key === 'CLERK_SECRET_KEY' ? 'sk_test_xxx' : undefined) }
    const guard = new ClerkAuthGuard(reflector as any, config as any, usersService as any)
    const context = contextWithHeader(`Bearer ${token}`)
    const req = context.switchToHttp().getRequest()

    await expect(guard.canActivate(context)).resolves.toBe(true)
    expect(req.userId).toBe('user_from_mcp')
    expect(verifyToken).not.toHaveBeenCalled()
  })

  it('falls through to normal Clerk verification when MCP_JWT_SECRET is set but the token is not one of ours', async () => {
    ;(verifyToken as jest.Mock).mockResolvedValue({ sub: 'user_1' })
    const config = { get: (key: string) => (key === 'MCP_JWT_SECRET' ? 'test-mcp-secret' : key === 'CLERK_SECRET_KEY' ? 'sk_test_xxx' : undefined) }
    const guard = new ClerkAuthGuard(reflector as any, config as any, usersService as any)
    const context = contextWithHeader('Bearer some-clerk-session-token')
    const req = context.switchToHttp().getRequest()

    await expect(guard.canActivate(context)).resolves.toBe(true)
    expect(req.userId).toBe('user_1')
    expect(verifyToken).toHaveBeenCalled()
  })

  it('falls through to normal Clerk verification when the token does not match the API key', async () => {
    ;(verifyToken as jest.Mock).mockResolvedValue({ sub: 'user_1' })
    const apiKeyConfig = { get: (key: string) => (key === 'RECIPES_API_KEY' ? 'secret123' : key === 'OWNER_USER_ID' ? 'owner_1' : 'sk_test_xxx') }
    const guard = new ClerkAuthGuard(reflector as any, apiKeyConfig as any, usersService as any)
    const context = contextWithHeader('Bearer someone-elses-token')
    const req = context.switchToHttp().getRequest()

    await expect(guard.canActivate(context)).resolves.toBe(true)
    expect(req.userId).toBe('user_1')
    expect(verifyToken).toHaveBeenCalled()
  })
})
