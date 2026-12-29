import ActivityKit
import ExpoModulesCore
import WidgetKit

// expo-widgets runs the Live Activity itself; it only lacks these two checks: whether Live Activities are
// allowed (Settings > mitda), and whether any of our widgets is on the Home Screen.
public class HeimwegLiveModule: Module {
  public func definition() -> ModuleDefinition {
    Name("HeimwegLive")

    Function("enabled") { () -> Bool in
      ActivityAuthorizationInfo().areActivitiesEnabled
    }

    // An error counts as placed: the widgets are then kept current for nothing, never left stale.
    AsyncFunction("widgetsPlaced") { (promise: Promise) in
      WidgetCenter.shared.getCurrentConfigurations { result in
        switch result {
        case .success(let widgets): promise.resolve(!widgets.isEmpty)
        case .failure: promise.resolve(true)
        }
      }
    }
  }
}
