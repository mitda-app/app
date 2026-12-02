import ExpoModulesCore
import UIKit

// Instagram's "Sharing to Stories" for iOS: the pictures go through the pasteboard, then its URL scheme opens the
// composer. The link rides in the same pasteboard item as plain text, so pasting it into the link sticker still works
// after Instagram has read the pictures (a separate copy would be overwritten by this one).
public class StoryShareModule: Module {
  public func definition() -> ModuleDefinition {
    Name("StoryShare")

    // Needs `instagram-stories` in LSApplicationQueriesSchemes (app.json).
    AsyncFunction("available") { () -> Bool in
      guard let url = URL(string: "instagram-stories://share") else { return false }
      return UIApplication.shared.canOpenURL(url)
    }.runOnQueue(.main)

    AsyncFunction("share") { (appId: String, background: String, sticker: String, link: String, promise: Promise) in
      guard
        let bg = try? Data(contentsOf: Self.fileURL(background)),
        let st = try? Data(contentsOf: Self.fileURL(sticker)),
        let open = URL(string: "instagram-stories://share?source_application=\(appId)")
      else { return promise.resolve(false) }
      let item: [String: Any] = [
        "com.instagram.sharedSticker.backgroundImage": bg,
        "com.instagram.sharedSticker.stickerImage": st,
        "public.utf8-plain-text": link,
      ]
      // Long enough to add the link sticker; then the pictures don't linger on the pasteboard.
      UIPasteboard.general.setItems([item], options: [.expirationDate: Date().addingTimeInterval(10 * 60)])
      UIApplication.shared.open(open, options: [:]) { opened in promise.resolve(opened) }
    }.runOnQueue(.main)
  }

  private static func fileURL(_ path: String) -> URL {
    path.hasPrefix("file://") ? (URL(string: path) ?? URL(fileURLWithPath: path)) : URL(fileURLWithPath: path)
  }
}
