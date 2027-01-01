package expo.modules.storereview

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Intent
import android.net.Uri
import com.google.android.play.core.review.ReviewManagerFactory
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Rating the app on Google Play (Mohamed, 21 Dec).
 *
 * - requestReview: Play's in-app review sheet over the app. Play decides whether it shows (a quota, and
 *   only for installs from Play); the app is never told whether the user rated, or even whether the sheet
 *   appeared. Resolves "shown" when the flow ran, "unavailable" when Play gave no sheet (the caller then
 *   may open the store page).
 * - sharePicture: a picture with words under it, which the phone's own sharing takes and expo-sharing does not (Mohamed,
 *   1 Jan: the article's beginning and the store's address go with its picture). `uri` is a content address.
 * - openStorePage: the app's page in the Play Store app, or on the web when the store app is missing.
 */
class StoreReviewModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("StoreReview")

    AsyncFunction("requestReview") { promise: Promise ->
      val activity = appContext.currentActivity ?: run { promise.resolve("unavailable"); return@AsyncFunction }
      val manager = runCatching { ReviewManagerFactory.create(activity) }.getOrNull()
        ?: run { promise.resolve("unavailable"); return@AsyncFunction }
      manager.requestReviewFlow()
        .addOnSuccessListener { info ->
          runCatching {
            manager.launchReviewFlow(activity, info)
              .addOnCompleteListener { promise.resolve("shown") }
          }.onFailure { promise.resolve("unavailable") }
        }
        .addOnFailureListener { promise.resolve("unavailable") }
    }

    Function("sharePicture") { uri: String, text: String, title: String ->
      val activity = appContext.currentActivity ?: return@Function false
      val picture = Uri.parse(uri)
      val send = Intent(Intent.ACTION_SEND)
        .setType("image/png")
        .putExtra(Intent.EXTRA_STREAM, picture)
        .putExtra(Intent.EXTRA_TEXT, text)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      send.clipData = ClipData.newRawUri(title, picture)
      runCatching { activity.startActivity(Intent.createChooser(send, title).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)) }.isSuccess
    }

    Function("openStorePage") {
      val context = appContext.reactContext ?: return@Function false
      val pkg = context.packageName
      val flags = Intent.FLAG_ACTIVITY_NEW_TASK
      try {
        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$pkg")).setPackage("com.android.vending").addFlags(flags))
        true
      } catch (e: ActivityNotFoundException) {
        runCatching {
          context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=$pkg")).addFlags(flags))
        }.isSuccess
      }
    }
  }
}
