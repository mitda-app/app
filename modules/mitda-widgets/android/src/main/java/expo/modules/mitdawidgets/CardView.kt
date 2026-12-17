package expo.modules.mitdawidgets

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.ColorFilter
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.action.clickable
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.appWidgetBackground
import androidx.glance.appwidget.cornerRadius
import androidx.glance.background
import androidx.glance.color.ColorProvider as dayNight
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.ContentScale
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxHeight
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.layout.width
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider

// `widgetPaint` in src/constants/theme.ts (src/widgets/android.test.ts keeps these equal): a widget is content, so it
// wears the poster pair, flamingo and ink, swapped in dark, and not the wallpaper's colours.
private val Flamingo = Color(0xFFFAC7E1)
private val Ink = Color(0xFF2A0A1E)
private val White = Color(0xFFFFFFFF)
// Behind a person's picture: translucent white on flamingo and on brand art, the dark `accentContainer` on ink.
private val Bubble = Color(0x8CFFFFFF)
private val BubbleDark = Color(0xFF3A1430)
private val Credit = Color(0x8C000000)
private const val QUIET = 0.8f

// A photo's longest side, and a person's picture's (a 44 dp bubble at the densest screens).
private const val PHOTO_PX = 600
private const val FACE_PX = 160
// `avatar` in the theme: the bubbles of `AvatarStack`, each covering this share of its neighbour, a ring between them.
private const val OVERLAP = 0.28f
private const val RING = 2
// 4×2: the lead's pane beside the programme, and the photo tile beside the text.
private val PANE = 150.dp
private val TILE = 132.dp

/** What the text stands on: its colour, the same set quieter, and the bubble and ring of a picture on it. */
private class Tone(val fg: ColorProvider, val quiet: ColorProvider, val bubble: ColorProvider, val ring: ColorProvider)

private fun hex(value: String, fallback: Color): Color = try { Color(android.graphics.Color.parseColor(value)) } catch (e: IllegalArgumentException) { fallback }

/**
 * The layout of all three widgets, at 2×2 and ([wide]) 4×2, in the app's own parts (`Card` in src/widgets/core.ts says
 * what each is; card.ios.tsx is the same layout on iOS).
 * Ground: a photo full-bleed under the ink scrim; without one the entry's brand art (the category's colour, circle
 * and mark) or the poster pair. Parts, top to bottom: people's pictures or the card's mark, the small label, the big
 * figure (under a label, else above the last line), the title, time and place as on a card, one line with its icon,
 * and the deal's hem at the foot.
 * 4×2: Heute Abend puts the lead in a pane beside the next two; a `tile` card shows its photo beside the text with who
 * is coming on it; Crew lists a row per person.
 * System type in sp, so it follows the text size setting. The whole widget is one tap target.
 */
@Composable
fun CardView(context: Context, card: Card, wide: Boolean) {
  val poster = Tone(dayNight(Ink, Flamingo), dayNight(Ink.copy(alpha = QUIET), Flamingo.copy(alpha = QUIET)), dayNight(Bubble, BubbleDark), dayNight(Flamingo, Ink))
  // The system rounds a widget from Android 12 on; before that the poster is a drawable that has the corners itself.
  val ground = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
    GlanceModifier.cornerRadius(R.dimen.mitda_widget_radius).background(dayNight(Flamingo, Ink))
  } else {
    GlanceModifier.background(ImageProvider(R.drawable.mitda_widget_poster))
  }
  Box(modifier = ground.fillMaxSize().appWidgetBackground().clickable(actionStartActivity(open(context, card.url)))) {
    val tile = if (wide && card.tile) card.image?.let { Photos.load(it, PHOTO_PX) } else null
    when {
      wide && card.people.isNotEmpty() -> People(context, card, poster)
      wide && card.rows.isNotEmpty() -> Row(modifier = GlanceModifier.fillMaxSize()) {
        Box(modifier = GlanceModifier.width(PANE).fillMaxHeight()) { Lead(context, card, poster) }
        Programme(card, poster)
      }
      wide && card.tile && (tile != null || card.faces.isNotEmpty()) -> Row(modifier = GlanceModifier.fillMaxSize()) {
        Box(modifier = GlanceModifier.defaultWeight().fillMaxHeight()) { Words(context, card, poster, null, false) }
        if (tile != null) {
          Box(modifier = GlanceModifier.width(TILE).fillMaxHeight().padding(top = 10.dp, bottom = 10.dp, end = 10.dp)) {
            Box(modifier = GlanceModifier.fillMaxSize().cornerRadius(16.dp), contentAlignment = Alignment.BottomStart) {
              Image(ImageProvider(tile), contentDescription = null, modifier = GlanceModifier.fillMaxSize(), contentScale = ContentScale.Crop)
              // On a photo: the bubbles are the poster's ground, ringed in white.
              Box(modifier = GlanceModifier.padding(8.dp)) { Faces(card.faces, card.facesMore, 30, Tone(poster.fg, poster.quiet, poster.ring, ColorProvider(White))) }
            }
          }
        } else {
          Box(modifier = GlanceModifier.fillMaxHeight().padding(14.dp), contentAlignment = Alignment.BottomEnd) { Faces(card.faces, card.facesMore, 32, poster) }
        }
      }
      else -> Lead(context, card, poster)
    }
  }
}

