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
  }
}
