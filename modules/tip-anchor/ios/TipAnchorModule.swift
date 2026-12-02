import ExpoModulesCore
import SwiftUI
import TipKit
import UIKit

public class TipAnchorModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TipAnchor")

    // JS falls back to a plain View when false (iOS < 17 has no TipKit).
    Constant("supported") { () -> Bool in
      if #available(iOS 17.0, *) { return true }
      return false
    }

    OnCreate {
      // JS owns "shown once"; TipKit only draws. Throws if already configured (JS reload): ignore.
      if #available(iOS 17.0, *) { try? Tips.configure([.displayFrequency(.immediate)]) }
    }

    View(TipAnchorView.self) {
      Events("onDismiss")

      Prop("tip") { (view: TipAnchorView, tip: TipSpecRecord) in
        view.spec = tip
      }
      Prop("visible") { (view: TipAnchorView, visible: Bool) in
        view.visible = visible
      }
      Prop("arrowEdge") { (view: TipAnchorView, edge: String?) in
        view.arrowEdge = edge
      }
      Prop("tint") { (view: TipAnchorView, tint: UIColor?) in
        view.tint = tint
      }

      OnViewDidUpdateProps { (view: TipAnchorView) in
        view.sync()
      }
    }
  }
}

struct TipSpecRecord: Record {
  @Field var id: String = ""
  @Field var title: String = ""
  @Field var message: String = ""
  @Field var symbol: String = ""
}

@available(iOS 17.0, *)
struct AnchorTip: Tip {
  let id: String
  let title: Text
  let message: Text?
  let image: Image?
}

/// Plain container for the RN children; presents the tip popover pointing at itself.
final class TipAnchorView: ExpoView {
  let onDismiss = EventDispatcher()
  var spec = TipSpecRecord()
  var visible = false
  var arrowEdge: String?
  /// The app's action colour for the tip's symbol and close button, in place of the system blue.
  var tint: UIColor?

  private var popover: UIViewController?
  private var popoverDelegate: PopoverDelegate?
  private var statusTask: Task<Void, Never>?
  /// The user closed it while JS still says visible; don't re-present until JS toggles visible off.
  private var userDismissed = false

  override func didMoveToWindow() {
    super.didMoveToWindow()
    sync()
  }

  func sync() {
    if !visible { userDismissed = false }
    if visible && window != nil {
      // Next runloop: on mount the screen's controller may still be mid-transition.
      DispatchQueue.main.async { [weak self] in self?.present() }
    } else {
      hide()
    }
  }

  private func present() {
    guard #available(iOS 17.0, *) else { return }
    guard visible, window != nil, popover == nil, !userDismissed,
          let host = nearestViewController(), host.presentedViewController == nil else { return }

    // shortcut: a fresh TipKit id per presentation so its datastore (closed = invalidated forever) never blocks a
    // re-show JS asks for; one tiny datastore entry each time, fine while JS shows each tip once.
    let tip = AnchorTip(
      id: "\(spec.id).\(UUID().uuidString)",
      title: Text(spec.title),
      message: spec.message.isEmpty ? nil : Text(spec.message),
      image: spec.symbol.isEmpty ? nil : Image(systemName: spec.symbol)
    )
    let controller = TipUIPopoverViewController(tip, sourceItem: self)
    if let tint { controller.view.tintColor = tint }
    if let pc = controller.popoverPresentationController {
      pc.permittedArrowDirections = arrowDirections()
      pc.popoverLayoutMargins = chromeMargins(host)
      let delegate = PopoverDelegate(inner: pc.delegate) { [weak self] in self?.userDidDismiss() }
      pc.delegate = delegate
      popoverDelegate = delegate
    }
    popover = controller
    // The close button invalidates the tip; TipKit leaves dismissing the popover to us.
    statusTask = Task { @MainActor [weak self] in
      for await status in tip.statusUpdates {
        if case .invalidated = status {
          self?.userDidDismiss()
          return
        }
      }
    }
    host.present(controller, animated: true)
  }

  /// Close button, tap outside, or the system invalidated it. Fires onDismiss once per presentation.
  private func userDidDismiss() {
    guard let controller = popover else { return }
    clear()
    userDismissed = true
    if controller.presentingViewController != nil { controller.dismiss(animated: true) }
    onDismiss()
  }

  /// JS hid it, or the view left the window / unmounted: no onDismiss.
  private func hide() {
    guard let controller = popover else { return }
    clear()
    if controller.presentingViewController != nil { controller.dismiss(animated: true) }
  }

  private func clear() {
    statusTask?.cancel()
    statusTask = nil
    popover = nil
    popoverDelegate = nil
  }

  private func nearestViewController() -> UIViewController? {
    var responder: UIResponder? = self
    while let r = responder {
      if let vc = r as? UIViewController { return vc }
      responder = r.next
    }
    return nil
  }

  /// Keeps the popover off the tab bar (and the nav bar): the system only avoids the window's safe area.
  private func chromeMargins(_ host: UIViewController) -> UIEdgeInsets {
    let gap: CGFloat = 8
    var top = host.view.safeAreaInsets.top
    var bottom = host.view.safeAreaInsets.bottom
    if let window {
      top = max(top, window.safeAreaInsets.top)
      bottom = max(bottom, window.safeAreaInsets.bottom)
      // iOS 26 floats the tab bar, and a react-native-screens child may not count it in its safe area.
      if let bar = host.tabBarController?.tabBar, !bar.isHidden, bar.window != nil {
        bottom = max(bottom, window.bounds.maxY - bar.convert(bar.bounds, to: window).minY)
      }
    }
    return UIEdgeInsets(top: top + gap, left: gap, bottom: bottom + gap, right: gap)
  }

  private func arrowDirections() -> UIPopoverArrowDirection {
    let rtl = effectiveUserInterfaceLayoutDirection == .rightToLeft
    switch arrowEdge {
    case "top": return .up
    case "bottom": return .down
    case "leading": return rtl ? .right : .left
    case "trailing": return rtl ? .left : .right
    default: return .any
    }
  }
}

/// Catches tap-outside dismissal while forwarding everything else to the delegate TipKit installed (if any).
private final class PopoverDelegate: NSObject, UIPopoverPresentationControllerDelegate {
  weak var inner: UIPopoverPresentationControllerDelegate?
  let onDismiss: () -> Void

  init(inner: UIPopoverPresentationControllerDelegate?, onDismiss: @escaping () -> Void) {
    self.inner = inner
    self.onDismiss = onDismiss
  }

  // Stay a popover on iPhone instead of adapting to a sheet.
  func adaptivePresentationStyle(for controller: UIPresentationController, traitCollection: UITraitCollection) -> UIModalPresentationStyle {
    .none
  }

  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    inner?.presentationControllerDidDismiss?(presentationController)
    onDismiss()
  }

  override func responds(to aSelector: Selector!) -> Bool {
    super.responds(to: aSelector) || (inner?.responds(to: aSelector) ?? false)
  }

  override func forwardingTarget(for aSelector: Selector!) -> Any? {
    inner?.responds(to: aSelector) == true ? inner : super.forwardingTarget(for: aSelector)
  }
}
