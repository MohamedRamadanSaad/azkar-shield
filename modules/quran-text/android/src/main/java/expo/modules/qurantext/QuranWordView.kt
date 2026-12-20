package expo.modules.qurantext

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.text.Layout
import android.text.SpannableString
import android.text.Spanned
import android.text.StaticLayout
import android.text.TextDirectionHeuristics
import android.text.TextPaint
import android.text.style.ForegroundColorSpan
import android.text.style.MetricAffectingSpan
import com.facebook.react.views.text.ReactTypefaceUtils
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.ceil

/**
 * One word of the mushaf, drawn over React Native's own (transparent) Text of the same word.
 *
 * Why: a nested RN Text gives every coloured piece its own size and font span, and Android shapes
 * each such span alone, so a coloured piece lost its joins and ligatures (لا, the lam-alef of «إِلَّآ»,
 * «ٱللَّهُ»). Here the whole word is one run: one paint, one size, one typeface, and the tajweed runs
 * are [ForegroundColorSpan]s only. A colour span does not affect metrics, so Android shapes the word
 * once and draws each colour segment of that same shaping: the glyphs are exactly those of the plain
 * word, as in the printed mushaf. A glyph that holds two letters of different rules (a ligature cut by
 * a run) takes the colour of the letter it starts at, and is never split or re-shaped. No joiner
 * (U+200D) is added.
 *
 * The only other span is the ayah number of a bold word: the circle stays in the font's regular weight
 * (as the RN Text draws it); it follows a no-break space, which joins nothing.
 *
 * The view draws nothing else: the RN Text under it keeps the layout, the taps and what TalkBack reads.
 * Its size is that Text's size, and the word is drawn as RN draws it there: first line at the top
 * (includeFontPadding false), the run right-aligned (right to left).
 */
class QuranWordView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  var text = ""
  var family = ""
  var sizeDp = 16f
  var bold = false
  var regularFrom = -1
  var ink = Color.BLACK
  var runs: List<Int> = emptyList()
  var runColors: List<Int> = emptyList()

  private var layout: StaticLayout? = null
  private var dirty = true

  init {
    setWillNotDraw(false)
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
  }

  fun rebuild() {
    dirty = true
    invalidate()
  }

  /** The family at a weight, the way React Native's Text picks it (and Android's «bold text» setting). */
  private fun face(weight: Int): Typeface {
    val tf = ReactTypefaceUtils.applyStyles(null, Typeface.NORMAL, weight, family.ifEmpty { null }, context.assets)
    return ReactTypefaceUtils.applyFontWeightAdjustment(tf, ReactTypefaceUtils.getFontWeightAdjustment(context)) ?: tf
  }

  private fun build(): StaticLayout? {
    if (text.isEmpty()) return null
    val paint = TextPaint(Paint.ANTI_ALIAS_FLAG)
    paint.textSize = sizeDp * resources.displayMetrics.density
    paint.color = ink
    paint.typeface = face(if (bold) 700 else 400)
    val s = SpannableString(text)
    if (bold && regularFrom in 0 until text.length) {
      s.setSpan(FaceSpan(face(400)), regularFrom, text.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    }
    var i = 0
    while (i + 1 < runs.size) {
      val from = runs[i].coerceIn(0, text.length)
      val to = runs[i + 1].coerceIn(0, text.length)
      val colour = runColors.getOrNull(i / 2)
      if (to > from && colour != null) s.setSpan(ForegroundColorSpan(colour), from, to, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
      i += 2
    }
    // As wide as the word: one line, never broken.
    val w = ceil(Layout.getDesiredWidth(s, paint)).toInt().coerceAtLeast(1)
    return StaticLayout.Builder.obtain(s, 0, s.length, paint, w)
      .setTextDirection(TextDirectionHeuristics.RTL)
      .setAlignment(Layout.Alignment.ALIGN_NORMAL)
      .setIncludePad(false)
      .setLineSpacing(0f, 1f)
      .setMaxLines(1)
      .setBreakStrategy(Layout.BREAK_STRATEGY_SIMPLE)
      .setHyphenationFrequency(Layout.HYPHENATION_FREQUENCY_NONE)
      .build()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    if (dirty) {
      layout = build()
      dirty = false
    }
    val l = layout ?: return
    canvas.save()
    canvas.translate((width - l.width).toFloat(), 0f)
    l.draw(canvas)
    canvas.restore()
  }

  private class FaceSpan(private val tf: Typeface) : MetricAffectingSpan() {
    override fun updateDrawState(p: TextPaint) {
      p.typeface = tf
    }

    override fun updateMeasureState(p: TextPaint) {
      p.typeface = tf
    }
  }
}
