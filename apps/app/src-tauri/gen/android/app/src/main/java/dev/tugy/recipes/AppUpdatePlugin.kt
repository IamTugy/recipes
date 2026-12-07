package dev.tugy.recipes

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageInstaller
import android.content.pm.PackageManager
import android.os.Build
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Channel
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.UpdateAvailability
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import kotlin.concurrent.thread
import org.json.JSONObject

@InvokeArg
class InstallArgs {
  lateinit var url: String
  lateinit var onProgress: Channel
}

// Two ways to update, never mixed (docs/DESIGN.md, "Android updates and signing"). Google Play re-signs its builds
// with its own key, and Android only updates an app with an APK signed by the same key, so:
// - installed by Google Play: Play updates it, through the in-app updates API (playUpdateInfo, playUpdate);
// - installed from the GitHub release APK: that APK updates it in place (install), after checking the downloaded APK
//   is signed by the same key as the installed app.
// source tells the page which one this install is (src/lib/appUpdateChannel.ts).
//
// install: the download is checked, then streamed into a PackageInstaller session with progress; Android asks the
// person to confirm once and replaces the app, reporting back by opening MainActivity (InstallStatus). Android
// doesn't let an app reopen itself after an update, so UpdatedReceiver offers the new version in a notification.
@TauriPlugin
class AppUpdatePlugin(private val activity: Activity) : Plugin(activity) {
  private val playUpdates by lazy { AppUpdateManagerFactory.create(activity) }

  // Who installed the app (a package name, null for adb or unknown) and the SHA-256 of its signing certificate.
  @Command
  fun source(invoke: Invoke) {
    invoke.resolve(JSObject().put("installer", installerPackage() ?: JSONObject.NULL).put("signer", signerOf(installedPackage()) ?: JSONObject.NULL))
  }

