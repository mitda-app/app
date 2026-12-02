import ExpoModulesCore
import UIKit

public class TabBarGuideModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TabBarGuide")

    View(TabBarGuideView.self) {
      Events("onTabBar")
    }
  }
}

/// An invisible view that reports where the tab bar of its screen is drawn, in window points: `left`, `right` (the
/// distance to the window's edges), `width`, `height`. A bar pinned over the tab bar (a chat's writing bar) lines up
/// with it on every device and orientation instead of guessing its margins. Nothing is sent without a tab bar.
final class TabBarGuideView: ExpoView {
  let onTabBar = EventDispatcher()
  private var last: CGRect = .null

  override func didMoveToWindow() {
    super.didMoveToWindow()
    report()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    report()
  }

  private func report() {
    guard let window, let bar = tabBar(), !bar.isHidden else { return }
    let shape = Self.visibleShape(of: bar, in: window)
    guard shape.width > 0, shape != last else { return }
    last = shape
    onTabBar([
      "left": shape.minX,
      "right": window.bounds.width - shape.maxX,
      "width": shape.width,
      "height": shape.height,
    ])
  }

  private func tabBar() -> UITabBar? {
    var responder: UIResponder? = self
    while let next = responder {
      if let tabs = next as? UITabBarController { return tabs.tabBar }
      if let controller = next as? UIViewController, let tabs = controller.tabBarController { return tabs.tabBar }
      responder = next.next
    }
    return nil
  }

  /// The tab bar as it is seen. Before iOS 26 the bar is the full-width view itself. From iOS 26 it floats as a capsule
  /// inside a full-width `UITabBar`: the widest subview narrower than the bar (its own private views, so only their
  /// frames are read, never their types).
  private static func visibleShape(of bar: UITabBar, in window: UIWindow) -> CGRect {
    let whole = bar.convert(bar.bounds, to: window)
    if whole.minX > 0.5 || whole.maxX < window.bounds.width - 0.5 { return whole }
    // A few levels down: the capsule may sit in a full-width container. Its buttons are narrower than it, so the widest wins.
    var best: CGRect?
    func visit(_ view: UIView, depth: Int) {
      for sub in view.subviews where !sub.isHidden && sub.alpha > 0 {
        let frame = sub.convert(sub.bounds, to: window)
        if frame.width < whole.width - 1, frame.height >= whole.height / 3, frame.width > (best?.width ?? 0) { best = frame }
        if depth < 3 { visit(sub, depth: depth + 1) }
      }
    }
    visit(bar, depth: 0)
    return best ?? whole
  }
}
