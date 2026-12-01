package expo.modules.storyshare

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

private const val INSTAGRAM = "com.instagram.android"
private const val ADD_TO_STORY = "com.instagram.share.ADD_TO_STORY"

// Its own class, so the manifest entry can't clash with another library's androidx FileProvider.
class StoryFileProvider : FileProvider()

// Instagram's "Sharing to Stories" for Android: the background as the intent's data, the sticker as
// `interactive_asset_uri`, both through our FileProvider with a read grant for Instagram. The link goes to the clipboard
// for the link sticker.
class StoryShareModule : Module() {
  private val ctx get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("StoryShare")

    // Needs the <queries> entry in this module's manifest to see Instagram on Android 11+.
    AsyncFunction("available") { storyIntent().setType("image/png").resolveActivity(ctx.packageManager) != null }

    AsyncFunction("share") { appId: String, background: String, sticker: String, link: String ->
      val activity = appContext.currentActivity ?: return@AsyncFunction false
      val bg = uriOf(background)
      val st = uriOf(sticker)
      val intent = storyIntent().apply {
        setDataAndType(bg, "image/png")
        putExtra("interactive_asset_uri", st)
        putExtra("source_application", appId)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      if (intent.resolveActivity(activity.packageManager) == null) return@AsyncFunction false
      activity.grantUriPermission(INSTAGRAM, st, Intent.FLAG_GRANT_READ_URI_PERMISSION)
      (ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("mitda", link))
      activity.startActivity(intent)
      true
    }
  }

  private fun storyIntent() = Intent(ADD_TO_STORY).setPackage(INSTAGRAM)

  private fun uriOf(path: String): Uri {
    val file = File(Uri.parse(path).path ?: path)
    return FileProvider.getUriForFile(ctx, "${ctx.packageName}.storyshare", file)
  }
}