  // Whether Google Play has a newer version for this install, and its version code.
  @Command
  fun playUpdateInfo(invoke: Invoke) {
    playUpdates.appUpdateInfo
      .addOnSuccessListener { info ->
        val available = info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE &&
          info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)
        invoke.resolve(JSObject().put("available", available).put("versionCode", info.availableVersionCode()))
      }
      .addOnFailureListener { error -> invoke.reject(error.message ?: "Google Play didn't answer") }
  }

  // Google Play's own update screen over the app; Play restarts the app on the new version.
  @Command
  fun playUpdate(invoke: Invoke) {
    playUpdates.appUpdateInfo
      .addOnSuccessListener { info ->
        @Suppress("DEPRECATION")
        val started = playUpdates.startUpdateFlowForResult(
          info, activity, AppUpdateOptions.defaultOptions(AppUpdateType.IMMEDIATE), PLAY_UPDATE_REQUEST,
        )
        if (started) invoke.resolve() else invoke.reject("Google Play has no update to install")
      }
      .addOnFailureListener { error -> invoke.reject(error.message ?: "Google Play didn't answer") }
  }

  @Command
  fun install(invoke: Invoke) {
    val args = invoke.parseArgs(InstallArgs::class.java)
    thread(name = "app-update") {
      val apk = File(activity.cacheDir, "update.apk")
      try {
        download(args, apk)
        requireSameSigner(apk)
        args.onProgress.send(JSObject().put("phase", "installing"))
        InstallStatus.pending = invoke
        commit(session(apk))
      } catch (error: Exception) {
        invoke.reject(error.message ?: "The update failed")
      } finally {
        apk.delete()
      }
    }
  }

  private fun download(args: InstallArgs, apk: File) {
    val connection = URL(args.url).openConnection() as HttpURLConnection
    connection.connect()
    if (connection.responseCode != HttpURLConnection.HTTP_OK) error("Download answered ${connection.responseCode}")
    val total = connection.contentLengthLong
    connection.inputStream.use { input ->
      apk.outputStream().use { output ->
        val buffer = ByteArray(64 * 1024)
        var written = 0L
        var reported = -1
        while (true) {
          val read = input.read(buffer)
          if (read < 0) break
          output.write(buffer, 0, read)
          written += read
          val percent = if (total > 0) (written * 100 / total).toInt() else -1
          if (percent != reported) {
            reported = percent
            args.onProgress.send(JSObject().put("phase", "downloading").put("received", written).put("total", total))
          }
        }
      }
    }
  }

  // Android refuses an update signed by another key, after the download and with a vague error: say it plainly,
  // before asking the person anything.
  private fun requireSameSigner(apk: File) {
    val downloaded = archivePackage(apk) ?: error("The download isn't an Android app")
    if (downloaded.packageName != activity.packageName) error("The download is another app (${downloaded.packageName})")
    if (signerOf(downloaded) != signerOf(installedPackage())) error("signature-mismatch")
  }

  private fun session(apk: File): Int {
    val installer = activity.packageManager.packageInstaller
    val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
    params.setSize(apk.length())
    // Once this app installed itself, later updates need no confirmation.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
    val sessionId = installer.createSession(params)
    installer.openSession(sessionId).use { session ->
      apk.inputStream().use { input ->
        session.openWrite("update.apk", 0, apk.length()).use { output ->
          input.copyTo(output, 64 * 1024)
          session.fsync(output)
        }
      }
    }
    return sessionId
  }

  // The status comes back as an activity intent, so the confirmation can open over the app.
  private fun commit(sessionId: Int) {
    val intent = Intent(activity, MainActivity::class.java).setAction(InstallStatus.ACTION)
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
    val pendingIntent = PendingIntent.getActivity(activity, sessionId, intent, flags)
    activity.packageManager.packageInstaller.openSession(sessionId).use { it.commit(pendingIntent.intentSender) }
  }

  private fun installerPackage(): String? {
    val manager = activity.packageManager
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      manager.getInstallSourceInfo(activity.packageName).installingPackageName
    } else {
      @Suppress("DEPRECATION")
      manager.getInstallerPackageName(activity.packageName)
    }
  }

  @Suppress("DEPRECATION")
  private fun installedPackage(): PackageInfo =
    activity.packageManager.getPackageInfo(activity.packageName, SIGNATURE_FLAGS)

  @Suppress("DEPRECATION")
  private fun archivePackage(apk: File): PackageInfo? =
    activity.packageManager.getPackageArchiveInfo(apk.path, SIGNATURE_FLAGS)

  private companion object {
    const val PLAY_UPDATE_REQUEST = 7301

    @Suppress("DEPRECATION")
    val SIGNATURE_FLAGS =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) PackageManager.GET_SIGNING_CERTIFICATES else PackageManager.GET_SIGNATURES

    // The SHA-256 of the certificate the APK is signed with, as AA:BB:..., the form keytool, apksigner and
    // assetlinks.json print.
    @Suppress("DEPRECATION")
    fun signerOf(info: PackageInfo): String? {
      val certificate = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        info.signingInfo?.apkContentsSigners?.firstOrNull()
      } else {
        info.signatures?.firstOrNull()
      } ?: return null
      return MessageDigest.getInstance("SHA-256").digest(certificate.toByteArray()).joinToString(":") { "%02X".format(it) }
    }
  }
}

// PackageInstaller's answer, delivered to MainActivity: show Android's confirmation when it needs one, report a
// refusal or failure to the page.
object InstallStatus {
  const val ACTION = "dev.tugy.recipes.INSTALL_STATUS"
  var pending: Invoke? = null

  fun handle(activity: Activity, intent: Intent?) {
    if (intent?.action != ACTION) return
    when (val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
      PackageInstaller.STATUS_PENDING_USER_ACTION -> {
        @Suppress("DEPRECATION")
        val confirm = intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT) ?: return
        activity.startActivity(confirm)
      }
      PackageInstaller.STATUS_SUCCESS -> pending?.resolve()
      else -> {
        val message = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE) ?: "status $status"
        pending?.reject(message)
        pending = null
      }
    }
  }
}

// Android sends this to the new version right after it replaced the old one. Starting an activity from here is
// blocked (Android 10+), so a notification opens the updated app with one tap.
class UpdatedReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Intent.ACTION_MY_PACKAGE_REPLACED) return
    val manager = context.getSystemService(NotificationManager::class.java)
    manager.createNotificationChannel(
      NotificationChannel(CHANNEL, context.getString(R.string.update_channel), NotificationManager.IMPORTANCE_HIGH),
    )
    val open = Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val tap = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE)
    val notification = Notification.Builder(context, CHANNEL)
      .setSmallIcon(android.R.drawable.stat_sys_download_done)
      .setContentTitle(context.getString(R.string.update_done_title))
      .setContentText(context.getString(R.string.update_done_text))
      .setContentIntent(tap)
      .setAutoCancel(true)
      .build()
    manager.notify(NOTIFICATION_ID, notification)
  }

  private companion object {
    const val CHANNEL = "app-update"
    const val NOTIFICATION_ID = 7001
  }
}
