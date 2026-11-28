package expo.modules.heimweglive

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import org.json.JSONObject

/**
 * The Heimweg ongoing notification (src/live/heimweg.android.ts builds the spec, src/live/heimweg-core.ts `AndroidSpec`).
 * Platform Notification.Builder, not RemoteViews: Android 16 promotes only standard styles to Live Updates.
 */
object HeimwegNotifier {
  private const val CHANNEL = "heimweg"
  private const val ID = 7031
  private const val PREFS = "heimweg_live"
  const val ACTION_NEXT = "expo.modules.heimweglive.NEXT"
  const val ACTION_DISMISSED = "expo.modules.heimweglive.DISMISSED"

  fun isActive(ctx: Context): Boolean =
    manager(ctx).activeNotifications.any { it.id == ID }

  fun enabled(ctx: Context): Boolean = manager(ctx).areNotificationsEnabled()

  fun promoted(ctx: Context): Boolean =
    Build.VERSION.SDK_INT >= 36 && manager(ctx).canPostPromotedNotifications()

  /** Posts or replaces the notification. With [onlyIfActive], a dismissed one stays dismissed (Live Update rule). */
  fun show(ctx: Context, json: String, onlyIfActive: Boolean): Boolean {
    if (onlyIfActive && !isActive(ctx)) return false
    val spec = JSONObject(json)
    val nm = manager(ctx)
    if (Build.VERSION.SDK_INT >= 26) {
      // DEFAULT keeps it eligible for promotion (MIN isn't); no sound, the user started it in the app.
      val channel = NotificationChannel(CHANNEL, spec.optString("channel", "Heimweg"), NotificationManager.IMPORTANCE_DEFAULT)
      channel.setSound(null, null)
      channel.enableVibration(false)
      nm.createNotificationChannel(channel)
    }
    nm.notify(ID, build(ctx, spec))
    schedule(ctx, spec)
    return true
  }

  fun cancel(ctx: Context) {
    schedule(ctx, null)
    manager(ctx).cancel(ID)
  }

  private fun build(ctx: Context, spec: JSONObject): Notification {
    val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(ctx, CHANNEL) else @Suppress("DEPRECATION") Notification.Builder(ctx)
    val text = spec.optString("text")
    val ongoing = spec.optBoolean("ongoing")
    b.setSmallIcon(smallIcon(ctx))
      .setContentTitle(spec.optString("title"))
      .setContentText(text)
      .setStyle(Notification.BigTextStyle().bigText(text))
      .setOnlyAlertOnce(true)
      .setOngoing(ongoing)
      .setAutoCancel(!ongoing)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setContentIntent(open(ctx, spec.optString("url")))
      .setDeleteIntent(broadcast(ctx, ACTION_DISMISSED, 2))
    spec.optString("sub").takeIf { it.isNotEmpty() }?.let { b.setSubText(it) }
    spec.optString("color").takeIf { it.isNotEmpty() }?.let { runCatching { b.setColor(Color.parseColor(it)) } }
    val whenMs = spec.optLong("when", 0L)
    if (whenMs > 0) {
      // The system draws the countdown (header and Live Update chip); no per-second updates from us.
      b.setWhen(whenMs).setShowWhen(true).setUsesChronometer(true)
      if (Build.VERSION.SDK_INT >= 24) b.setChronometerCountDown(true)
    } else {
      b.setShowWhen(false)
    }
    val timeoutAt = spec.optLong("timeoutAt", 0L)
    if (timeoutAt > 0 && Build.VERSION.SDK_INT >= 26) {
      b.setTimeoutAfter(maxOf(1L, timeoutAt - System.currentTimeMillis()))
    }
    if (Build.VERSION.SDK_INT >= 36) b.setRequestPromotedOngoing(ongoing)
    return b.build()
  }

  /** The next phase (leave now → count down to the departure) is posted by an alarm at `nextAt`. */
  private fun schedule(ctx: Context, spec: JSONObject?) {
    val am = ctx.getSystemService(AlarmManager::class.java)
    val pending = broadcast(ctx, ACTION_NEXT, 1)
    am.cancel(pending)
    val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val next = spec?.optJSONObject("next")
    val at = spec?.optLong("nextAt", 0L) ?: 0L
    if (next == null || at <= System.currentTimeMillis()) {
      prefs.edit().remove("next").apply()
      return
    }
    prefs.edit().putString("next", next.toString()).apply()
    // Exact only if the user allowed exact alarms; otherwise the system may post it a few minutes late.
    if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending)
    } else {
      am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending)
    }
  }

  fun onAlarm(ctx: Context, action: String?) {
    val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    when (action) {
      ACTION_NEXT -> {
        val next = prefs.getString("next", null) ?: return
        prefs.edit().remove("next").apply()
        show(ctx, next, onlyIfActive = true)
      }
      ACTION_DISMISSED -> cancel(ctx)
    }
  }

  private fun manager(ctx: Context) = ctx.getSystemService(NotificationManager::class.java)

  private fun smallIcon(ctx: Context): Int {
    // The expo-notifications config plugin icon when set, else the app icon.
    val res = ctx.resources.getIdentifier("notification_icon", "drawable", ctx.packageName)
    return if (res != 0) res else ctx.applicationInfo.icon
  }

  private fun open(ctx: Context, url: String): PendingIntent? {
    val intent = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: return null
    if (url.isNotEmpty()) {
      intent.action = Intent.ACTION_VIEW
      intent.data = Uri.parse(url)
    }
    return PendingIntent.getActivity(ctx, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  private fun broadcast(ctx: Context, action: String, code: Int): PendingIntent =
    PendingIntent.getBroadcast(
      ctx, code, Intent(ctx, HeimwegReceiver::class.java).setAction(action),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )
}

class HeimwegReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) = HeimwegNotifier.onAlarm(context, intent.action)
}
