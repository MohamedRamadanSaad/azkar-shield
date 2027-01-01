package expo.modules.skyfireworks

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RadialGradient
import android.graphics.Shader
import android.os.SystemClock
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.PI
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Fireworks, drawn spark by spark with light added to light. Everything is a function of the time since the show began, so a
 * slow phone misses frames and never falls behind. Its twin for the pictures of the screens is src/ui/decor/sky.ts: a change
 * to one is made to the other. Whatever goes wrong here ends the show; it never reaches the app.
 */
class SkyView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private class Look(val n: Int, val life: Double, val drag: Double, val g: Double, val tail: Double, val cut: Int)

  private class Ready(val b: Burst, val look: Look) {
    val vx = DoubleArray(look.n)
    val vy = DoubleArray(look.n)
    val life = DoubleArray(look.n)
    val chance = DoubleArray(look.n)
    val second = BooleanArray(look.n)
    val first = Color.parseColor(b.a)
    val other = Color.parseColor(b.b)
  }

  /** Lines waiting to be drawn with the same paint. */
  private class Pile {
    var at = FloatArray(256)
    var n = 0
    fun add(x: Float, y: Float, toX: Float, toY: Float) {
      if (n + 4 > at.size) at = at.copyOf(at.size * 2)
      at[n++] = x
      at[n++] = y
      at[n++] = toX
      at[n++] = toY
    }
  }

  private val density = resources.displayMetrics.density
  private var all: List<Ready> = emptyList()
  private var began = 0L
  private val bodies = Array(2 * LEVELS * MOST_CUTS) { Pile() }
  private val heads = Array(2 * LEVELS) { Pile() }
  private val adds = PorterDuffXfermode(PorterDuff.Mode.ADD)
  private val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeCap = Paint.Cap.ROUND
    xfermode = adds
  }
  private val light = Paint(Paint.ANTI_ALIAS_FLAG).apply { xfermode = adds }

  init {
    setWillNotDraw(false)
    isClickable = false
  }

  fun begin(plan: List<Burst>) {
    all = try {
      plan.take(MOST).map { ready(it) }
    } catch (e: Exception) {
      emptyList()
    }
    began = SystemClock.uptimeMillis()
    postInvalidateOnAnimation()
  }

  fun end() {
    all = emptyList()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    if (all.isEmpty() || width == 0) return
    val now = (SystemClock.uptimeMillis() - began) / 1000.0
    canvas.save()
    canvas.scale(density, density)
    var more = false
    try {
      val w = width / density.toDouble()
      val h = height / density.toDouble()
      for (p in all) {
        if (now < p.b.t + p.look.life) more = true
        draw(canvas, w, h, p, now - p.b.t)
      }
    } catch (e: Exception) {
      more = false
    }
    canvas.restore()
    if (more) postInvalidateOnAnimation() else all = emptyList()
  }

  private fun ready(b: Burst): Ready {
    val look = LOOKS[b.kind] ?: LOOKS.getValue("peony")
    val p = Ready(b, look)
    var x = b.s.toInt().let { if (it == 0) 1 else it }
    fun chance(): Double {
      x = x xor (x shl 13)
      x = x xor (x ushr 17)
      x = x xor (x shl 5)
      return (x.toLong() and 0xffffffffL) / 4294967296.0
    }
    repeat(8) { chance() }
    for (i in 0 until look.n) {
      val vx: Double
      val vy: Double
      if (b.kind == "ring") {
        val a = i / look.n.toDouble() * 2 * PI
        val cx = cos(a)
        val cy = sin(a) * 0.42
        vx = cx * 0.8776 - cy * 0.4794
        vy = cx * 0.4794 + cy * 0.8776
      } else {
        // Points of a ball, seen from the side.
        val z = 2 * chance() - 1
        val a = 2 * PI * chance()
        val q = sqrt(1 - z * z)
        var w = 0.86 + 0.14 * chance()
        if (chance() < 0.22) w *= 0.5
        vx = q * cos(a) * w
        vy = z * w
      }
      p.vx[i] = vx * b.r * look.drag
      p.vy[i] = vy * b.r * look.drag
      p.life[i] = look.life * (0.72 + 0.28 * chance())
      p.chance[i] = chance()
      p.second[i] = chance() >= 0.5
    }
    return p
  }

  private fun glow(canvas: Canvas, x: Double, y: Double, r: Double, c: Int, alpha: Double) {
    val a = (alpha * 255).toInt().coerceIn(0, 255)
    if (a < 2) return
    light.shader = RadialGradient(
      x.toFloat(), y.toFloat(), r.toFloat(),
      intArrayOf(shade(c, a), shade(c, (a * 0.32).toInt()), shade(c, 0)),
      floatArrayOf(0f, 0.35f, 1f),
      Shader.TileMode.CLAMP,
    )
    canvas.drawCircle(x.toFloat(), y.toFloat(), r.toFloat(), light)
  }

  private fun lines(canvas: Canvas, pile: Pile, w: Double, c: Int, alpha: Double) {
    if (pile.n == 0) return
    stroke.strokeWidth = w.toFloat()
    stroke.color = shade(c, (alpha * 255).toInt().coerceIn(0, 255))
    canvas.drawLines(pile.at, 0, pile.n, stroke)
  }

  private fun rise(canvas: Canvas, w: Double, h: Double, p: Ready, t: Double) {
    val u = 1 + t / RISE
    val seed = p.b.s.toInt()
    val lean = (seed % 7 - 3) * 6.0
    fun px(v: Double) = p.b.x * w + lean * (1 - v) + sin(v * 17 + seed % 100) * 1.2
    fun py(v: Double) = h * 1.02 + (p.b.y * h - h * 1.02) * (1 - (1 - v) * (1 - v))
    for (i in 0 until 7) {
      val b = u - (i + 1) * 0.022
      if (b < 0) break
      stroke.strokeWidth = (2.4 - i * 0.25).toFloat()
      stroke.color = shade(TAIL, (255 * 0.55 * (1 - i / 7.0) * (1 - u * 0.35)).toInt().coerceIn(0, 255))
      canvas.drawLine(px(b + 0.022).toFloat(), py(b + 0.022).toFloat(), px(b).toFloat(), py(b).toFloat(), stroke)
    }
    glow(canvas, px(u), py(u), 9.0, SPARK, 0.5 * (1 - u * 0.4))
  }

  private fun draw(canvas: Canvas, w: Double, h: Double, p: Ready, t: Double) {
    val k = p.look
    if (t > -RISE && t < 0.02) return rise(canvas, w, h, p, t)
    if (t < 0 || t > k.life) return
    val cx = p.b.x * w
    val cy = p.b.y * h
    val q = t / k.life
    if (t < 0.5) {
      val f = exp(-t * 9)
      glow(canvas, cx, cy, p.b.r * 1.9, p.first, 0.55 * f)
      glow(canvas, cx, cy, p.b.r * 0.55, FLASH, 0.9 * f)
    }
    glow(canvas, cx, cy + k.g * 0.12 * t * t, p.b.r * 1.5, p.first, 0.15 * (1 - q))
    val willow = p.b.kind == "willow"
    val crackle = p.b.kind == "crackle"
    val white = max(0.05, 1 - t * 6)
    fun tint(base: Int): Int = mix(base, Color.WHITE, white).let { if (willow) mix(it, EMBER, q * 0.6) else it }
    val one = tint(p.first)
    val two = tint(p.other)
    val tail = min(k.tail * (1 + q * 0.6), t)
    bodies.forEach { it.n = 0 }
    heads.forEach { it.n = 0 }
    for (i in 0 until k.n) {
      if (t >= p.life[i]) continue
      val o = t / p.life[i]
      var al = if (o < 0.55) 1.0 else 1 - (o - 0.55) / 0.45
      if (crackle && o > 0.45) {
        if (sin(t * 60 + p.chance[i] * 50) <= 0.25) al *= 0.08
      } else if (o > 0.6) {
        al *= 0.65 + 0.35 * sin(t * 38 + p.chance[i] * 40)
      }
      val level = min(LEVELS, ceil(al * LEVELS).toInt()) - 1
      if (level < 0) continue
      val pile = (if (!willow && p.second[i]) LEVELS else 0) + level
      var e = (1 - exp(-k.drag * t)) / k.drag
      var ax = (cx + p.vx[i] * e).toFloat()
      var ay = (cy + p.vy[i] * e + k.g * (t - e) / k.drag).toFloat()
      heads[pile].add(ax, ay, ax + 0.01f, ay)
      for (n in 0 until k.cut) {
        val v = t - tail * (n + 1) / k.cut
        e = (1 - exp(-k.drag * v)) / k.drag
        val bx = (cx + p.vx[i] * e).toFloat()
        val by = (cy + p.vy[i] * e + k.g * (v - e) / k.drag).toFloat()
        bodies[pile * MOST_CUTS + n].add(ax, ay, bx, by)
        ax = bx
        ay = by
      }
    }
    for (pile in 0 until 2 * LEVELS) {
      val c = if (pile < LEVELS) one else two
      val al = (pile % LEVELS + 1) / LEVELS.toDouble()
      lines(canvas, bodies[pile * MOST_CUTS], 6.0, c, al * 0.16)
      for (n in 0 until k.cut) {
        val f = 1 - n / k.cut.toDouble()
        lines(canvas, bodies[pile * MOST_CUTS + n], 1.8 * f + 0.6, c, al * f * (if (willow) 0.66 else 0.95))
      }
      if (!willow || q < 0.7) lines(canvas, heads[pile], if (crackle && q > 0.4) 2.8 else 2.2, mix(c, Color.WHITE, 0.5), al)
    }
  }

  private companion object {
    const val RISE = 0.95
    const val LEVELS = 5
    const val MOST_CUTS = 6
    const val MOST = 16
    val LOOKS = mapOf(
      "peony" to Look(150, 1.9, 2.5, 62.0, 0.15, 3),
      "willow" to Look(130, 3.0, 2.0, 78.0, 0.44, 6),
      "ring" to Look(64, 1.7, 2.4, 55.0, 0.12, 3),
      "crackle" to Look(120, 2.4, 2.6, 58.0, 0.09, 3),
    )
    val TAIL = Color.rgb(255, 214, 150)
    val SPARK = Color.rgb(255, 220, 170)
    val FLASH = Color.rgb(255, 250, 235)
    val EMBER = Color.rgb(255, 120, 40)

    fun shade(c: Int, alpha: Int): Int = (c and 0x00ffffff) or (alpha shl 24)
    fun mix(a: Int, b: Int, k: Double): Int = Color.rgb(
      (Color.red(a) + (Color.red(b) - Color.red(a)) * k).toInt(),
      (Color.green(a) + (Color.green(b) - Color.green(a)) * k).toInt(),
      (Color.blue(a) + (Color.blue(b) - Color.blue(a)) * k).toInt(),
    )
  }
}
