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
 * The live ongoing notifications: Heimweg (src/live/heimweg.android.ts, `AndroidSpec` in src/live/heimweg-core.ts) and,
 * each in its own slot, a round on the night (src/live/round-live.android.ts, `"slot": "round"` in the spec) and a
 * secured deal (src/live/deal-live.android.ts, `"slot": "deal"`).
 * Each slot has its own notification id, channel, prefs and PendingIntent codes, so all can show at once.
 * Platform Notification.Builder, not RemoteViews: Android 16 promotes only standard styles to Live Updates.
 */
object HeimwegNotifier {
  const val ACTION_NEXT = "expo.modules.heimweglive.NEXT"
  const val ACTION_DISMISSED = "expo.modules.heimweglive.DISMISSED"
  const val EXTRA_SLOT = "slot"
  val SLOTS = listOf("heimweg", "round", "deal")

  /** [code]: base PendingIntent request code (open = code, next = code + 1, dismissed = code + 2). */
  private class Slot(val name: String, val id: Int, val channel: String, val channelName: String, val prefs: String, val code: Int)

  // Heimweg keeps the ids of the builds before slots, so a running one and its scheduled alarm carry over.
  private val HEIMWEG = Slot("heimweg", 7031, "heimweg", "Heimweg", "heimweg_live", 0)
  private val ROUND = Slot("round", 7032, "round", "Runden", "round_live", 3)
  private val DEAL = Slot("deal", 7033, "deal", "Deals", "deal_live", 6)

  private fun slotOf(name: String?): Slot = when (name) {
    ROUND.name -> ROUND
    DEAL.name -> DEAL
    else -> HEIMWEG
  }

  fun isActive(ctx: Context, slot: String? = null): Boolean {
    val id = slotOf(slot).id
    return manager(ctx).activeNotifications.any { it.id == id }
  }

  fun enabled(ctx: Context): Boolean = manager(ctx).areNotificationsEnabled()

  fun promoted(ctx: Context): Boolean =
    Build.VERSION.SDK_INT >= 36 && manager(ctx).canPostPromotedNotifications()

  /** Posts or replaces the notification of the spec's slot. With [onlyIfActive], a dismissed one stays dismissed (Live Update rule). */
  fun show(ctx: Context, json: String, onlyIfActive: Boolean): Boolean {
    val spec = JSONObject(json)
    val s = slotOf(spec.optString("slot"))
    if (onlyIfActive && !isActive(ctx, s.name)) return false
    val nm = manager(ctx)
    if (Build.VERSION.SDK_INT >= 26) {
      // DEFAULT keeps it eligible for promotion (MIN isn't); no sound, the user started it in the app.
      val channel = NotificationChannel(s.channel, spec.optString("channel", s.channelName), NotificationManager.IMPORTANCE_DEFAULT)
      channel.setSound(null, null)
      channel.enableVibration(false)
      nm.createNotificationChannel(channel)
    }
    nm.notify(s.id, build(ctx, s, spec))
    schedule(ctx, s, spec)
    return true
  }

  fun cancel(ctx: Context, slot: String? = null) {
    val s = slotOf(slot)
    schedule(ctx, s, null)
    manager(ctx).cancel(s.id)
  }

  private fun build(ctx: Context, s: Slot, spec: JSONObject): Notification {
    val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(ctx, s.channel) else @Suppress("DEPRECATION") Notification.Builder(ctx)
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
      .setContentIntent(open(ctx, spec.optString("url"), s.code))
      .setDeleteIntent(broadcast(ctx, s, ACTION_DISMISSED, s.code + 2))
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

  /** The next phase (Heimweg: leave now → departure; round: meeting time reached) is posted by an alarm at `nextAt`. */
  private fun schedule(ctx: Context, s: Slot, spec: JSONObject?) {
    val am = ctx.getSystemService(AlarmManager::class.java)
    val pending = broadcast(ctx, s, ACTION_NEXT, s.code + 1)
    am.cancel(pending)
    val prefs = ctx.getSharedPreferences(s.prefs, Context.MODE_PRIVATE)
    val next = spec?.optJSONObject("next")
    val at = spec?.optLong("nextAt", 0L) ?: 0L
    if (next == null || at <= System.currentTimeMillis()) {
      prefs.edit().remove("next").apply()
      return
    }
    // The stored phase posts into the same slot even if its own JSON lacks "slot".
    next.put("slot", s.name)
    prefs.edit().putString("next", next.toString()).apply()
    // Exact only if the user allowed exact alarms; otherwise the system may post it a few minutes late.
    if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending)
    } else {
      am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending)
    }
  }

  /** [slot]: the intent's extra; alarms set by builds before slots have none and are Heimweg's. */
  fun onAlarm(ctx: Context, action: String?, slot: String?) {
    val s = slotOf(slot)
    val prefs = ctx.getSharedPreferences(s.prefs, Context.MODE_PRIVATE)
    when (action) {
      ACTION_NEXT -> {
        val next = prefs.getString("next", null) ?: return
        prefs.edit().remove("next").apply()
        show(ctx, next, onlyIfActive = true)
      }
      ACTION_DISMISSED -> cancel(ctx, s.name)
    }
  }

  private fun manager(ctx: Context) = ctx.getSystemService(NotificationManager::class.java)

  private fun smallIcon(ctx: Context): Int {
    // The expo-notifications config plugin icon when set, else the app icon.
    val res = ctx.resources.getIdentifier("notification_icon", "drawable", ctx.packageName)
    return if (res != 0) res else ctx.applicationInfo.icon
  }

  private fun open(ctx: Context, url: String, code: Int): PendingIntent? {
    val intent = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: return null
    if (url.isNotEmpty()) {
      intent.action = Intent.ACTION_VIEW
      intent.data = Uri.parse(url)
    }
    return PendingIntent.getActivity(ctx, code, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  private fun broadcast(ctx: Context, s: Slot, action: String, code: Int): PendingIntent =
    PendingIntent.getBroadcast(
      ctx, code, Intent(ctx, HeimwegReceiver::class.java).setAction(action).putExtra(EXTRA_SLOT, s.name),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )
}

class HeimwegReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) =
    HeimwegNotifier.onAlarm(context, intent.action, intent.getStringExtra(HeimwegNotifier.EXTRA_SLOT))
}
