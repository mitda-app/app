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
    // `slot` is optional (nullable): older JS calls these without it and means Heimweg.
    Function("isActive") { slot: String? -> HeimwegNotifier.isActive(ctx, slot) }
    Function("show") { json: String, onlyIfActive: Boolean -> HeimwegNotifier.show(ctx, json, onlyIfActive) }
    Function("cancel") { slot: String? -> HeimwegNotifier.cancel(ctx, slot) }
    // Feature flag for JS: missing in builds before slots, so the round surface stays off there.
    Function("slots") { HeimwegNotifier.SLOTS }
  }
}
