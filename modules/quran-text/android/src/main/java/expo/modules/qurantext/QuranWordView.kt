package expo.modules.qurantext

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.fonts.Font
import android.graphics.text.TextRunShaper
import android.os.Build
import android.text.Layout
import android.text.SpannableString
import android.text.Spanned
import android.text.StaticLayout
import android.text.TextDirectionHeuristics
import android.text.TextPaint
import android.text.style.MetricAffectingSpan
import android.annotation.TargetApi
import com.facebook.react.views.text.ReactTypefaceUtils
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.ceil

/**
 * One word of the mushaf, drawn over React Native's own (transparent) Text of the same word.
 *
 * Why: a nested RN Text gives every coloured piece its own font span, and Android shapes each such
 * span alone, so a coloured piece lost its joins and its contextual forms (لا, «ٱللَّهُ»). A
 * ForegroundColorSpan is not enough either: Android draws each colour segment as a shaping of its own
 * (Minikin shapes the segment with the rest of the word only as joining context), so the lam of «لا»
 * coloured apart from its alef is still drawn as a lone lam (scripts/quran/native-proof.py).
 *
 * So the word is shaped as ONE run, with one paint, size and typeface: its glyphs are exactly the
 * plain word's. A word without colours is drawn as that run (a StaticLayout). A coloured word is drawn
 * glyph by glyph from the same shaping (Android 12 and later: TextRunShaper, Canvas.drawGlyphs), each
 * glyph in the colour of the letter it draws. Android does not say which letter a glyph comes from,
 * so the glyphs are matched back to the word's letters with [HafsGlyphs] (the letters each glyph of the
 * Complex's font may draw): in reading order, each glyph takes the first free letter it may draw,
 * from the last letter matched on. A glyph that draws several letters of different colours (the
 * ligature of لله in «ٱللَّهِ», of مِن) is drawn once per letter, each in a share of its width, the
 * first letter at the right. The runs are the data's, unchanged; no joiner (U+200D) is added.
 *
 * If the glyphs cannot be matched (another font), or before Android 12, the word is drawn in plain ink:
 * never a wrong shape, never a colour on the wrong letter.
 *
 * The only span is the ayah number of a bold word: the circle stays in the font's regular weight (as
 * the RN Text draws it); it follows a no-break space, which joins nothing.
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
  /** A coloured word's glyphs, in groups of one font, colour and clip; null to draw the layout. */
  private var pieces: List<Piece>? = null
  private var dirty = true

  private class Piece(val ids: IntArray, val positions: FloatArray, val font: Font, val paint: Paint, val clip: RectF?)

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

  private fun paintOf(typeface: Typeface): TextPaint {
    val p = TextPaint(Paint.ANTI_ALIAS_FLAG)
    p.textSize = sizeDp * resources.displayMetrics.density
    p.color = ink
    p.typeface = typeface
    return p
  }

  private fun build(): StaticLayout? {
    if (text.isEmpty()) return null
    val paint = paintOf(face(if (bold) 700 else 400))
    val s = SpannableString(text)
    if (bold && regularFrom in 0 until text.length) {
      s.setSpan(FaceSpan(face(400)), regularFrom, text.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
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

  /** The colour of the letter at [i]: its run's, or the ink. */
  private fun colourAt(i: Int): Int {
    var k = 0
    while (k + 1 < runs.size) {
      if (i >= runs[k] && i < runs[k + 1]) return runColors.getOrNull(k / 2) ?: ink
      k += 2
    }
    return ink
  }

  private fun isMark(c: Char) = Character.getType(c) == Character.NON_SPACING_MARK.toInt()

  /**
   * The letter each glyph draws (an index into [chars]), the glyphs given in reading order; null when a
   * glyph is unknown or finds no letter.
   */
  private fun owners(ids: IntArray, chars: CharArray, from: Int, to: Int): IntArray? {
    val table = HafsGlyphs.letters
    val used = BooleanArray(to - from)
    val out = IntArray(ids.size)
    var lo = from
    for ((k, id) in ids.withIndex()) {
      val may = table[id] ?: return null
      var at = -1
      for (pass in 0..1) {
        var i = if (pass == 0) lo else from
        while (i < to) {
          if (!used[i - from] && may.indexOf(chars[i]) >= 0) {
            at = i
            break
          }
          i++
        }
        if (at >= 0) break
      }
      if (at < 0) return null
      used[at - from] = true
      out[k] = at
      if (!isMark(chars[at])) lo = if (chars[at] == '\u0640') at + 1 else at
    }
    return out
  }

  /** The colours of the letters a glyph draws: from its own letter to the next glyph's, by grapheme. */
  private fun coloursOf(letter: Int, next: Int, chars: CharArray): List<Int> =
    (letter until next).filter { it == letter || !isMark(chars[it]) }.map { colourAt(it) }

  @TargetApi(Build.VERSION_CODES.S)
  private fun colouredPieces(l: StaticLayout): List<Piece>? {
    val chars = text.toCharArray()
    val n = chars.size
    val wordEnd = if (bold && regularFrom in 0 until n) regularFrom else n
    val baseline = l.getLineBaseline(0).toFloat()
    val out = ArrayList<Piece>()
    val ranges = listOf(Triple(0, wordEnd, face(if (bold) 700 else 400)), Triple(wordEnd, n, face(400)))
    for ((from, to, typeface) in ranges) {
      if (to <= from) continue
      val base = paintOf(typeface)
      // The range's left edge in the layout (right to left: where its last letter ends).
      val x = if (to == n) l.getLineLeft(0) else minOf(l.getPrimaryHorizontal(from), l.getPrimaryHorizontal(to))
      val glyphs = TextRunShaper.shapeTextRun(chars, from, to - from, 0, n, x, baseline, true, base)
      val count = glyphs.glyphCount()
      if (count == 0) continue
      val ids = IntArray(count) { glyphs.getGlyphId(it) }
      // The glyphs come left to right; the letters are matched in reading order (right to left).
      val reading = owners(IntArray(count) { ids[count - 1 - it] }, chars, from, to) ?: return null
      val owner = IntArray(count) { reading[count - 1 - it] }
      val starts = owner.toSortedSet()
      val nextOf = { letter: Int -> starts.tailSet(letter + 1).firstOrNull() ?: to }
      val fakeBold = typeface.weight >= 600
      val paintFor = { c: Int, font: Font ->
        Paint(base).also {
          it.color = c
          it.isFakeBoldText = fakeBold && font.style.weight < 600
        }
      }
      var k = 0
      while (k < count) {
        val font = glyphs.getFont(k)
        val colours = coloursOf(owner[k], nextOf(owner[k]), chars)
        if (colours.distinct().size > 1) {
          // A ligature of letters in different colours: each letter in its share of the glyph, the first at the right.
          val bounds = RectF()
          font.getGlyphBounds(ids[k], base, bounds)
          val gx = glyphs.getGlyphX(k)
          val right = gx + bounds.right
          val share = bounds.width() / colours.size
          val far = 1e6f
          for ((j, c) in colours.withIndex()) {
            val r = if (j == 0) far else right - j * share
            val lft = if (j == colours.size - 1) -far else right - (j + 1) * share
            out.add(Piece(intArrayOf(ids[k]), floatArrayOf(gx, glyphs.getGlyphY(k)), font, paintFor(c, font), RectF(lft, -far, r, far)))
          }
          k++
          continue
        }
        // A group of glyphs in one font and one colour, none of them shared.
        val colour = colours[0]
        var end = k + 1
        while (end < count && glyphs.getFont(end) == font) {
          val cs = coloursOf(owner[end], nextOf(owner[end]), chars).distinct()
          if (cs.size != 1 || cs[0] != colour) break
          end++
        }
        val positions = FloatArray((end - k) * 2)
        for (g in k until end) {
          positions[(g - k) * 2] = glyphs.getGlyphX(g)
          positions[(g - k) * 2 + 1] = glyphs.getGlyphY(g)
        }
        out.add(Piece(ids.copyOfRange(k, end), positions, font, paintFor(colour, font), null))
        k = end
      }
    }
    return out
  }

  private fun hasRuns(): Boolean {
    var k = 0
    while (k + 1 < runs.size) {
      if (runs[k + 1] > runs[k] && runColors.getOrNull(k / 2) != null) return true
      k += 2
    }
    return false
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    if (dirty) {
      val l = build()
      layout = l
      pieces =
        if (l != null && hasRuns() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) runCatching { colouredPieces(l) }.getOrNull() else null
      dirty = false
    }
    val l = layout ?: return
    canvas.save()
    canvas.translate((width - l.width).toFloat(), 0f)
    val ps = pieces
    if (ps == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
      l.draw(canvas)
    } else {
      for (p in ps) {
        if (p.clip != null) {
          canvas.save()
          canvas.clipRect(p.clip)
        }
        canvas.drawGlyphs(p.ids, 0, p.positions, 0, p.ids.size, p.font, p.paint)
        if (p.clip != null) canvas.restore()
      }
    }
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
