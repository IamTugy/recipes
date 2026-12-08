import type { CSSProperties } from "react"
import { useTheme } from "@/hooks/useTheme"
import { useLanguage } from "@/hooks/useLanguage"
import { t } from "@/i18n"
import { ABOVE_BOTTOM_BARS } from "@/lib/bottomBars"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme } = useTheme()
  const { lang } = useLanguage()

  return (
    <Sonner
      theme={theme}
      dir={lang === "he" ? "rtl" : "ltr"}
      containerAriaLabel={t[lang].notifications}
      // Above the phone's tab bar, a running timer and the cooking bar, never on top of them.
      offset={{ bottom: ABOVE_BOTTOM_BARS }}
      mobileOffset={{ bottom: ABOVE_BOTTOM_BARS }}
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
          // Sonner's own CSS is unlayered, so these need `!` to win over it.
          actionButton: "bg-wine-fill! text-bg! font-semibold! rounded-lg! px-3!",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
