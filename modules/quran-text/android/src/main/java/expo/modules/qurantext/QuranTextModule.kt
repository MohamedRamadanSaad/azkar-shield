package expo.modules.qurantext

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * «رسم أصلي مطابق للمصحف»: a word of the Quran drawn the way Android draws a whole word, with its
 * tajweed colours as colour only. See [QuranWordView].
 */
class QuranTextModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("QuranText")

    View(QuranWordView::class) {
      Prop("text") { view: QuranWordView, v: String -> view.text = v }
      Prop("fontFamily") { view: QuranWordView, v: String -> view.family = v }
      Prop("fontSize") { view: QuranWordView, v: Double -> view.sizeDp = v.toFloat() }
      Prop("bold") { view: QuranWordView, v: Boolean -> view.bold = v }
      Prop("regularFrom") { view: QuranWordView, v: Int -> view.regularFrom = v }
      Prop("color") { view: QuranWordView, v: Double -> view.ink = v.toLong().toInt() }
      Prop("runs") { view: QuranWordView, v: List<Int> -> view.runs = v }
      Prop("runColors") { view: QuranWordView, v: List<Double> -> view.runColors = v.map { it.toLong().toInt() } }
      OnViewDidUpdateProps { view: QuranWordView -> view.rebuild() }
    }
  }
}
