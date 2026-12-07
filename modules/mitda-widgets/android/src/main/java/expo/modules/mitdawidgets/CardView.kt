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
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider

// `widgetPaint` in src/constants/theme.ts (src/widgets/android.test.ts keeps these equal): a widget is content, so it
// wears the poster pair, flamingo and ink, swapped in dark, and not the wallpaper's colours.
private val Flamingo = Color(0xFFFAC7E1)
private val Ink = Color(0xFF2A0A1E)
private val White = Color(0xFFFFFFFF)

/**
 * The one layout of all three widgets, at 2×2 and ([wide]) 4×2. With a photo: the photo full-bleed under the ink
 * scrim, the kicker on top and the rest at the bottom. Without one: type on the poster pair as one centred block.
 * System type in sp, so it follows the text size setting. The whole widget is one tap target.
 */
@Composable
fun CardView(context: Context, card: Card, wide: Boolean) {
  val photo = card.image?.let { Photos.load(it) }
  val fg = if (photo != null) ColorProvider(White) else dayNight(Ink, Flamingo)
  val quiet = if (photo != null) ColorProvider(White.copy(alpha = 0.86f)) else dayNight(Ink.copy(alpha = 0.8f), Flamingo.copy(alpha = 0.8f))
  // A face is a circle in the text colour with the letter in the ground's (ink on a photo).
  val onFace = if (photo != null) ColorProvider(Ink) else dayNight(Flamingo, Ink)
  val small = TextStyle(color = fg, fontSize = 13.sp, fontWeight = FontWeight.Medium)

  // The system rounds a widget from Android 12 on; before that the poster is a drawable that has the corners itself.
  val ground = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
    GlanceModifier.cornerRadius(R.dimen.mitda_widget_radius).background(dayNight(Flamingo, Ink))
  } else {
    GlanceModifier.background(ImageProvider(R.drawable.mitda_widget_poster))
  }
  Box(modifier = ground.fillMaxSize().appWidgetBackground().clickable(actionStartActivity(open(context, card.url)))) {
    if (photo != null) {
      Image(ImageProvider(photo), contentDescription = null, modifier = GlanceModifier.fillMaxSize(), contentScale = ContentScale.Crop)
      Image(ImageProvider(R.drawable.mitda_widget_scrim), contentDescription = null, modifier = GlanceModifier.fillMaxSize(), contentScale = ContentScale.FillBounds)
    }
    Column(
      modifier = GlanceModifier.fillMaxSize().padding(horizontal = 14.dp, vertical = 13.dp),
      verticalAlignment = if (photo != null) Alignment.Top else Alignment.CenterVertically
    ) {
      Row(modifier = GlanceModifier.fillMaxWidth().padding(bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(card.kicker, modifier = GlanceModifier.defaultWeight(), style = small.copy(color = quiet), maxLines = 1)
        if (wide && card.badge != null) Badge(card.badge)
      }
      if (photo != null) Spacer(modifier = GlanceModifier.defaultWeight())
      Row(modifier = GlanceModifier.fillMaxWidth(), verticalAlignment = if (photo != null) Alignment.Bottom else Alignment.CenterVertically) {
        Column(modifier = GlanceModifier.defaultWeight()) {
          // 2×2: the deal mark on its own line, the kicker and the mark do not fit side by side.
          if (!wide && card.badge != null) {
            Badge(card.badge)
            Spacer(modifier = GlanceModifier.height(5.dp))
          }
          if (card.faces.isNotEmpty()) {
            Faces(card.faces, fg, onFace)
            Spacer(modifier = GlanceModifier.height(4.dp))
          }
          Text(
            card.title,
            style = TextStyle(color = fg, fontSize = if (wide) 19.sp else 17.sp, fontWeight = FontWeight.Bold),
            maxLines = if (wide && card.rows.isNotEmpty()) 1 else if (!wide && card.badge != null) 2 else 3
          )
          // 2×2: a line that does not fit wraps; with faces above the title there is no room for it.
          if (card.line != null && (wide || card.faces.isEmpty())) Text(card.line, style = small, maxLines = if (wide) 1 else 2)
        }
        if (wide && (card.sideFaces.isNotEmpty() || card.sideLine != null)) {
          Column(modifier = GlanceModifier.padding(start = 12.dp), horizontalAlignment = Alignment.End) {
            if (card.sideFaces.isNotEmpty()) Faces(card.sideFaces, fg, onFace)
            if (card.sideLine != null) Text(card.sideLine, style = small, maxLines = 1)
          }
        }
      }
      if (wide) {
        for (row in card.rows) {
          Row(modifier = GlanceModifier.fillMaxWidth()) {
            Text(row.first, modifier = GlanceModifier.defaultWeight(), style = small, maxLines = 1)
            Text(row.second, modifier = GlanceModifier.padding(start = 8.dp), style = small.copy(color = quiet, fontWeight = FontWeight.Normal), maxLines = 1)
          }
        }
      }
      // "Foto: Name": a free stock photo's credit goes wherever the photo goes (CC BY).
      if (photo != null && card.credit != null) Text(card.credit, style = TextStyle(color = quiet, fontSize = 11.sp), maxLines = 1)
    }
  }
}

/** The deal mark: plum in light and dark. */
@Composable
private fun Badge(text: String) {
  Box(modifier = GlanceModifier.background(ImageProvider(R.drawable.mitda_widget_badge)).padding(horizontal = 8.dp, vertical = 3.dp)) {
    Text(text, style = TextStyle(color = ColorProvider(White), fontSize = 11.sp, fontWeight = FontWeight.Bold), maxLines = 1)
  }
}

/** First letters in overlapping circles. Glance has no negative spacing, so each is pushed in from the start of one box. */
@Composable
private fun Faces(letters: List<String>, fill: ColorProvider, on: ColorProvider) {
  Box {
    letters.forEachIndexed { i, letter ->
      Box(modifier = GlanceModifier.padding(start = (16 * i).dp)) {
        Box(modifier = GlanceModifier.size(24.dp), contentAlignment = Alignment.Center) {
          Image(ImageProvider(R.drawable.mitda_widget_face), contentDescription = null, modifier = GlanceModifier.fillMaxSize(), colorFilter = ColorFilter.tint(fill))
          Text(letter, style = TextStyle(color = on, fontSize = 12.sp, fontWeight = FontWeight.Bold), maxLines = 1)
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

/** A card's picture, decoded small and once: Glance composes each size on its own, and a widget's bitmaps have a memory limit. */
object Photos {
  private const val MAX_PX = 600
  private val cache = HashMap<String, Bitmap>()

  // shortcut: a photo's EXIF rotation is ignored (the app's pictures come upright from the server); read it with ExifInterface if one shows sideways.
  @Synchronized
  fun load(uri: String): Bitmap? {
    cache[uri]?.let { return it }
    val path = Uri.parse(uri).path ?: return null
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(path, bounds)
    // Halved until the longer side is at most MAX_PX.
    var sample = 1
    while (maxOf(bounds.outWidth, bounds.outHeight) / sample > MAX_PX) sample *= 2
    val options = BitmapFactory.Options().apply {
      inSampleSize = sample
      inPreferredConfig = Bitmap.Config.RGB_565
    }
    val bitmap = BitmapFactory.decodeFile(path, options) ?: return null
    // One picture per widget at most.
    if (cache.size >= WidgetStore.KINDS.size) cache.clear()
    cache[uri] = bitmap
    return bitmap
  }
}
