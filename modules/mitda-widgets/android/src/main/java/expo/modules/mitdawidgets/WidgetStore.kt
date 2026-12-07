package expo.modules.mitdawidgets

import android.content.Context
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/** One face of a widget, worded by the app (`Card` in src/widgets/core.ts). */
class Card(
  val kicker: String,
  val title: String,
  val line: String?,
  val badge: String?,
  val image: String?,
  val credit: String?,
  val rows: List<Pair<String, String>>,
  val faces: List<String>,
  val sideFaces: List<String>,
  val sideLine: String?,
  val url: String,
)

/**
 * The cards each widget holds on the phone: per widget a list of `{ from, card }` in order, as the app wrote it.
 * Android has no timeline, so the widget picks the card for the clock itself, and a card's end is the next one's `from`.
 */
object WidgetStore {
  val KINDS = listOf("HeuteAbend", "AlsNaechstes", "Crew")

  /**
   * An alarm without the exact-alarm permission comes within a window of at least 10 minutes. The window ends at the
   * moment a card is due and the card is taken that much early, so nothing is shown past its end.
   */
  const val SLACK_MS = 10 * 60_000L

  private fun prefs(ctx: Context) = ctx.getSharedPreferences("mitda_widgets", Context.MODE_PRIVATE)

  @Synchronized
  fun save(ctx: Context, kind: String, json: String) {
    if (kind in KINDS) prefs(ctx).edit().putString(kind, json).apply()
  }

  /** Like [save], while [kind] has no cards yet. True when it wrote. */
  @Synchronized
  fun start(ctx: Context, kind: String, json: String): Boolean {
    if (kind !in KINDS || prefs(ctx).contains(kind)) return false
    prefs(ctx).edit().putString(kind, json).apply()
    return true
  }

  private fun slots(ctx: Context, kind: String): JSONArray =
    try {
      JSONArray(prefs(ctx).getString(kind, null) ?: "[]")
    } catch (e: JSONException) {
      JSONArray()
    }

  private fun from(slots: JSONArray, i: Int): Double = slots.optJSONObject(i)?.optDouble("from", Double.MAX_VALUE) ?: Double.MAX_VALUE

  /** The slot that applies at [now], -1 before the first. */
  private fun index(slots: JSONArray, now: Long): Int {
    var found = -1
    for (i in 0 until slots.length()) if (from(slots, i) <= now + SLACK_MS) found = i
    return found
  }

  /** The card for [now]; the starting card before the app has handed any over. */
  fun current(ctx: Context, kind: String, now: Long): Card {
    val slots = slots(ctx, kind)
    val card = slots.optJSONObject(index(slots, now))?.optJSONObject("card")
    return if (card == null) starter(ctx, kind) else parse(card)
  }

  /** When the next card of any widget is due, or null when none is. */
  fun nextChange(ctx: Context, now: Long): Long? =
    KINDS.mapNotNull { kind ->
      val slots = slots(ctx, kind)
      (0 until slots.length()).map { from(slots, it) }.firstOrNull { it > now + SLACK_MS && it < Double.MAX_VALUE }?.toLong()
    }.minOrNull()

  /** Drops the cards that are over: a name that is no longer true is not kept either. */
  @Synchronized
  fun prune(ctx: Context, now: Long) {
    for (kind in KINDS) {
      val slots = slots(ctx, kind)
      val over = index(slots, now)
      if (over <= 0) continue
      repeat(over) { slots.remove(0) }
      prefs(ctx).edit().putString(kind, slots.toString()).apply()
    }
  }

  /**
   * Before the app has run (and so before anyone is signed in on this phone): what is on tonight is one tap away, and
   * the two widgets that need an account say so. In the phone's language, from the resources.
   */
  private fun starter(ctx: Context, kind: String): Card =
    when (kind) {
      "AlsNaechstes" -> plain(ctx, R.string.mitda_widget_next, R.string.mitda_widget_plans_title, R.string.mitda_widget_sign_in_line, "mitda://account")
      "Crew" -> plain(ctx, R.string.mitda_widget_crew, R.string.mitda_widget_no_crew_title, R.string.mitda_widget_sign_in_line, "mitda://account")
      else -> plain(ctx, R.string.mitda_widget_tonight, R.string.mitda_widget_empty_title, R.string.mitda_widget_empty_line, "mitda://")
    }

  private fun plain(ctx: Context, kicker: Int, title: Int, line: Int, url: String) =
    Card(ctx.getString(kicker), ctx.getString(title), ctx.getString(line), null, null, null, emptyList(), emptyList(), emptyList(), null, url)

  private fun JSONObject.text(key: String): String? = if (isNull(key)) null else optString(key).ifEmpty { null }

  private fun JSONArray?.texts(): List<String> = if (this == null) emptyList() else (0 until length()).map { optString(it) }

  private fun parse(card: JSONObject): Card {
    val rows = card.optJSONArray("rows")
    val side = card.optJSONObject("side")
    return Card(
      kicker = card.optString("kicker"),
      title = card.optString("title"),
      line = card.text("line"),
      badge = card.text("badge"),
      image = card.text("image"),
      credit = card.text("credit"),
      rows = if (rows == null) emptyList() else (0 until rows.length()).mapNotNull { i -> rows.optJSONObject(i)?.let { it.optString("title") to it.optString("line") } },
      faces = card.optJSONArray("faces").texts(),
      sideFaces = side?.optJSONArray("faces").texts(),
      sideLine = side?.text("line"),
      url = card.text("url") ?: "mitda://",
    )
  }
}
