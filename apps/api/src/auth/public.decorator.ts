import { SetMetadata } from '@nestjs/common'

export const IS_PUBLIC_KEY = 'isPublic'
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true)

// A read someone without an account may make (the app's guest mode): with no Authorization header the request goes
// through with no `userId`, and the handler answers only public data. A request that does send a token is checked as
// usual. Only for GET handlers; every write still needs an account.
export const GUEST_READABLE_KEY = 'guestReadable'
export const GuestReadable = () => SetMetadata(GUEST_READABLE_KEY, true)
