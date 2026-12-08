package dev.tugy.recipes

import android.app.Activity
import android.os.CancellationSignal
import android.util.Log
import androidx.core.content.ContextCompat
import androidx.credentials.CredentialManager
import androidx.credentials.CredentialManagerCallback
import androidx.credentials.CredentialOption
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetCredentialResponse
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential

@InvokeArg
class GoogleSignInArgs {
  // The web OAuth client of Clerk's Google connection: the ID token is issued for it, so Clerk accepts it.
  lateinit var clientId: String
}

// Native "Sign in with Google" (src/lib/googleSignIn.ts): Android's Credential Manager shows the phone's Google
// accounts in a bottom sheet and returns a Google ID token, which the web layer hands to Clerk. No browser at all.
//
// Always resolves, never rejects, with { status: "ok", idToken } | { status: "cancelled", message }
// | { status: "no-account" } | { status: "error", message }, so the web layer reads one shape and falls back to the
// browser on an error. A cancellation carries Credential Manager's message: "[16] Cancelled by user." when the
// person closed the sheet, "[16] Account reauth failed." when Google refused after the pick (no Android OAuth
// client for this package and signing certificate). Every failure is logged under the GoogleSignIn tag.
@TauriPlugin
class GoogleSignInPlugin(private val activity: Activity) : Plugin(activity) {
  private val credentials by lazy { CredentialManager.create(activity) }

  @Command
  fun signIn(invoke: Invoke) {
    val clientId = invoke.parseArgs(GoogleSignInArgs::class.java).clientId
    // First the bottom sheet with the accounts already on the phone.
    val sheet = GetGoogleIdOption.Builder()
      .setServerClientId(clientId)
      .setFilterByAuthorizedAccounts(false)
      .setAutoSelectEnabled(false)
      .build()
    request(sheet, invoke) { error ->
      if (error is NoCredentialException) {
        // No account in the sheet: Google's own sign-in screen, which can also add an account to the phone.
        request(GetSignInWithGoogleOption.Builder(clientId).build(), invoke) { resolveError(invoke, it) }
      } else {
        resolveError(invoke, error)
      }
    }
  }

  private fun request(option: CredentialOption, invoke: Invoke, onError: (GetCredentialException) -> Unit) {
    val request = GetCredentialRequest.Builder().addCredentialOption(option).build()
    credentials.getCredentialAsync(
      activity,
      request,
      CancellationSignal(),
      ContextCompat.getMainExecutor(activity),
      object : CredentialManagerCallback<GetCredentialResponse, GetCredentialException> {
        override fun onResult(result: GetCredentialResponse) {
          val credential = result.credential
          if (credential is CustomCredential && credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
            val token = try {
              GoogleIdTokenCredential.createFrom(credential.data).idToken
            } catch (e: Exception) {
              Log.w(TAG, "Google ID token unreadable", e)
              return invoke.resolve(JSObject().put("status", "error").put("message", "${e.javaClass.simpleName}: ${e.message}"))
            }
            invoke.resolve(JSObject().put("status", "ok").put("idToken", token))
          } else {
            Log.w(TAG, "Unexpected credential ${credential.type}")
            invoke.resolve(JSObject().put("status", "error").put("message", "Unexpected credential ${credential.type}"))
          }
        }

        override fun onError(e: GetCredentialException) = onError(e)
      },
    )
  }

  private fun resolveError(invoke: Invoke, error: GetCredentialException) {
    val detail = "${error.javaClass.simpleName} (${error.type.substringAfterLast('.')}): ${error.message}"
    Log.w(TAG, "Credential Manager failed: $detail (if Google refused after the pick, check the Android OAuth client for ${activity.packageName} and this build's signing SHA-1)", error)
    val result = when (error) {
      is GetCredentialCancellationException -> JSObject().put("status", "cancelled").put("message", detail)
      is NoCredentialException -> JSObject().put("status", "no-account")
      // Also a missing Android OAuth client for this package and signing certificate ("developer console is not set
      // up correctly"): the web layer logs it and signs in through the browser.
      else -> JSObject().put("status", "error").put("message", detail)
    }
    invoke.resolve(result)
  }

  private companion object {
    const val TAG = "GoogleSignIn"
  }
}
