package expo.modules.qurantext

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PathMeasure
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
import android.text.style.ReplacementSpan
import android.annotation.TargetApi
import com.facebook.react.views.text.ReactTypefaceUtils
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.ceil
import kotlin.math.roundToInt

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
 * Complex's font may stand for): in reading order, each glyph takes the first free letter it may draw,
 * from the last letter matched on. A letter with no glyph of its own is drawn by the letter glyph
 * before it (a ligature), and must be one of the letters the table gives that ligature.
 *
 * The colours (reviews of 20 Dec): a mark takes its own colour only and is never cut; a kashida
 * follows the letter it lengthens and is no letter of its own («ـن» is all the noon's colour), but a
 * kashida that seats marks (the hamza of «ٱلۡـَٰٔنَ») takes their colour; a
 * ligature whose letters differ in colour is cut only where the table has a cut measured from the
 * font (لله in the name of Allah: the grey on the first lam alone), and is drawn in ink otherwise.
 * The runs are the data's, unchanged; no joiner (U+200D) is added.
 *
 * If the glyphs cannot be matched (another font), or before Android 12, the word is drawn in plain ink:
 * never a wrong shape, never a colour on the wrong letter. Before Android 12 the app hides the coloured
 * layer (src/ui/mushaf/QuranWord.tsx: tajweedColoursDrawn).
 *
 * The ayah number is drawn by [NumberSpan], larger and with bold digits (Mohamed, 20 Dec: «أرقام الآيات
 * أشكالها صغيرة أوي، كبّرهم درجتين وخليها بولد»). It follows a no-break space, which joins nothing. In
 * another riwaya's font it is the font's own ([drawWhole]).
 *
 * The number is never shaped by itself: the fonts join the sign and its digits only in Arabic script, and
 * many phones take «۝٤٧» alone for no script at all (2 Jan 2027: medallions drawn empty on a reader's phone).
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
  /** The ayah number (U+06DD, its digits, and the no-break space of its extra room): drawn by [NumberSpan]; -1 for none. */
  var numberFrom = -1
  var numberTo = -1
  var ink = Color.BLACK
  /** The number's own colours: the medallion, its fill (0 for none), the digits; empty, all in [ink]. */
  var numberColors: List<Int> = emptyList()
  var runs: List<Int> = emptyList()
  var runColors: List<Int> = emptyList()
  /** Lines under letters: start, end pairs over [text] (the word sheet's pair), their colours and styles (0 solid, 1 dotted). */
  var marks: List<Int> = emptyList()
  var markColors: List<Int> = emptyList()
  var markStyles: List<Int> = emptyList()

  private var layout: StaticLayout? = null
  /** A coloured word's glyphs, in groups of one font, colour and clip; null to draw the layout. */
  private var pieces: List<Piece>? = null
  /** The marks' horizontal extents in the layout (left, right), their colours and styles. */
  private var lines: List<Line> = emptyList()
  private var dirty = true

  private class Piece(val ids: IntArray, val positions: FloatArray, val font: Font, val paint: Paint, val clip: RectF?)

  private class Line(val left: Float, val right: Float, val color: Int, val dotted: Boolean)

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
    if (hasNumber()) s.setSpan(NumberSpan(), numberFrom, numberTo, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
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

  private fun isLetter(c: Char) = !isMark(c) && c != '\u0640'

  /** What each glyph draws: its letters (its own, and those after it with no glyph: a ligature) and its marks with no glyph of their own. */
  private class Drawn(val letters: Array<IntArray>, val marks: Array<IntArray>)

  /**
   * The letters each glyph draws (indices into [chars]): its own letter, and the letters after it that
   * have no glyph of their own, up to the next letter that has one (a ligature); and the marks it draws
   * that have no glyph of their own. Checked against the font's table: a ligature must draw exactly its
   * letters, any other glyph one at most. Null otherwise.
   */
  private fun drawnLetters(owner: IntArray, ids: IntArray, chars: CharArray, from: Int, to: Int): Drawn? {
    val glyphOf = IntArray(to - from) { -1 }
    owner.forEachIndexed { k, o -> glyphOf[o - from] = k }
    val lists = Array(owner.size) { k -> if (isLetter(chars[owner[k]])) mutableListOf(owner[k]) else mutableListOf() }
    val marks = Array(owner.size) { mutableListOf<Int>() }
    var lastLetterGlyph = -1
    var lastGlyph = -1
    for (i in from until to) {
      val g = glyphOf[i - from]
      if (g >= 0) {
        lastGlyph = g
        if (!isMark(chars[i])) lastLetterGlyph = g
        continue
      }
      if (isMark(chars[i])) {
        if (lastGlyph >= 0) marks[lastGlyph].add(i)
        continue
      }
      if (!isLetter(chars[i])) continue
      if (lastLetterGlyph < 0) return null
      lists[lastLetterGlyph].add(i)
    }
    for (k in owner.indices) {
      val drawn = String(CharArray(lists[k].size) { chars[lists[k][it]] })
      val ligature = HafsGlyphs.ligatures[ids[k]]
      if (ligature != null) {
        if (drawn != ligature) return null
      } else if (lists[k].size > 1) return null
    }
    return Drawn(Array(owner.size) { lists[it].toIntArray() }, Array(owner.size) { marks[it].toIntArray() })
  }

  /** The colour of the letter before [i] (what a kashida takes), or the ink. */
  private fun colourBefore(i: Int, chars: CharArray, from: Int): Int {
    for (j in i - 1 downTo from) if (isLetter(chars[j])) return colourAt(j)
    return ink
  }

  /**
   * A glyph's colours: one colour, or, for a ligature whose letters differ, (colour, left, right) pieces
   * cut where the font's table divides its letters (null cuts: one colour, the ink).
   */
  private fun glyphColours(owner: Int, letters: IntArray, marks: IntArray, chars: CharArray, from: Int): List<Int> =
    when {
      // A mark takes its own colour only, never cut.
      isMark(chars[owner]) -> listOf(colourAt(owner))
      // A kashida: the seat of the marks it carries (the hamza of «ٱلۡـَٰٔنَ») takes their colour; a bare one
      // follows the letter it lengthens.
      letters.isEmpty() -> marks.map { colourAt(it) }.distinct().singleOrNull()?.let { listOf(it) } ?: listOf(colourBefore(owner, chars, from))
      else -> letters.map { colourAt(it) }
    }

  @TargetApi(Build.VERSION_CODES.S)
  private fun colouredPieces(l: StaticLayout): List<Piece>? {
    val chars = text.toCharArray()
    val n = chars.size
    val wordEnd = if (bold && regularFrom in 0 until n) regularFrom else n
    val baseline = l.getLineBaseline(0).toFloat()
    val out = ArrayList<Piece>()
    // The ayah number is drawn by its span (see onDraw), not here.
    val ranges = if (hasNumber()) listOf(Triple(0, minOf(wordEnd, numberFrom), face(if (bold) 700 else 400)))
      else listOf(Triple(0, wordEnd, face(if (bold) 700 else 400)), Triple(wordEnd, n, face(400)))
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
      val drawn = drawnLetters(owner, ids, chars, from, to) ?: return null
      collectLines(glyphs, ids, owner, drawn, chars, base)
      val fakeBold = typeface.weight >= 600
      val paintFor = { c: Int, font: Font ->
        Paint(base).also {
          it.color = c
          it.isFakeBoldText = fakeBold && font.style.weight < 600
        }
      }
      val unit = base.textSize / HafsGlyphs.UNITS
      var k = 0
      while (k < count) {
        val font = glyphs.getFont(k)
        val colours = glyphColours(owner[k], drawn.letters[k], drawn.marks[k], chars, from)
        if (colours.distinct().size > 1) {
          // A ligature of letters in different colours: cut where the table divides them, or all in ink.
          val cuts = HafsGlyphs.cuts[ids[k]]
          val gx = glyphs.getGlyphX(k)
          val gy = glyphs.getGlyphY(k)
          val changes = (0 until colours.size - 1).filter { colours[it] != colours[it + 1] }
          if (cuts == null || cuts.size != colours.size - 1 || changes.any { cuts[it] < 0 }) {
            out.add(Piece(intArrayOf(ids[k]), floatArrayOf(gx, gy), font, paintFor(ink, font), null))
          } else {
            // Reading order: the first letters at the right; each change of colour at its cut.
            var right = FAR
            var first = 0
            for (j in changes + (colours.size - 1)) {
              val left = if (j == colours.size - 1) -FAR else gx + cuts[j] * unit
              out.add(Piece(intArrayOf(ids[k]), floatArrayOf(gx, gy), font, paintFor(colours[first], font), RectF(left, -FAR, right, FAR)))
              right = left
              first = j + 1
            }
          }
          k++
          continue
        }
        // A group of glyphs in one font and one colour.
        val colour = colours[0]
        var end = k + 1
        while (end < count && glyphs.getFont(end) == font) {
          val cs = glyphColours(owner[end], drawn.letters[end], drawn.marks[end], chars, from).distinct()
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

  /** The extent of the glyphs drawing each marked range's letters (the pair's lines under its letters). */
  @TargetApi(Build.VERSION_CODES.S)
  private fun collectLines(glyphs: android.graphics.text.PositionedGlyphs, ids: IntArray, owner: IntArray, drawn: Drawn, chars: CharArray, paint: TextPaint) {
    if (marks.size < 2) return
    val out = ArrayList<Line>(lines)
    val box = RectF()
    var m = 0
    while (m + 1 < marks.size) {
      val from = marks[m]
      val to = marks[m + 1]
      var left = Float.MAX_VALUE
      var right = -Float.MAX_VALUE
      for (k in ids.indices) {
        val ls = drawn.letters[k]
        val inside = ls.any { it in from until to } || (ls.isEmpty() && owner[k] in from until to && !isMark(chars[owner[k]]))
        if (!inside) continue
        glyphs.getFont(k).getGlyphBounds(ids[k], paint, box)
        val gx = glyphs.getGlyphX(k)
        left = minOf(left, gx + box.left)
        right = maxOf(right, gx + box.right)
      }
      if (right > left) out.add(Line(left, right, markColors.getOrNull(m / 2) ?: ink, markStyles.getOrNull(m / 2) == 1))
      m += 2
    }
    lines = out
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
      lines = emptyList()
      pieces =
        // A word with marks is shaped too even without colours (hafs review, 20 Dec: «تَّبَيَّنَ» in «قَدۡ تَّبَيَّنَ»
        // has no colour of its own, and its dots were dropped): its glyphs are the plain ones, in ink.
        if (l != null && (hasRuns() || marks.size >= 2) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) runCatching { colouredPieces(l) }.getOrNull() else null
      if (pieces == null) lines = emptyList()
      dirty = false
    }
    val l = layout ?: return
    if (numberInFont()) return drawWhole(canvas, l.getLineBaseline(0).toFloat())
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
      // The pair's lines, at the foot of the view: under the letters, never on them.
      if (lines.isNotEmpty()) {
        val d = resources.displayMetrics.density
        val thick = 2.6f * d
        val y = height - thick - 1.5f * d
        val lp = Paint(Paint.ANTI_ALIAS_FLAG)
        for (ln in lines) {
          lp.color = ln.color
          if (!ln.dotted) canvas.drawRoundRect(RectF(ln.left, y, ln.right, y + thick), thick / 2, thick / 2, lp)
          else {
            var x = ln.right
            while (x > ln.left) {
              canvas.drawCircle(x - thick / 2, y + thick / 2, thick / 2, lp)
              x -= thick * 2.2f
            }
          }
        }
      }
      // The ayah number, as the layout would draw it: right to left, only no-break spaces stand after it
      // (at its left), so it begins where they end.
      if (hasNumber()) {
        val paint = l.paint
        val x = l.getLineLeft(0) + Layout.getDesiredWidth(text, numberTo, text.length, paint)
        NumberSpan().draw(canvas, text, numberFrom, numberTo, x, l.getLineTop(0), l.getLineBaseline(0), l.getLineBottom(0), paint)
      }
    }
    canvas.restore()
  }

  /** A number in another riwaya's font: its digits stand in the medallion only when they are shaped with their word. */
  private fun numberInFont() = !hasNumber() && text.any { it in '\u0660'..'\u0669' }

  /**
   * A word of another riwaya that ends an ayah, whole, as one right-to-left run: a layout would part its number from it (digits
   * are read left to right), and a phone that takes «۝٤٧» alone for no script puts the digits beside the medallion. A bold
   * word's number is drawn in the regular weight (the bold fills its circle in), parted in the middle of the no-break space.
   */
  private fun drawWhole(canvas: Canvas, baseline: Float) {
    val n = text.length
    fun draw(weight: Int, clip: (Float) -> RectF?) {
      val p = paintOf(face(weight))
      clip(width - p.getRunAdvance(text, 0, n, 0, n, true, maxOf(0, regularFrom)) - p.measureText("\u00A0") / 2)?.let(canvas::clipRect)
      canvas.drawTextRun(text, 0, n, 0, n, width - p.getRunAdvance(text, 0, n, 0, n, true, n), baseline, true, p)
    }
    if (!bold || regularFrom !in 0 until n) return draw(if (bold) 700 else 400) { null }
    canvas.save()
    draw(700) { RectF(it, -FAR, FAR, FAR) }
    canvas.restore()
    canvas.save()
    draw(400) { RectF(-FAR, -FAR, it, FAR) }
    canvas.restore()
  }

  private fun hasNumber() = numberFrom in 0 until numberTo && numberTo <= text.length

  /** The family at a weight as the font draws it, without Android's «bold text» setting (it fills the number's circle in). */
  private fun plainFace(): Typeface = ReactTypefaceUtils.applyStyles(null, Typeface.NORMAL, 400, family.ifEmpty { null }, context.assets)

  /**
   * The end-of-ayah sign with its number (the Complex's font draws them as one glyph: the medallion and
   * the digits in it), [NUMBER_SCALE] times the word's size, scaled about the circle's centre on the line.
   * It is drawn from the glyph's own outlines, the same on every phone and as scripts/quran/ayah-number.py
   * proves it (Quran review, 21 Dec):
   *  - the medallion (the sign alone) filled, in the font's regular weight: nothing ever thickens its
   *    rings (the bold fills them in: Quran review, 12 Dec);
   *  - the digits: each digit's own outline, which needs no join, stood where the font's glyph of that
   *    number stands it ([HafsNumbers], from the glyph's components); three digits scaled by
   *    [THREE_DIGITS_SCALE] about their middle, then filled and stroked [DIGITS_STROKE_EM] wide with
   *    round joins: an even bold on every side, no Android synthetic bold, no clip of the result.
   * The medallion's ink stands at the right end of its room (towards its word, past the no-break space
   * that parts them); the room's left part, [NUMBER_CUT_EM] of the word's size, is given back to the
   * line (src/ui/mushaf/MushafPage.tsx), so the line holds only what the larger sign needs.
   */
  private inner class NumberSpan : ReplacementSpan() {
    override fun getSize(paint: Paint, text: CharSequence, start: Int, end: Int, fm: Paint.FontMetricsInt?): Int {
      // The line keeps the word's own height: the larger sign stays inside the font's ascent and descent.
      if (fm != null) paint.getFontMetricsInt(fm)
      return room(paint, text, start, end)
    }

    /** The sign's room and its no-break spaces', from the font: a phone that parts the digits measures them too. */
    private fun room(paint: Paint, text: CharSequence, start: Int, end: Int): Int {
      val spaces = (start until end).count { text[it] == '\u00A0' }
      return ((HafsNumbers.SIGN + spaces * HafsNumbers.SPACE) / HafsNumbers.UNITS * paint.textSize).roundToInt()
    }

    override fun draw(canvas: Canvas, text: CharSequence, start: Int, end: Int, x: Float, top: Int, y: Int, bottom: Int, paint: Paint) {
      var signEnd = end
      while (signEnd > start && text[signEnd - 1] == '\u00A0') signEnd--
      if (signEnd <= start) return
      val room = room(paint, text, start, end).toFloat()
      val size = paint.textSize * NUMBER_SCALE
      val p = TextPaint(Paint.ANTI_ALIAS_FLAG)
      p.typeface = plainFace()
      p.textSize = size
      p.style = Paint.Style.FILL
      val gx = x + room - NUMBER_INK_RIGHT_EM * size
      val gy = y + NUMBER_CENTRE_EM * paint.textSize * (NUMBER_SCALE - 1)
      val number = text.subSequence(start + 1, signEnd).toString()
      val medallion = Path()
      p.getTextPath("\u06DD", 0, 1, gx, gy, medallion)
      val fill = numberColors.getOrElse(1) { 0 }
      if (fill != 0) {
        p.color = fill
        canvas.drawPath(outline(medallion), p)
      }
      p.color = numberColors.getOrElse(0) { ink }
      canvas.drawPath(medallion, p)
      val unit = size / HafsNumbers.UNITS
      val digits = Path()
      HafsNumbers.of(number.fold(0) { n, c -> n * 10 + (c - '\u0660') })?.forEachIndexed { i, at ->
        val digit = Path()
        p.getTextPath(number, i, i + 1, 0f, 0f, digit)
        val m = Matrix()
        m.setScale(at.scaleX, at.scaleY)
        m.postTranslate(gx + at.x * unit, gy - at.y * unit)
        digits.addPath(digit, m)
      }
      if (number.length >= 3) {
        val b = RectF()
        digits.computeBounds(b, true)
        val m = Matrix()
        m.setScale(THREE_DIGITS_SCALE, THREE_DIGITS_SCALE, b.centerX(), b.centerY())
        digits.transform(m)
      }
      p.color = numberColors.getOrElse(2) { ink }
      p.style = Paint.Style.FILL_AND_STROKE
      p.strokeWidth = DIGITS_STROKE_EM * size
      p.strokeJoin = Paint.Join.ROUND
      p.strokeCap = Paint.Cap.ROUND
      canvas.drawPath(digits, p)
    }
  }

  /** The medallion's outer outline alone (its widest contour), which a fill colours to the ring's edge. */
  private fun outline(medallion: Path): Path {
    val pm = PathMeasure(medallion, false)
    val b = RectF()
    var widest = -1f
    var out = Path()
    do {
      val c = Path()
      if (pm.getSegment(0f, pm.length, c, true)) {
        c.close()
        c.computeBounds(b, true)
        if (b.width() * b.height() > widest) {
          widest = b.width() * b.height()
          out = c
        }
      }
    } while (pm.nextContour())
    return out
  }

  companion object {
    /** Past every word's edge (a clip open on that side). */
    const val FAR = 1e6f
    /** The ayah number's size against the words' («درجتين»). */
    const val NUMBER_SCALE = 1.282f
    /** The centre of the number's circle above the baseline, in em of the Complex's font ((-419 + 1406) / 2 / 2048). */
    const val NUMBER_CENTRE_EM = 0.241f
    /** The medallion's ink right edge from the glyph's origin, in em (1514 / 2048). */
    const val NUMBER_INK_RIGHT_EM = 0.73926f
    /**
     * The part of the sign's room the line gives back, in em of the word's size (127.5 / 2048): the room is
     * the sign and one no-break space (2045 units), the larger medallion's ink 1893.5 of them, at its right
     * end, with 24 units clear on its left. Same value as src/ui/mushaf/QuranWord.tsx: NUMBER_CUT_EM.
     */
    const val NUMBER_CUT_EM = 0.062256f
    /** The digits' bold: the stroke's whole width, in em of the number's size (an outline 1/64 em wider on each side). */
    const val DIGITS_STROKE_EM = 0.03125f
    /** Three digits a little smaller about their middle, so the bold keeps clear of the rings (Quran review, 21 Dec). */
    const val THREE_DIGITS_SCALE = 0.90f
  }
}
