import type { ClerkProvider } from '@clerk/react'
import type { ComponentProps } from 'react'

type Appearance = NonNullable<ComponentProps<typeof ClerkProvider>['appearance']>

// Clerk's own styles go into this cascade layer, ordered below Tailwind's utilities in index.css, so the classes in `elements` win
// without `!important`.
const CLERK_LAYER = 'clerk'

const token = (name: string) => `rgb(var(--${name}))`

// Every colour is a design token read at runtime, so light and dark follow the theme with one appearance object.
export const clerkAppearance = {
  cssLayerName: CLERK_LAYER,
  variables: {
    colorBackground: token('bg'),
    colorForeground: token('ink'),
    colorMutedForeground: token('ink'),
    colorNeutral: token('ink'),
    colorPrimary: token('wine-fill'),
    colorPrimaryForeground: token('on-wine'),
    colorDanger: token('tomato'),
    colorSuccess: token('herb'),
    colorInput: token('card'),
    colorInputForeground: token('ink'),
    colorRing: token('wine'),
    colorShadow: 'transparent',
    fontFamily: 'inherit',
    fontFamilyButtons: 'inherit',
    fontSize: '1rem',
    borderRadius: '1rem',
  },
} satisfies Appearance

// The sign-in screen draws its own logo, title and frame; Clerk only supplies the form, styled as part of the page.
export const signInAppearance = {
  options: {
    logoPlacement: 'none',
    socialButtonsVariant: 'blockButton',
    socialButtonsPlacement: 'top',
  },
  elements: {
    rootBox: 'w-full',
    cardBox: 'w-full max-w-none overflow-visible rounded-none border-0 bg-transparent shadow-none',
    card: 'gap-6 rounded-none border-0 bg-transparent p-0 shadow-none',
    header: 'hidden',
    // The footer keeps the sign-up link; only the "Secured by" branding row goes.
    footer: 'mt-4 bg-none bg-transparent shadow-none *:bg-none',
    footerItem: 'hidden',
    footerAction: 'justify-center bg-transparent',
    footerActionText: 'text-ink/60',
    socialButtons: 'gap-3',
    socialButtonsBlockButton:
      'relative h-14 overflow-visible rounded-full border border-tint/10 bg-card px-5 text-ink shadow-none hover:bg-surface',
    socialButtonsBlockButtonText: 'min-w-0 truncate text-base font-medium text-ink',
    socialButtonsProviderIcon: 'size-5',
    // Clerk pins "Last used" over the label, which cuts it off. Hang it on the button's top edge instead, so the label
    // keeps the full width on the narrowest phone.
    lastAuthenticationStrategyBadge:
      'absolute -top-2.5 inset-e-4 inset-s-auto translate-x-0 translate-y-0 rounded-full bg-wine-fill px-2 py-0.5 text-xs font-semibold text-on-wine shadow-none',
    dividerLine: 'bg-tint/10',
    dividerText: 'text-sm text-ink/50',
    formFieldLabel: 'text-sm font-medium text-ink/70',
    formFieldInput:
      'h-14 rounded-2xl border border-tint/10 bg-card px-4 text-base text-ink shadow-none placeholder:text-ink/40 focus:border-wine',
    formButtonPrimary:
      'h-14 rounded-full bg-wine-fill bg-none text-base font-semibold text-on-wine shadow-none hover:bg-wine/90',
    // The arrow says "forward". Clerk mirrors it in RTL itself (a transform); adding a flip here would cancel that.
    footerActionLink: 'font-medium text-wine',
    identityPreview: 'rounded-2xl border-tint/10 bg-card',
    otpCodeFieldInput: 'border-tint/20 text-ink',
    alert: 'rounded-2xl',
  },
} satisfies Appearance
