package expo.modules.mitdawidgets

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.glance.GlanceId
import androidx.glance.LocalSize
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.provideContent
import androidx.glance.appwidget.state.updateAppWidgetState
import androidx.glance.currentState
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

// The three home-screen widgets (docs/design/SYSTEM_INTEGRATION.md "Home-screen widgets"). One layout serves all
// (CardView.kt); what a card says and when is decided in the app (src/widgets/core.ts) and kept in WidgetStore.

private val TICK = longPreferencesKey("tick")
private val SMALL = DpSize(110.dp, 110.dp)
// The least a four-cell widget is wide.
private val WIDE = DpSize(250.dp, 110.dp)

open class CardWidget(private val kind: String) : GlanceAppWidget() {
  override val sizeMode: SizeMode = SizeMode.Responsive(setOf(SMALL, WIDE))

  override suspend fun provideGlance(context: Context, id: GlanceId) {
    // Also after a restart or an app update, when the alarm is gone and the system asks for a redraw.
    Widgets.schedule(context)
    provideContent {
      // Read so that a tick (Widgets.refresh) composes again: the card is picked by the clock at each composition.
      currentState(TICK)
      CardView(context, WidgetStore.current(context, kind, System.currentTimeMillis()), LocalSize.current.width >= WIDE.width)
    }
  }
}

class HeuteAbendWidget : CardWidget("HeuteAbend")

class AlsNaechstesWidget : CardWidget("AlsNaechstes")

class CrewWidget : CardWidget("Crew")

abstract class CardReceiver : GlanceAppWidgetReceiver() {
  /** The first of this widget is on the home screen: the app, if alive, fetches its cards now. */
  override fun onEnabled(context: Context) {
    super.onEnabled(context)
    MitdaWidgetsModule.placed()
  }

  /** The last of this widget is gone: without any widget the alarm is cancelled. */
  override fun onDisabled(context: Context) {
    super.onDisabled(context)
    Widgets.schedule(context)
  }
}

class HeuteAbendReceiver : CardReceiver() {
  override val glanceAppWidget: GlanceAppWidget = HeuteAbendWidget()
}

class AlsNaechstesReceiver : CardReceiver() {
  override val glanceAppWidget: GlanceAppWidget = AlsNaechstesWidget()
}

class CrewReceiver : CardReceiver() {
  override val glanceAppWidget: GlanceAppWidget = CrewWidget()
}

object Widgets {
  private val scope = CoroutineScope(Dispatchers.Default + SupervisorJob())
  private val all: List<Pair<CardWidget, Class<out GlanceAppWidgetReceiver>>> = listOf(
    HeuteAbendWidget() to HeuteAbendReceiver::class.java,
    AlsNaechstesWidget() to AlsNaechstesReceiver::class.java,
    CrewWidget() to CrewReceiver::class.java,
  )

  /** Redraws every placed widget for the current time, then sets the alarm for the next card. */
  fun refresh(context: Context, done: () -> Unit = {}) {
    val ctx = context.applicationContext
    scope.launch {
      try {
        val now = System.currentTimeMillis()
        WidgetStore.prune(ctx, now)
        val manager = GlanceAppWidgetManager(ctx)
        for ((widget, _) in all) {
          for (id in manager.getGlanceIds(widget.javaClass)) {
            updateAppWidgetState(ctx, id) { it[TICK] = now }
            widget.update(ctx, id)
          }
        }
        schedule(ctx)
      } catch (e: Exception) {
        Log.w("MitdaWidgets", "refresh failed", e)
      } finally {
        done()
      }
    }
  }

  /** Whether any of the three is on the home screen. */
  fun placed(context: Context): Boolean {
    val manager = AppWidgetManager.getInstance(context)
    return all.any { (_, receiver) -> manager.getAppWidgetIds(ComponentName(context, receiver)).isNotEmpty() }
  }

  /** The widgets' own redraw: an alarm for the moment the next card is due. None while no widget is placed. */
  fun schedule(context: Context) {
    val ctx = context.applicationContext
    val alarms = ctx.getSystemService(AlarmManager::class.java) ?: return
    val tick = PendingIntent.getBroadcast(
      ctx, 0, Intent(ctx, WidgetTickReceiver::class.java),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )
    val next = if (placed(ctx)) WidgetStore.nextChange(ctx, System.currentTimeMillis()) else null
    // RTC, not a wake-up: a widget only has to be right when someone looks, and the alarm comes as the phone wakes.
    if (next == null) alarms.cancel(tick) else alarms.setWindow(AlarmManager.RTC, next - WidgetStore.SLACK_MS, WidgetStore.SLACK_MS, tick)
  }
}

class WidgetTickReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val pending = goAsync()
    Widgets.refresh(context) { pending.finish() }
  }
}
