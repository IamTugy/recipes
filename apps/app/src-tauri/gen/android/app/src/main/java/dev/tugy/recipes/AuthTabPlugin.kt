package dev.tugy.recipes

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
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

// Sign-in in a Custom Tab (src/components/auth/NativeSignIn.tsx). Google refuses OAuth inside the app's WebView, so
// the website signs in over the app, in the browser's own tab. The tab opens in the app's task: when the website
// opens the app's link, Android brings MainActivity (singleTask) back to the front and closes the tab above it.
@TauriPlugin
class AuthTabPlugin(private val activity: Activity) : Plugin(activity) {
  @Command
  fun open(invoke: Invoke) {
    val url = Uri.parse(invoke.parseArgs(OpenArgs::class.java).url)
    activity.runOnUiThread {
      try {
        CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(activity, url)
      } catch (_: ActivityNotFoundException) {
        // No browser with Custom Tabs: any browser still hands the sign-in back through the app's link.
        activity.startActivity(Intent(Intent.ACTION_VIEW, url))
      }
      invoke.resolve()
    }
  }

  // The installed package (dev.tugy.recipes, or dev.tugy.recipes.beta for a debug build), so the website opens this
  // app and not another one that shares the link scheme.
  @Command
  fun appId(invoke: Invoke) {
    invoke.resolve(JSObject().put("appId", activity.packageName))
  }
}