/** A card on its own ground, with the deal's hem: a whole 2×2, and the left pane of Heute Abend's 4×2. */
@Composable
private fun Lead(context: Context, card: Card, poster: Tone) {
  val photo = if (card.tile) null else card.image?.let { Photos.load(it, PHOTO_PX) }
  val art = if (photo == null) card.art else null
  val tone = when {
    photo != null -> Tone(ColorProvider(White), ColorProvider(White.copy(alpha = 0.86f)), ColorProvider(Bubble), ColorProvider(White))
    art != null -> hex(art.on, Ink).let { on -> Tone(ColorProvider(on), ColorProvider(on.copy(alpha = QUIET)), ColorProvider(Bubble), ColorProvider(hex(art.bg, Flamingo))) }
    else -> poster
  }
  Box(modifier = GlanceModifier.fillMaxSize()) {
    if (photo != null) {
      Image(ImageProvider(photo), contentDescription = null, modifier = GlanceModifier.fillMaxSize(), contentScale = ContentScale.Crop)
      Image(ImageProvider(R.drawable.mitda_widget_scrim), contentDescription = null, modifier = GlanceModifier.fillMaxSize(), contentScale = ContentScale.FillBounds)
    } else if (art != null) {
      Box(modifier = GlanceModifier.fillMaxSize().background(ColorProvider(hex(art.bg, Flamingo)))) {}
      Image(ImageProvider(R.drawable.mitda_widget_art_circle), contentDescription = null, modifier = GlanceModifier.fillMaxSize(), contentScale = ContentScale.Crop, colorFilter = ColorFilter.tint(ColorProvider(hex(art.shape, Ink))))
      Image(ImageProvider(R.drawable.mitda_widget_art_dot), contentDescription = null, modifier = GlanceModifier.fillMaxSize(), contentScale = ContentScale.Crop, colorFilter = ColorFilter.tint(tone.fg))
    }
    Column(modifier = GlanceModifier.fillMaxSize()) {
      Box(modifier = GlanceModifier.defaultWeight().fillMaxWidth()) { Words(context, card, tone, if (photo != null) card.credit else null, !card.tile) }
      // The hem of the app's cards: the deal's sign and words, the group size at the end. Plum in light and dark.
      if (card.dealLabel != null) {
        Row(modifier = GlanceModifier.fillMaxWidth().background(R.color.mitda_widget_deal).padding(horizontal = 14.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
          Icon(context, "sell", 13, ColorProvider(White))
          Text(card.dealLabel, modifier = GlanceModifier.defaultWeight().padding(start = 5.dp), style = TextStyle(color = ColorProvider(White), fontSize = 12.sp, fontWeight = FontWeight.Medium), maxLines = 1)
          if (card.dealSize != null) Text(card.dealSize, style = TextStyle(color = ColorProvider(White), fontSize = 12.sp, fontWeight = FontWeight.Bold), maxLines = 1)
        }
      }
    }
  }
}

/** The words of a card, top to bottom. [credit]: the photo's, as the chip of the app's pictures. [faces]: with the people's pictures on top. */
@Composable
private fun Words(context: Context, card: Card, tone: Tone, credit: String?, faces: Boolean) {
  val small = TextStyle(color = tone.fg, fontSize = 13.sp, fontWeight = FontWeight.Medium)
  Column(modifier = GlanceModifier.fillMaxSize().padding(horizontal = 14.dp, vertical = 13.dp)) {
    Row(modifier = GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.Top) {
      if (faces && (card.faces.isNotEmpty() || card.facesMore > 0)) {
        Faces(card.faces, card.facesMore, if (card.faces.size == 1 && card.facesMore == 0) 44 else 32, tone)
      } else if (card.label == null && card.mark != null) {
        Icon(context, card.mark, 28, if (card.quiet) tone.quiet else tone.fg)
      }
      Spacer(modifier = GlanceModifier.defaultWeight())
      if (credit != null) {
        Box(modifier = GlanceModifier.cornerRadius(99.dp).background(ColorProvider(Credit)).padding(horizontal = 6.dp, vertical = 1.dp)) {
          Text(credit, style = TextStyle(color = ColorProvider(White), fontSize = 11.sp), maxLines = 1)
        }
      }
    }
    if (card.label != null) {
      Row(verticalAlignment = Alignment.CenterVertically) {
        if (card.labelIcon != null) {
          Icon(context, card.labelIcon, 14, tone.quiet)
          Spacer(modifier = GlanceModifier.width(4.dp))
        }
        Text(card.label, style = small.copy(color = tone.quiet), maxLines = 1)
      }
      Figure(card, tone)
    }
    Spacer(modifier = GlanceModifier.defaultWeight())
    if (card.label == null) Figure(card, tone)
    if (card.title.isNotEmpty()) Text(card.title, style = TextStyle(color = if (card.quiet) tone.quiet else tone.fg, fontSize = 17.sp, fontWeight = FontWeight.Bold), maxLines = 2)
    Meta(card.time, card.where, tone.fg, tone.fg)
    if (card.line != null) {
      Row(verticalAlignment = Alignment.CenterVertically) {
        if (card.lineIcon != null) {
          Icon(context, card.lineIcon, 14, tone.quiet)
          Spacer(modifier = GlanceModifier.width(4.dp))
        }
        Text(card.line, style = small.copy(color = tone.quiet), maxLines = 1)
      }
    }
    for (line in card.more) Text(line, style = small, maxLines = 1)
  }
}

/** The big figure: a time, or a count with its word beside it. */
@Composable
private fun Figure(card: Card, tone: Tone) {
  if (card.big == null) return
  Row(verticalAlignment = Alignment.Bottom) {
    Text(card.big, style = TextStyle(color = tone.fg, fontSize = 30.sp, fontWeight = FontWeight.Bold), maxLines = 1)
    if (card.bigNote != null) Text(card.bigNote, modifier = GlanceModifier.padding(start = 6.dp, bottom = 5.dp), style = TextStyle(color = tone.fg, fontSize = 14.sp, fontWeight = FontWeight.Bold), maxLines = 1)
  }
}

/** As `EventMeta` on the app's cards: the time strong, then where. */
@Composable
private fun Meta(time: String?, where: String?, strong: ColorProvider, soft: ColorProvider) {
  if (time == null && where == null) return
  Row(modifier = GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
    if (time != null) Text(time, modifier = GlanceModifier.padding(end = 6.dp), style = TextStyle(color = strong, fontSize = 13.sp, fontWeight = FontWeight.Bold), maxLines = 1)
    if (where != null) Text(where, modifier = GlanceModifier.defaultWeight(), style = TextStyle(color = soft, fontSize = 13.sp, fontWeight = FontWeight.Medium), maxLines = 1)
  }
}

/** Heute Abend in 4×2, beside the lead: what else is on, a deal as the plum group-size mark of the app's rows. */
@Composable
private fun Programme(card: Card, tone: Tone) {
  Column(modifier = GlanceModifier.fillMaxSize().padding(horizontal = 14.dp, vertical = 12.dp)) {
    if (card.rowsLabel != null) Text(card.rowsLabel, modifier = GlanceModifier.padding(bottom = 6.dp), style = TextStyle(color = tone.quiet, fontSize = 12.sp, fontWeight = FontWeight.Medium), maxLines = 1)
    for (row in card.rows) {
      Row(modifier = GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text(row.title, modifier = GlanceModifier.defaultWeight(), style = TextStyle(color = tone.fg, fontSize = 14.sp, fontWeight = FontWeight.Bold), maxLines = 1)
        if (row.deal != null) {
          Box(modifier = GlanceModifier.padding(start = 6.dp)) {
            Box(modifier = GlanceModifier.background(ImageProvider(R.drawable.mitda_widget_badge)).padding(horizontal = 6.dp, vertical = 1.dp)) {
              Text(row.deal, style = TextStyle(color = ColorProvider(White), fontSize = 11.sp, fontWeight = FontWeight.Bold), maxLines = 1)
            }
          }
        }
      }
      Meta(row.time.ifEmpty { null }, row.where.ifEmpty { null }, tone.fg, tone.quiet)
      Spacer(modifier = GlanceModifier.height(7.dp))
    }
  }
}

/** Crew in 4×2: the count, then a row per person with what they said. */
@Composable
private fun People(context: Context, card: Card, tone: Tone) {
  Column(modifier = GlanceModifier.fillMaxSize().padding(horizontal = 14.dp, vertical = 11.dp)) {
    Row(modifier = GlanceModifier.padding(bottom = 3.dp), verticalAlignment = Alignment.CenterVertically) {
      if (card.labelIcon != null) {
        Icon(context, card.labelIcon, 14, tone.quiet)
        Spacer(modifier = GlanceModifier.width(5.dp))
      }
      Text(listOfNotNull(card.big, card.bigNote).joinToString(" "), style = TextStyle(color = tone.quiet, fontSize = 12.sp, fontWeight = FontWeight.Medium), maxLines = 1)
    }
    for (person in card.people) {
      Row(modifier = GlanceModifier.fillMaxWidth().height(33.dp), verticalAlignment = Alignment.CenterVertically) {
        Faces(person.faces, 0, 26, tone)
        Text(person.name, modifier = GlanceModifier.defaultWeight().padding(start = 9.dp), style = TextStyle(color = tone.fg, fontSize = 14.sp, fontWeight = FontWeight.Bold), maxLines = 1)
        Text(person.line, modifier = GlanceModifier.padding(start = 8.dp), style = TextStyle(color = tone.quiet, fontSize = 13.sp), maxLines = 1)
      }
    }
  }
}

/** One of the app's icons by its Material Symbol name (scripts/widget-icons.py draws them); nothing for a name there is no drawable for. */
@Composable
private fun Icon(context: Context, name: String, dp: Int, tint: ColorProvider) {
  val id = context.resources.getIdentifier("mitda_ic_$name", "drawable", context.packageName)
  if (id != 0) Image(ImageProvider(id), contentDescription = null, modifier = GlanceModifier.size(dp.dp), colorFilter = ColorFilter.tint(tint))
}

/**
 * People as `AvatarStack` draws them: the app's pictures in overlapping bubbles with a ring between neighbours, then
 * "+n". Glance has no negative spacing, so each is pushed in from the start of one box.
 */
@Composable
private fun Faces(uris: List<String>, more: Int, dp: Int, tone: Tone) {
  val count = uris.size + if (more > 0) 1 else 0
  val step = dp * (1 - OVERLAP)
  Box {
    for (i in 0 until count) {
      Box(modifier = GlanceModifier.padding(start = (step * i).dp)) {
        Box(modifier = GlanceModifier.size((dp + 2 * RING).dp), contentAlignment = Alignment.Center) {
          Image(ImageProvider(R.drawable.mitda_widget_face), contentDescription = null, modifier = GlanceModifier.fillMaxSize(), colorFilter = ColorFilter.tint(tone.ring))
          Image(ImageProvider(R.drawable.mitda_widget_face), contentDescription = null, modifier = GlanceModifier.size(dp.dp), colorFilter = ColorFilter.tint(tone.bubble))
          val picture = uris.getOrNull(i)?.let { Photos.load(it, FACE_PX) }
          if (picture != null) {
            Image(ImageProvider(picture), contentDescription = null, modifier = GlanceModifier.size((dp * 0.8f).dp))
          } else if (i >= uris.size) {
            Text("+$more", style = TextStyle(color = tone.fg, fontSize = 12.sp, fontWeight = FontWeight.Medium), maxLines = 1)
          }
        }
      }
    }
  }
}

/** The app at the card's deep link, as the Heimweg notification opens it (modules/heimweg-live). */
private fun open(context: Context, url: String): Intent {
  val intent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent().setPackage(context.packageName)
  intent.action = Intent.ACTION_VIEW
  intent.data = Uri.parse(url)
  return intent
}

/** A card's pictures, decoded small and once: Glance composes each size on its own, and a widget's bitmaps have a memory limit. */
object Photos {
  // The three widgets' photos and the six pictures there are for people.
  private const val KEPT = 9
  private val cache = HashMap<String, Bitmap>()

  // shortcut: a photo's EXIF rotation is ignored (the app's pictures come upright from the server); read it with ExifInterface if one shows sideways.
  @Synchronized
  fun load(uri: String, maxPx: Int): Bitmap? {
    cache[uri]?.let { return it }
    val path = Uri.parse(uri).path ?: return null
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(path, bounds)
    // Halved until the longer side is at most maxPx.
    var sample = 1
    while (maxOf(bounds.outWidth, bounds.outHeight) / sample > maxPx) sample *= 2
    val options = BitmapFactory.Options().apply {
      inSampleSize = sample
      // A person's picture is cut out; a photo needs no alpha and half the memory.
      inPreferredConfig = if (maxPx <= FACE_PX) Bitmap.Config.ARGB_8888 else Bitmap.Config.RGB_565
    }
    val bitmap = BitmapFactory.decodeFile(path, options) ?: return null
    if (cache.size >= KEPT) cache.clear()
    cache[uri] = bitmap
    return bitmap
  }
}
