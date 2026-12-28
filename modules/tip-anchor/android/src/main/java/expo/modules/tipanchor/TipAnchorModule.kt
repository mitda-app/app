package expo.modules.tipanchor

import android.content.Context
import android.graphics.Color
import android.graphics.Rect
import android.graphics.drawable.ColorDrawable
import android.os.Build
import android.view.View
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.PopupWindow
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.setViewTreeLifecycleOwner
import androidx.savedstate.SavedStateRegistryOwner
import androidx.savedstate.setViewTreeSavedStateRegistryOwner
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

class TipAnchorModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TipAnchor")

    // iOS reports false below 17; Android always draws its own tooltip.
    Constant("supported") { true }
    Constant("textTheme") { true }

    View(TipAnchorView::class) {
      Events("onDismiss")

      Prop("tip") { view: TipAnchorView, tip: TipSpecRecord -> view.spec = tip }
      Prop("visible") { view: TipAnchorView, visible: Boolean -> view.visible = visible }
      Prop("arrowEdge") { view: TipAnchorView, edge: String? -> view.arrowEdge = edge }

      OnViewDidUpdateProps { view: TipAnchorView -> view.sync() }
      OnViewDestroys { view: TipAnchorView -> view.hide() }
    }

    View(TextThemeView::class) {}
  }
}

class TipSpecRecord : Record {
  @Field val id: String = ""
  @Field val title: String = ""
  @Field val message: String = ""
  @Field val symbol: String = ""
}

/** Plain container for the RN children; shows an M3 rich tooltip in a PopupWindow anchored to itself. */
class TipAnchorView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val onDismiss by EventDispatcher()
  var spec = TipSpecRecord()
  var visible = false
  var arrowEdge: String? = null

  private var popup: PopupWindow? = null
  /** The user closed it while JS still says visible; don't re-show until JS toggles visible off. */
  private var userDismissed = false

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    sync()
  }

  override fun onDetachedFromWindow() {
    hide()
    super.onDetachedFromWindow()
  }

  fun sync() {
    if (!visible) userDismissed = false
    // post: wait for this view's first layout so the anchor has a size.
    if (visible && isAttachedToWindow) post { show() } else hide()
  }

  /** JS hid it, or the view detached / was destroyed: no onDismiss. */
  fun hide() {
    val window = popup ?: return
    popup = null
    window.dismiss()
  }

  private fun show() {
    if (!visible || !isAttachedToWindow || popup != null || userDismissed) return
    val activity = appContext.currentActivity ?: return
    val title = spec.title
    val message = spec.message

    val content = ComposeView(context).apply {
      alpha = 0f // hidden until placed above/below, avoids a one-frame jump
      setContent { RichTooltip(title, message) { popup?.dismiss() } }
    }
    val window = PopupWindow(content, WRAP_CONTENT, WRAP_CONTENT, true).apply {
      isOutsideTouchable = true
      setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
    }
    // OK button, tap outside, back: all land here. hide() clears `popup` first, so it fires nothing.
    window.setOnDismissListener {
      if (popup === window) {
        popup = null
        userDismissed = true
        onDismiss(mapOf())
      }
    }
    content.addOnLayoutChangeListener(object : View.OnLayoutChangeListener {
      override fun onLayoutChange(v: View, l: Int, t: Int, r: Int, b: Int, oldL: Int, oldT: Int, oldR: Int, oldB: Int) {
        if (v.height == 0) return
        v.removeOnLayoutChangeListener(this)
        if (popup === window) place(window, v)
      }
    })
    popup = window
    window.showAsDropDown(this)
    // A PopupWindow is its own window: Compose looks the owners up from its root (PopupDecorView), not
    // from the ComposeView. The root exists once shown; composition starts later, on attach.
    content.rootView.apply {
      (activity as? LifecycleOwner)?.let { setViewTreeLifecycleOwner(it) }
      (activity as? SavedStateRegistryOwner)?.let { setViewTreeSavedStateRegistryOwner(it) }
    }
  }

  /** Above the anchor (M3 default), below when there's no room or arrowEdge = "top"; centered horizontally. */
  private fun place(window: PopupWindow, content: View) {
    val loc = IntArray(2).also { getLocationOnScreen(it) }
    val frame = Rect().also { getWindowVisibleDisplayFrame(it) }
    val h = content.height
    val roomAbove = loc[1] - frame.top >= h
    val roomBelow = frame.bottom - (loc[1] + height) >= h
    val above = if (arrowEdge == "top") roomAbove && !roomBelow else roomAbove
    window.update(this, (width - content.width) / 2, if (above) -(height + h) else 0, -1, -1)
    content.alpha = 1f
  }
}

@Composable
private fun RichTooltip(title: String, message: String, onClose: () -> Unit) {
  val dark = isSystemInDarkTheme()
  val ctx = LocalContext.current
  val scheme = when {
    Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> if (dark) dynamicDarkColorScheme(ctx) else dynamicLightColorScheme(ctx)
    dark -> darkColorScheme()
    else -> lightColorScheme()
  }
  MaterialTheme(colorScheme = scheme) {
    TextTheme {
      Surface(
        // Outer 4dp: room for the shadow inside the popup window, and the M3 gap to the anchor.
        modifier = Modifier.padding(4.dp).widthIn(max = 320.dp),
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surfaceContainer,
        shadowElevation = 3.dp, // M3 elevation level 2
      ) {
        // M3 rich tooltip: 12 top, 16 sides, 8 bottom (the text button brings its own padding).
        Column(Modifier.padding(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 8.dp)) {
          if (title.isNotEmpty()) {
            Text(title, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
          }
          Text(
            message,
            modifier = Modifier.padding(top = 4.dp),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
          // Offset by the button's own 12dp inset so its label lines up with the text.
          TextButton(onClick = onClose, modifier = Modifier.padding(top = 4.dp).offset(x = (-12).dp)) {
            Text(stringResource(android.R.string.ok))
          }
        }
      }
    }
  }
}
