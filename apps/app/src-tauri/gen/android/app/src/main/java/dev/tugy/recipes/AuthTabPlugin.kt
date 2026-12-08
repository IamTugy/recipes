package dev.tugy.recipes

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import androidx.browser.auth.AuthTabIntent
import androidx.browser.customtabs.CustomTabsClient
import androidx.browser.customtabs.CustomTabsIntent
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class OpenArgs {
  lateinit var url: String
}

// The browser fallback for sign-in (src/lib/authTab.ts), when native Google sign-in (GoogleSignInPlugin.kt) can't run.
//
// An Auth Tab (Chrome 137+) is made for this: the website ends on the app's link (dev.tugy.recipes://auth?ticket=...),
// the browser closes the tab itself and hands the link back here, and `open` resolves with it:
// { status: "returned", url } or { status: "cancelled" }.
// A browser without Auth Tabs gets a Custom Tab in the app's task; the website opens the app's link, Android brings
// MainActivity (singleTask) back over the tab, and `open` resolves at once with { status: "opened" }.
@TauriPlugin
class AuthTabPlugin(private val activity: Activity) : Plugin(activity) {
  init {
    MainActivity.onAuthTabResult = { code, uri -> finish(code, uri) }
  }

  private var pending: Invoke? = null

  // Whether the default browser has Auth Tabs, for the website to end on the plain app link (see nativeApp.ts).
  @Command
  fun support(invoke: Invoke) {
    invoke.resolve(JSObject().put("authTab", authTabBrowser() != null))
  }

  @Command
  fun open(invoke: Invoke) {
    val url = Uri.parse(invoke.parseArgs(OpenArgs::class.java).url)
    val launcher = (activity as? MainActivity)?.authTab
    activity.runOnUiThread {
      if (launcher != null && authTabBrowser() != null) {
        pending?.resolve(JSObject().put("status", "cancelled"))
        pending = invoke
        AuthTabIntent.Builder().build().launch(launcher, url, APP_SCHEME)
        return@runOnUiThread
      }
      try {
        CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(activity, url)
      } catch (_: ActivityNotFoundException) {
        // No browser with Custom Tabs: any browser still hands the sign-in back through the app's link.
        activity.startActivity(Intent(Intent.ACTION_VIEW, url))
      }
      invoke.resolve(JSObject().put("status", "opened"))
    }
  }

  // The installed package (dev.tugy.recipes, or dev.tugy.recipes.beta for a debug build), so the website opens this
  // app and not another one that shares the link scheme.
  @Command
  fun appId(invoke: Invoke) {
    invoke.resolve(JSObject().put("appId", activity.packageName))
  }

  private fun authTabBrowser(): String? =
    CustomTabsClient.getPackageName(activity, null)?.takeIf { CustomTabsClient.isAuthTabSupported(activity, it) }

  private fun finish(code: Int, uri: Uri?) {
    val invoke = pending ?: return
    pending = null
    invoke.resolve(
      if (code == AuthTabIntent.RESULT_OK && uri != null) JSObject().put("status", "returned").put("url", uri.toString())
      else JSObject().put("status", "cancelled"),
    )
  }

  companion object {
    const val APP_SCHEME = "dev.tugy.recipes"
  }
}
