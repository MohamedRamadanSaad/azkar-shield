package expo.modules.qurantext

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * «رسم أصلي مطابق للمصحف»: a word of the Quran drawn as Android shapes the whole word, each glyph in
 * the tajweed colour of the letter it draws. See [QuranWordView].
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
      Prop("numberFrom") { view: QuranWordView, v: Int -> view.numberFrom = v }
      Prop("numberTo") { view: QuranWordView, v: Int -> view.numberTo = v }
      Prop("color") { view: QuranWordView, v: Double -> view.ink = v.toLong().toInt() }
      Prop("numberColors") { view: QuranWordView, v: List<Double>? -> view.numberColors = v?.map { it.toLong().toInt() } ?: emptyList() }
      Prop("runs") { view: QuranWordView, v: List<Int> -> view.runs = v }
      Prop("runColors") { view: QuranWordView, v: List<Double> -> view.runColors = v.map { it.toLong().toInt() } }
      Prop("marks") { view: QuranWordView, v: List<Int> -> view.marks = v }
      Prop("markColors") { view: QuranWordView, v: List<Double> -> view.markColors = v.map { it.toLong().toInt() } }
      Prop("markStyles") { view: QuranWordView, v: List<Int> -> view.markStyles = v }
      OnViewDidUpdateProps { view: QuranWordView -> view.rebuild() }
    }
  }
}
