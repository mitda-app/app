package expo.modules.mitdawidgets

import android.content.Context
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/** A row of Heute Abend's programme in 4×2. */
class Listed(val title: String, val time: String, val where: String, val deal: String?)

/** A row of Crew in 4×2: one person, or those who did not say where. */
class Person(val faces: List<String>, val name: String, val line: String)

/** Brand art, when there is no photo: the category's ground and circle, and the text colour on it. */
class Art(val bg: String, val shape: String, val on: String)

/**
 * One face of a widget, worded by the app (`Card` in src/widgets/core.ts, which says what each part is). An icon is a
 * Material Symbol's name (drawable `mitda_ic_<name>`), a face a picture file.
 */
class Card(
  val label: String? = null,
  val labelIcon: String? = null,
  val big: String? = null,
  val bigNote: String? = null,
  val title: String,
  val quiet: Boolean = false,
  val time: String? = null,
  val where: String? = null,
  val line: String? = null,
  val lineIcon: String? = null,
  val more: List<String> = emptyList(),
  val dealSize: String? = null,
  val dealLabel: String? = null,
  val image: String? = null,
  val tile: Boolean = false,
  val credit: String? = null,
  val art: Art? = null,
  val mark: String? = null,
  val faces: List<String> = emptyList(),
  val facesMore: Int = 0,
  val rows: List<Listed> = emptyList(),
  val rowsLabel: String? = null,
  val people: List<Person> = emptyList(),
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
      "AlsNaechstes" -> Card(mark = "waving_hand", title = ctx.getString(R.string.mitda_widget_plans_title), line = ctx.getString(R.string.mitda_widget_sign_in_line), url = "mitda://account")
      "Crew" -> Card(mark = "group", title = ctx.getString(R.string.mitda_widget_no_crew_title), line = ctx.getString(R.string.mitda_widget_sign_in_line), url = "mitda://account")
      else -> Card(mark = "event", title = ctx.getString(R.string.mitda_widget_empty_title), quiet = true, url = "mitda://")
    }

  private fun JSONObject.text(key: String): String? = if (isNull(key)) null else optString(key).ifEmpty { null }

  private fun JSONArray?.texts(): List<String> = if (this == null) emptyList() else (0 until length()).map { optString(it) }

  private fun <T : Any> JSONArray?.items(make: (JSONObject) -> T): List<T> = if (this == null) emptyList() else (0 until length()).mapNotNull { i -> optJSONObject(i)?.let(make) }

  private fun parse(card: JSONObject): Card {
    val deal = card.optJSONObject("deal")
    val art = card.optJSONObject("art")
    return Card(
      label = card.text("label"),
      labelIcon = card.text("labelIcon"),
      big = card.text("big"),
      bigNote = card.text("bigNote"),
      title = card.optString("title"),
      quiet = card.optBoolean("quiet"),
      time = card.text("time"),
      where = card.text("where"),
      line = card.text("line"),
      lineIcon = card.text("lineIcon"),
      more = card.optJSONArray("more").texts(),
      dealSize = deal?.text("size"),
      dealLabel = deal?.text("label"),
      image = card.text("image"),
      tile = card.optBoolean("tile"),
      credit = card.text("credit"),
      art = art?.let { Art(it.optString("bg"), it.optString("shape"), it.optString("on")) },
      mark = card.text("mark"),
      faces = card.optJSONArray("faces").texts(),
      facesMore = card.optInt("facesMore"),
      rows = card.optJSONArray("rows").items { Listed(it.optString("title"), it.optString("time"), it.optString("where"), it.text("deal")) },
      rowsLabel = card.text("rowsLabel"),
      people = card.optJSONArray("people").items { Person(it.optJSONArray("faces").texts(), it.optString("name"), it.optString("line")) },
      url = card.text("url") ?: "mitda://",
    )
  }
}
