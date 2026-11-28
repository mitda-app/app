package expo.modules.heimweglive

import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class HeimwegLiveModule : Module() {
  private val ctx get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("HeimwegLive")

    Function("enabled") { HeimwegNotifier.enabled(ctx) }
    Function("promoted") { HeimwegNotifier.promoted(ctx) }
    Function("isActive") { HeimwegNotifier.isActive(ctx) }
    Function("show") { json: String, onlyIfActive: Boolean -> HeimwegNotifier.show(ctx, json, onlyIfActive) }
    Function("cancel") { HeimwegNotifier.cancel(ctx) }
  }
}
