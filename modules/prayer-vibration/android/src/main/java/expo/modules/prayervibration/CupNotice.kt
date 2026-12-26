package expo.modules.prayervibration

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.Shader
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import org.json.JSONObject

/**
 * The winner's notification (Mohamed, 26 Dec): his cup with his place in it, among sparks on the night sky. A
 * press opens the home page, where the fireworks and the cup wait for him. The cup's lines come from
 * src/art/cup.ts, the same the page draws.
 */
object CupNotice {
  private const val WIDTH = 1024
  private const val HEIGHT = 512
  /** The sparks: x, y, size, colour. */
  private val SPARKS = arrayOf(
    floatArrayOf(90f, 110f, 13f, 0f), floatArrayOf(190f, 250f, 9f, 1f), floatArrayOf(120f, 380f, 11f, 2f), floatArrayOf(280f, 90f, 10f, 1f), floatArrayOf(300f, 330f, 14f, 0f), floatArrayOf(230f, 440f, 7f, 1f),
    floatArrayOf(934f, 120f, 12f, 2f), floatArrayOf(840f, 260f, 10f, 1f), floatArrayOf(900f, 390f, 13f, 0f), floatArrayOf(745f, 85f, 9f, 0f), floatArrayOf(722f, 330f, 12f, 1f), floatArrayOf(800f, 440f, 7f, 2f),
  )
  private val COLORS = intArrayOf(0xFFF2C94C.toInt(), 0xFFFFFFFF.toInt(), 0xFF8FBCFF.toInt())

  fun show(context: Context, json: String): Boolean {
    val x = JSONObject(json)
    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val channel = x.getString("channel")
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      nm.createNotificationChannel(NotificationChannel(channel, x.getString("channelName"), NotificationManager.IMPORTANCE_HIGH))
    }
    val id = idOf(x.getString("id"))
    val open = Intent(Intent.ACTION_VIEW, Uri.parse(x.getString("link"))).setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    val tap = PendingIntent.getActivity(context, id, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    val icon = context.resources.getIdentifier("notification_icon", "drawable", context.packageName).takeIf { it != 0 } ?: android.R.drawable.btn_star_big_on
    val picture = picture(x)
    val style = Notification.BigPictureStyle().bigPicture(picture).setBigContentTitle(x.getString("title")).setSummaryText(x.getString("body"))
    if (Build.VERSION.SDK_INT >= 31) style.showBigPictureWhenCollapsed(true)
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(context, channel) else @Suppress("DEPRECATION") Notification.Builder(context).setPriority(Notification.PRIORITY_HIGH)
    nm.notify(
      TAG, id,
      builder
        .setSmallIcon(icon)
        .setColor(Color.parseColor("#B7791F"))
        .setLargeIcon(small(x))
        .setContentTitle(x.getString("title"))
        .setContentText(x.getString("body"))
        .setStyle(style)
        .setAutoCancel(true)
        .setContentIntent(tap)
        .build(),
    )
    return true
  }

  fun dismiss(context: Context, id: String) {
    (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(TAG, idOf(id))
  }

  private const val TAG = "academy-cup"
  private fun idOf(id: String) = id.hashCode() and 0x7fffffff

  private fun picture(x: JSONObject): Bitmap {
    val bitmap = Bitmap.createBitmap(WIDTH, HEIGHT, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    paint.shader = LinearGradient(0f, 0f, 0f, HEIGHT.toFloat(), Color.parseColor("#0F2347"), Color.parseColor("#24477C"), Shader.TileMode.CLAMP)
    canvas.drawRect(0f, 0f, WIDTH.toFloat(), HEIGHT.toFloat(), paint)
    paint.shader = RadialGradient(WIDTH / 2f, 200f, 330f, Color.parseColor("#66F2C94C"), Color.TRANSPARENT, Shader.TileMode.CLAMP)
    canvas.drawRect(0f, 0f, WIDTH.toFloat(), HEIGHT.toFloat(), paint)
    paint.shader = null
    for ((sx, sy, size, color) in SPARKS) {
      paint.color = COLORS[color.toInt()]
      canvas.drawPath(spark(sx, sy, size * 1.8f), paint)
    }
    cup(canvas, x, WIDTH / 2f - 180f, 14f, 3f)
    paint.color = Color.WHITE
    paint.textAlign = Paint.Align.CENTER
    paint.typeface = Typeface.DEFAULT_BOLD
    paint.textSize = 62f
    val words = x.getString("place")
    while (paint.measureText(words) > WIDTH - 80 && paint.textSize > 30f) paint.textSize -= 4f
    canvas.drawText(words, WIDTH / 2f, 446f, paint)
    return bitmap
  }

  /** The cup alone, beside the words while the notification is closed. */
  private fun small(x: JSONObject): Bitmap {
    val bitmap = Bitmap.createBitmap(192, 192, Bitmap.Config.ARGB_8888)
    cup(Canvas(bitmap), x, 0f, 0f, 1.6f)
    return bitmap
  }

  private fun cup(canvas: Canvas, x: JSONObject, left: Float, top: Float, scale: Float) {
    val lines = x.getJSONObject("cup")
    val metal = x.getJSONObject("metal")
    val c = { name: String -> Color.parseColor(metal.getString(name)) }
    val path = { name: String -> parse(lines.getString(name)) }
    canvas.save()
    canvas.translate(left, top)
    canvas.scale(scale, scale)
    val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE
      strokeWidth = 7f
      strokeCap = Paint.Cap.ROUND
      strokeJoin = Paint.Join.ROUND
      color = c("deep")
    }
    canvas.drawPath(path("handles"), line)
    fill.shader = LinearGradient(28f, 0f, 92f, 0f, intArrayOf(c("light"), c("main"), c("deep")), floatArrayOf(0f, 0.5f, 1f), Shader.TileMode.CLAMP)
    for (part in arrayOf("stem", "bowl", "base", "rim")) canvas.drawPath(path(part), fill)
    fill.shader = null
    fill.color = Color.argb(96, 255, 255, 255)
    canvas.drawPath(path("shine"), fill)
    fill.color = c("ink")
    fill.textAlign = Paint.Align.CENTER
    fill.typeface = Typeface.DEFAULT_BOLD
    val number = x.getString("number")
    fill.textSize = if (number.length > 1) 28f else 36f
    val m = fill.fontMetrics
    canvas.drawText(number, 60f, 46f - (m.ascent + m.descent) / 2, fill)
    canvas.restore()
  }

  private fun spark(x: Float, y: Float, r: Float) = Path().apply {
    val q = r * 0.28f
    moveTo(x, y - r); lineTo(x + q, y - q); lineTo(x + r, y); lineTo(x + q, y + q)
    lineTo(x, y + r); lineTo(x - q, y + q); lineTo(x - r, y); lineTo(x - q, y - q); close()
  }

  /** M, L, C and Z, with a space between every two (src/art/cup.ts). */
  private fun parse(d: String): Path {
    val path = Path()
    val t = d.trim().split(" ").iterator()
    val n = { t.next().toFloat() }
    while (t.hasNext()) {
      when (t.next()) {
        "M" -> path.moveTo(n(), n())
        "L" -> path.lineTo(n(), n())
        "C" -> path.cubicTo(n(), n(), n(), n(), n(), n())
        "Z" -> path.close()
      }
    }
    return path
  }
}
