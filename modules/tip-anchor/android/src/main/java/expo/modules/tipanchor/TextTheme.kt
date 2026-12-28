package expo.modules.tipanchor

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Typeface
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import com.facebook.react.common.assets.ReactFontManager
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ComposableScope
import expo.modules.kotlin.views.ComposeProps
import expo.modules.kotlin.views.ExpoComposeView

class TextThemeProps : ComposeProps

/** Material's own text (dialogs, the snackbar), which takes no font as a prop, in the app's font. Goes right inside a `Host`. */
@SuppressLint("ViewConstructor")
class TextThemeView(context: Context, appContext: AppContext) : ExpoComposeView<TextThemeProps>(context, appContext) {
  override val props = TextThemeProps()

  @Composable
  override fun ComposableScope.Content() {
    TextTheme { Children(this@Content) }
  }
}

/** The families the app has loaded (`textFont` in src/constants/theme.ts). A file per weight: Material's Medium is our SemiBold. */
@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
internal fun TextTheme(content: @Composable () -> Unit) {
  val context = LocalContext.current
  val base = MaterialTheme.typography
  val ours = remember(base) {
    fun family(name: String) = FontFamily(ReactFontManager.getInstance().getTypeface(name, Typeface.NORMAL, context.assets))
    val regular = family("DMSans_400Regular")
    val strong = family("DMSans_600SemiBold")
    fun TextStyle.ours() = copy(fontFamily = if ((fontWeight ?: FontWeight.Normal) >= FontWeight.Medium) strong else regular)
    Typography(
      displayLarge = base.displayLarge.ours(),
      displayMedium = base.displayMedium.ours(),
      displaySmall = base.displaySmall.ours(),
      headlineLarge = base.headlineLarge.ours(),
      headlineMedium = base.headlineMedium.ours(),
      headlineSmall = base.headlineSmall.ours(),
      titleLarge = base.titleLarge.ours(),
      titleMedium = base.titleMedium.ours(),
      titleSmall = base.titleSmall.ours(),
      bodyLarge = base.bodyLarge.ours(),
      bodyMedium = base.bodyMedium.ours(),
      bodySmall = base.bodySmall.ours(),
      labelLarge = base.labelLarge.ours(),
      labelMedium = base.labelMedium.ours(),
      labelSmall = base.labelSmall.ours(),
      displayLargeEmphasized = base.displayLargeEmphasized.ours(),
      displayMediumEmphasized = base.displayMediumEmphasized.ours(),
      displaySmallEmphasized = base.displaySmallEmphasized.ours(),
      headlineLargeEmphasized = base.headlineLargeEmphasized.ours(),
      headlineMediumEmphasized = base.headlineMediumEmphasized.ours(),
      headlineSmallEmphasized = base.headlineSmallEmphasized.ours(),
      titleLargeEmphasized = base.titleLargeEmphasized.ours(),
      titleMediumEmphasized = base.titleMediumEmphasized.ours(),
      titleSmallEmphasized = base.titleSmallEmphasized.ours(),
      bodyLargeEmphasized = base.bodyLargeEmphasized.ours(),
      bodyMediumEmphasized = base.bodyMediumEmphasized.ours(),
      bodySmallEmphasized = base.bodySmallEmphasized.ours(),
      labelLargeEmphasized = base.labelLargeEmphasized.ours(),
      labelMediumEmphasized = base.labelMediumEmphasized.ours(),
      labelSmallEmphasized = base.labelSmallEmphasized.ours(),
    )
  }
  MaterialTheme(typography = ours, content = content)
}
