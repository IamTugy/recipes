package dev.tugy.recipes

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.enableEdgeToEdge
import androidx.browser.auth.AuthTabIntent

class MainActivity : TauriActivity() {
  // The sign-in Auth Tab's result (AuthTabPlugin.kt). Registered with the activity, before it starts, as Android
  // requires; the plugin, created later, takes the results through onAuthTabResult.
  val authTab = AuthTabIntent.registerActivityResultLauncher(this) { result ->
    onAuthTabResult?.invoke(result.resultCode, result.resultUri)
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
