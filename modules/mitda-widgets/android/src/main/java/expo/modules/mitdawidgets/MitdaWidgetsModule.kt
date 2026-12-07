package expo.modules.mitdawidgets

import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MitdaWidgetsModule : Module() {
  private val ctx get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("MitdaWidgets")

    // `json`: the widget's cards in order (`Slot[]` of src/widgets/core.ts), each from the moment it applies.
    Function("set") { kind: String, json: String ->
      WidgetStore.save(ctx, kind, json)
      Widgets.refresh(ctx)
    }
    // The same, but only while the widget has no cards yet.
    Function("start") { kind: String, json: String ->
      if (WidgetStore.start(ctx, kind, json)) Widgets.refresh(ctx)
    }
    Function("placed") { Widgets.placed(ctx) }

    // A widget was added while the app is alive: it syncs at once instead of at its next opening.
    Events("onPlaced")
    OnCreate { live = this@MitdaWidgetsModule }
    OnDestroy { live = null }
  }

  companion object {
    private var live: MitdaWidgetsModule? = null

    fun placed() {
      live?.sendEvent("onPlaced")
    }
  }
}
