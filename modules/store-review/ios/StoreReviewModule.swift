import ExpoModulesCore
import StoreKit
import UIKit

/**
 Rating the app on the App Store, with the same functions as StoreReviewModule.kt. Apple decides whether its
 sheet appears (at most three times a year) and never tells the app.
 */
public class StoreReviewModule: Module {
  public func definition() -> ModuleDefinition {
    Name("StoreReview")

    AsyncFunction("requestReview") { () -> String in
      guard let scene = UIApplication.shared.connectedScenes.first(where: { $0.activationState == .foregroundActive }) as? UIWindowScene else { return "unavailable" }
      SKStoreReviewController.requestReview(in: scene)
      return "shown"
    }.runOnQueue(.main)

    Function("sharePicture") { (uri: String, text: String, _: String) -> Bool in
      guard let url = URL(string: uri), url.isFileURL, FileManager.default.fileExists(atPath: url.path) else { return false }
      DispatchQueue.main.async {
        guard let top = self.appContext?.utilities?.currentViewController() else { return }
        let sheet = UIActivityViewController(activityItems: [url, text], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = top.view
        top.present(sheet, animated: true)
      }
      return true
    }

    // The store's page is opened by its address (src/domain/store.ts).
    Function("openStorePage") { () -> Bool in false }
  }
}
