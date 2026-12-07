package dev.tugy.recipes

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Channel
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

@InvokeArg
class InstallArgs {
  lateinit var url: String
  lateinit var onProgress: Channel
}

// Updates the app in place from a signed APK (src/components/AppUpdateBanner.tsx): the download streams straight into
// a PackageInstaller session, reporting progress, then Android asks the person to confirm once and replaces the app.
// Android reports back by opening MainActivity (InstallStatus). Android doesn't let an app reopen itself after an
// update, so UpdatedReceiver offers the new version in a notification.
@TauriPlugin
class AppUpdatePlugin(private val activity: Activity) : Plugin(activity) {
  @Command
  fun install(invoke: Invoke) {
    val args = invoke.parseArgs(InstallArgs::class.java)
    thread(name = "app-update") {
      try {
        val sessionId = download(args)
        args.onProgress.send(JSObject().put("phase", "installing"))
        InstallStatus.pending = invoke
        commit(sessionId)
      } catch (error: Exception) {
        invoke.reject(error.message ?: "The update failed")
      }
    }
  }

  private fun download(args: InstallArgs): Int {
    val connection = URL(args.url).openConnection() as HttpURLConnection
    connection.connect()
    if (connection.responseCode != HttpURLConnection.HTTP_OK) error("Download answered ${connection.responseCode}")
    val total = connection.contentLengthLong
    val installer = activity.packageManager.packageInstaller
    val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
    if (total > 0) params.setSize(total)
    // Once this app installed itself, later updates need no confirmation.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
    val sessionId = installer.createSession(params)
    installer.openSession(sessionId).use { session ->
      connection.inputStream.use { input ->
        session.openWrite("update.apk", 0, total).use { output ->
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
