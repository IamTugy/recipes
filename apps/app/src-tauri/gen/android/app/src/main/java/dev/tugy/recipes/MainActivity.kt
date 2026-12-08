package dev.tugy.recipes

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.browser.auth.AuthTabIntent

class MainActivity : TauriActivity() {
  // The sign-in Auth Tab's result (AuthTabPlugin.kt). Registered with the activity, before it starts, as Android
  // requires; the plugin, created later, takes the results through onAuthTabResult.
  val authTab = AuthTabIntent.registerActivityResultLauncher(this) { result ->
    onAuthTabResult?.invoke(result.resultCode, result.resultUri)
  }

  // System back, predictive: while the page has somewhere to go back to (a sheet open over the screen, an earlier
  // screen), back goes back in the WebView's history and the web app closes the sheet or shows that screen. With
  // nowhere left, this callback is off, so Android plays its back-to-home animation and leaves the app as usual.
  override val handleBackNavigation: Boolean = false
  private var webView: WebView? = null
  private val backInApp = object : OnBackPressedCallback(false) {
    override fun handleOnBackPressed() {
      webView?.goBack()
    }
  }

  override fun onWebViewCreate(webView: WebView) {
    this.webView = webView
    onBackPressedDispatcher.addCallback(this, backInApp)
  }

  // Every history change (a new screen, a sheet's entry, back), so the callback is on exactly when back stays in the app.
  override fun onWebViewHistoryChanged(webView: WebView) {
    backInApp.isEnabled = webView.canGoBack()
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    InstallStatus.handle(this, intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    InstallStatus.handle(this, intent)
  }

  companion object {
    var onAuthTabResult: ((Int, Uri?) -> Unit)? = null
  }
}
