import ExpoModulesCore
import UIKit

public class ScrollEdgeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ScrollEdge")

    // JS falls back to a plain View when false (the interaction is iOS 26+).
    Constant("supported") { () -> Bool in
      #if compiler(>=6.2)
      if #available(iOS 26.0, *) { return true }
      #endif
      return false
    }

    View(ScrollEdgeView.self) {}
  }
}

/// A container that floats over the top of a scroll view (a status bar strip, a pinned row of controls): UIKit draws
/// the system's scroll edge effect under it, as it does under a navigation bar. The scroll view is the nearest one
/// beside this view in the tree, never one inside it (a row of days scrolls too).
final class ScrollEdgeView: ExpoView {
  private var interaction: UIInteraction?
  private weak var boundTo: UIScrollView?

  override func didMoveToWindow() {
    super.didMoveToWindow()
    // Bound again on every return (a pop puts the tab root back): the page in front owns the tab's scroll view.
    if window == nil { boundTo = nil }
    attach()
    bindToTab()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    attach()
    bindToTab()
  }

  private func attach() {
    #if compiler(>=6.2)
    guard #available(iOS 26.0, *), window != nil else { return }
    let current = interaction as? UIScrollEdgeElementContainerInteraction
    if current?.scrollView != nil { return }
    guard let scrollView = findScrollView() else { return }
    let edge = current ?? UIScrollEdgeElementContainerInteraction()
    edge.edge = .top
    edge.scrollView = scrollView
    if current == nil {
      addInteraction(edge)
      interaction = edge
    }
    #endif
  }

  /// The tab bar minimizes on the content scroll view of the selected tab's controller. Ours holds the tab's stack as a
  /// child controller, which UIKit's heuristic does not find (the bar stayed full size): hand it over.
  private func bindToTab() {
    guard window != nil, boundTo == nil, let scrollView = findScrollView() else { return }
    var responder: UIResponder? = self
    while let next = responder, !(next is UIViewController) { responder = next.next }
    var controller = responder as? UIViewController
    while let current = controller, !(current.parent is UITabBarController) { controller = current.parent }
    controller?.setContentScrollView(scrollView, for: .bottom)
    boundTo = scrollView
  }

  /// Up a few levels only: higher up are other screens and their lists.
  private func findScrollView() -> UIScrollView? {
    var child: UIView = self
    var levels = 0
    while let parent = child.superview, levels < 6 {
      for sibling in parent.subviews where sibling !== child {
        if let found = Self.firstScrollView(in: sibling) { return found }
      }
      child = parent
      levels += 1
    }
    return nil
  }

  /// Outermost first: the list itself, not a rail inside it.
  private static func firstScrollView(in view: UIView) -> UIScrollView? {
    if let scroll = view as? UIScrollView { return scroll }
    for sub in view.subviews {
      if let found = firstScrollView(in: sub) { return found }
    }
    return nil
  }
}
