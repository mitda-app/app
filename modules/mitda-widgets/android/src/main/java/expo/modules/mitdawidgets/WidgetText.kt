package expo.modules.mitdawidgets

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.text.TextUtils
import android.util.TypedValue
import androidx.annotation.FontRes
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.core.content.res.ResourcesCompat
import androidx.glance.ColorFilter
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.LocalContext
import androidx.glance.layout.Box
import androidx.glance.layout.size
import androidx.glance.unit.ColorProvider
import kotlin.math.ceil

/** The app's text font (assets/fonts, put here by scripts/build-fonts.py): a file per weight. */
internal enum class Weight(@FontRes val font: Int) {
  REGULAR(R.font.mitda_dmsans_400),
  STRONG(R.font.mitda_dmsans_600),
  BOLD(R.font.mitda_dmsans_700),
}

private fun paint(context: Context, sp: Int, weight: Weight) = TextPaint(TextPaint.ANTI_ALIAS_FLAG or TextPaint.SUBPIXEL_TEXT_FLAG).apply {
  typeface = ResourcesCompat.getFont(context, weight.font)
  textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, sp.toFloat(), context.resources.displayMetrics)
}

/** How wide [text] is on one line. */
internal fun textWidth(context: Context, text: String, sp: Int, weight: Weight): Dp =
  (ceil(Layout.getDesiredWidth(text, paint(context, sp, weight))) / context.resources.displayMetrics.density).dp

/**
 * Text in the app's font. The launcher draws a widget's own text and only in the system's fonts, so this one is drawn
 * here and goes as a picture, which TalkBack reads by its description. A picture does not know its room: [maxWidth] is
 * where it wraps or ends in "…". [alpha] is drawn in, not tinted: a see-through tint lets the picture's white through.
 * shortcut: a new text size or display size shows with the widget's next redraw, not at once.
 */
@Composable
internal fun WidgetText(text: String, sp: Int, weight: Weight, color: ColorProvider, maxWidth: Dp, modifier: GlanceModifier = GlanceModifier, alpha: Float = 1f, maxLines: Int = 1) {
  if (text.isEmpty()) return
  val context = LocalContext.current
  val density = context.resources.displayMetrics.density
  val paint = paint(context, sp, weight)
  paint.color = Color.WHITE
  paint.alpha = (alpha * 255).toInt()
  val room = (maxWidth.value * density).toInt().coerceAtLeast(1)
  val width = ceil(Layout.getDesiredWidth(text, paint)).toInt().coerceIn(1, room)
  val layout = StaticLayout.Builder.obtain(text, 0, text.length, paint, width)
    .setMaxLines(maxLines)
    .setEllipsize(TextUtils.TruncateAt.END)
    .setIncludePad(false)
    .build()
  val bitmap = Bitmap.createBitmap(width, layout.height.coerceAtLeast(1), Bitmap.Config.ARGB_8888)
  layout.draw(Canvas(bitmap))
  Box(modifier = modifier) {
    Image(
      ImageProvider(bitmap),
      contentDescription = text,
      modifier = GlanceModifier.size((bitmap.width / density).dp, (bitmap.height / density).dp),
      colorFilter = ColorFilter.tint(color),
    )
  }
}
