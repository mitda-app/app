import ActivityKit
import ExpoModulesCore

// expo-widgets runs the Live Activity itself; it only lacks this check (Settings > mitda > Live Activities).
public class HeimwegLiveModule: Module {
  public func definition() -> ModuleDefinition {
    Name("HeimwegLive")

    Function("enabled") { () -> Bool in
      ActivityAuthorizationInfo().areActivitiesEnabled
    }
  }
}
