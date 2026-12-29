package com.dayataglance.tv

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.border
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.FirstBaseline
import androidx.compose.ui.layout.layout
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin

// The look is that of the LG app (lg/src/app.css and surfaces.ts), whose sizes are in pixels of a
// 1920x1080 screen. A TV of that size has two to a dp, so [px] turns one into the other.

val Int.px: Dp get() = (this / 2f).dp

@OptIn(androidx.compose.ui.text.ExperimentalTextApi::class)
private val Inter = FontFamily(listOf(400, 600, 700).map { Font(R.font.inter, FontWeight(it), variationSettings = FontVariation.Settings(FontVariation.weight(it))) })
val Serif = FontFamily(Font(R.font.instrument_serif))

/** What the cards, panels and buttons are made of at one time of day. */
class Look(val name: String, val text: Color, val sub: Color, val accent: Color, val card: Color, val panel: Color, val chip: Color, val rain: Color, val washTop: Color, val washBottom: Color) {
    val night get() = name == "night"
}

private fun white(alpha: Float) = Color.White.copy(alpha = alpha)
val LOOKS = listOf(
    Look("morning", Color(0xFF1A1410), Color(0xFF5F4632), Color(0xFFB04A0C), Color(255, 226, 184).copy(alpha = 0.84f), Color(0xFFFFF1DC), Color(255, 250, 240).copy(alpha = 0.70f), Color(0xFF1F5F9E), Color(255, 190, 110).copy(alpha = 0.40f), Color(255, 150, 90).copy(alpha = 0.30f)),
    Look("day", Color(0xFF0F1A26), Color(0xFF3F5468), Color(0xFF1565C0), Color(222, 238, 255).copy(alpha = 0.86f), Color(0xFFEEF6FF), white(0.75f), Color(0xFF1565C0), Color(120, 190, 255).copy(alpha = 0.38f), Color(200, 230, 255).copy(alpha = 0.28f)),
    Look("evening", Color(0xFF1A0F14), Color(0xFF613A47), Color(0xFFB0284F), Color(246, 196, 206).copy(alpha = 0.84f), Color(0xFFFDE9EC), Color(255, 240, 242).copy(alpha = 0.65f), Color(0xFF2B5A94), Color(235, 100, 110).copy(alpha = 0.36f), Color(130, 40, 110).copy(alpha = 0.36f)),
    Look("night", Color(0xFFF0EAFC), Color(240, 234, 252).copy(alpha = 0.72f), Color(0xFFA78BFA), Color(20, 18, 40).copy(alpha = 0.80f), Color(0xFF1B1A30), white(0.10f), Color(0xFF6BB6FF), Color(20, 14, 50).copy(alpha = 0.50f), Color(6, 6, 24).copy(alpha = 0.62f)),
)
/** While it is being set up. */
val SetupLook = Look("setup", Color(0xFFE9E9EE), Color(0xFFE9E9EE).copy(alpha = 0.7f), Color.White, Color(0xFF1B1D26), Color(0xFF1B1D26), Color(0xFF2A2D38), Color.White, Color.Transparent, Color.Transparent)

fun lookFor(hour: Int, choice: String): Look {
    val name = if (choice != "auto") choice else when { hour < 6 -> "night"; hour < 11 -> "morning"; hour < 17 -> "day"; hour < 20 -> "evening"; else -> "night" }
    return LOOKS.firstOrNull { it.name == name } ?: LOOKS[1]
}

val LocalLook = staticCompositionLocalOf { LOOKS[1] }

private val AS_CSS = LineHeightStyle(LineHeightStyle.Alignment.Center, LineHeightStyle.Trim.None)

/** Exactly this high, as in CSS. By itself a line is never less than what its font asks for, which for big numbers is a lot. */
private fun Modifier.oneLine(height: TextUnit) = layout { measurable, constraints ->
    val text = measurable.measure(constraints.copy(minHeight = 0, maxHeight = Constraints.Infinity))
    val h = height.roundToPx()
    val y = (h - text.height) / 2
    layout(text.width, h, mapOf(FirstBaseline to text[FirstBaseline] + y)) { text.place(0, y) }
}

@Composable
fun Words(
    text: String, px: Int, modifier: Modifier = Modifier, color: Color = LocalLook.current.text, weight: Int = 400, lines: Int = 1,
    family: FontFamily = Inter, leading: Float = 1.35f, align: TextAlign = TextAlign.Start, struck: Boolean = false,
) = BasicText(
    text, if (lines == 1) modifier.oneLine((px / 2f * leading).sp) else modifier, maxLines = lines, overflow = TextOverflow.Ellipsis,
    style = TextStyle(color, (px / 2f).sp, FontWeight(weight), fontFamily = family, lineHeight = (px / 2f * leading).sp, textAlign = align, textDecoration = if (struck) TextDecoration.LineThrough else null, lineHeightStyle = AS_CSS),
)

@Composable fun Sub(text: String, px: Int, modifier: Modifier = Modifier, lines: Int = 1) = Words(text, px, modifier, LocalLook.current.sub, lines = lines)

/** Something the remote can press. The one highlight everywhere is drawn inside, so nothing clips it. */
fun Modifier.press(shape: Shape, onClick: () -> Unit): Modifier = composed {
    var focused by remember { mutableStateOf(false) }
    val accent = LocalLook.current.accent
    clip(shape).onFocusChanged { focused = it.isFocused }.then(if (focused) Modifier.border(2.5.dp, accent, shape) else Modifier)
        .clickable(interactionSource = null, indication = null, onClick = onClick)
}

/** Takes the focus when it appears. It can only go to what has been laid out, which can take a few frames. */
fun Modifier.focusFirst(): Modifier = composed {
    val request = remember { FocusRequester() }
    LaunchedEffect(Unit) {
        repeat(30) {
            withFrameNanos { }
            if (runCatching { request.requestFocus() }.getOrDefault(false)) return@LaunchedEffect
        }
    }
    focusRequester(request)
}

@Composable
fun Pill(label: String, modifier: Modifier = Modifier, px: Int = 32, onClick: () -> Unit) {
    val look = LocalLook.current
    var focused by remember { mutableStateOf(false) }
    Box(
        modifier.clip(RoundedCornerShape(50)).background(if (!focused) look.chip else look.accent).onFocusChanged { focused = it.isFocused }
            .clickable(interactionSource = null, indication = null, onClick = onClick)
            .padding(horizontal = (px * 5 / 4).px, vertical = (px / 2 - 4).px),
        Alignment.Center,
    ) { Words(label, px, color = if (!focused) look.text else if (look === SetupLook) Color(0xFF121318) else Color.White, weight = 500) }
}

@Composable
fun Card(modifier: Modifier = Modifier, onClick: (() -> Unit)? = null, content: @Composable BoxScope.() -> Unit) {
    val shape = RoundedCornerShape(28.px)
    Box(modifier.clip(shape).background(LocalLook.current.card).then(if (onClick != null) Modifier.press(shape, onClick) else Modifier), content = content)
}

// ── Background ────────────────────────────────────────────────

class Gradient(val degrees: Float, val stops: List<Pair<Float, Int>>)

/** The gallery's pictures are CSS gradients. Null for anything else. */
fun parseGradient(css: String): Gradient? {
    val match = Regex("""^linear-gradient\((\d+)deg,(.+)\)$""").find(css.trim()) ?: return null
    val stops = match.groupValues[2].split(",").map { part ->
        val (color, at) = Regex("""^#([0-9a-fA-F]{6})\s+(\d+)%$""").find(part.trim())?.destructured ?: return null
        at.toInt() / 100f to (0xFF000000 or color.toLong(16)).toInt()
    }
    return Gradient(match.groupValues[1].toFloat(), stops).takeIf { stops.size > 1 }
}

private fun DrawScope.fill(g: Gradient) {
    // As CSS has it: 0 degrees is up, and the line is as long as it takes for the corners to get the end colors.
    val a = Math.toRadians(g.degrees.toDouble())
    val dx = sin(a).toFloat(); val dy = -cos(a).toFloat()
    val half = (abs(size.width * dx) + abs(size.height * dy)) / 2
    drawRect(Brush.linearGradient(*g.stops.map { (at, color) -> at to Color(color) }.toTypedArray(), start = center - Offset(dx, dy) * half, end = center + Offset(dx, dy) * half))
}

private val FALLBACK = Gradient(135f, listOf(0f to 0xFFFFECD2.toInt(), 0.25f to 0xFFFCB69F.toInt(), 0.6f to 0xFFA1C4FD.toInt(), 1f to 0xFFC2E9FB.toInt()))

@Composable
fun Backdrop(item: GalleryItem?, look: Look, motion: Boolean) {
    val gradient = remember(item) { item?.let { parseGradient(it.css) } ?: FALLBACK }
    val tint = remember(item) { runCatching { Color(android.graphics.Color.parseColor(item!!.tint)).copy(alpha = 0.13f) }.getOrDefault(Color.Transparent) }
    val zoom = if (motion) rememberInfiniteTransition(label = "zoom").animateFloat(1f, 1.12f, infiniteRepeatable(tween(20_000, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "zoom") else null
    Box(Modifier.fillMaxSize().graphicsLayer { zoom?.value?.let { scaleX = it; scaleY = it } }.drawBehind { fill(gradient) })
    Box(Modifier.fillMaxSize().drawBehind { drawRect(tint); drawRect(Brush.verticalGradient(listOf(look.washTop, look.washBottom))) })
}

// ── Weather ───────────────────────────────────────────────────

/** As WxGlyph in client/src/components/WeatherStrip.tsx, on the same 100 by 100. */
@Composable
fun WeatherGlyph(cond: String, size: Dp, modifier: Modifier = Modifier) {
    val night = LocalLook.current.night
    val inner = if (night) Color(0xFFE8D4FF) else Color(0xFFFFD84A)
    val outer = if (night) Color(0xFFA78BFA) else Color(0xFFFF9A3A)
    val cloud = if (night) Color(0xFFCDC6E6) else Color.White
    Canvas(modifier.size(size)) {
        val u = this.size.width / 100
        fun oval(x: Int, y: Int, rx: Int, ry: Int, alpha: Float = 1f) = drawOval(cloud, Offset((x - rx) * u, (y - ry) * u), Size(2 * rx * u, 2 * ry * u), alpha)
        when (cond) {
            "sunny", "clear" -> {
                for (a in 0 until 360 step 45) rotate(a.toFloat()) { drawRoundRect(outer, Offset(48 * u, 6 * u), Size(4 * u, 14 * u), CornerRadius(2 * u), alpha = 0.85f) }
                drawCircle(Brush.radialGradient(listOf(inner, outer), center, 22 * u), 22 * u)
            }
            "partly" -> {
                drawCircle(inner, 18 * u, Offset(38 * u, 40 * u))
                oval(62, 58, 28, 14); oval(46, 62, 18, 10)
            }
            "rain", "showers" -> {
                oval(50, 40, 30, 14); oval(35, 46, 16, 9); oval(68, 48, 14, 8, 0.9f)
                for (x in listOf(30, 45, 60, 75)) drawPath(Path().apply {
                    moveTo(x * u, 62 * u); relativeQuadraticTo(-2 * u, 6 * u, 0f, 12 * u); relativeQuadraticTo(4 * u, -2 * u, 0f, -12 * u)
                }, Color(0xFF5AB8FF), 0.85f)
            }
            "snow" -> {
                oval(50, 40, 30, 14); oval(35, 46, 16, 9); oval(68, 48, 14, 8, 0.9f)
                for ((x, y) in listOf(30 to 68, 50 to 76, 70 to 68)) for (a in listOf(0f, 60f, 120f)) rotate(a, Offset(x * u, y * u)) {
                    drawLine(Color(0xFF5AB8FF), Offset(x * u, (y - 8) * u), Offset(x * u, (y + 8) * u), 3 * u, StrokeCap.Round)
                }
            }
            // Cloudy, or something this version doesn't know.
            else -> { oval(55, 52, 32, 16); oval(38, 58, 18, 11); oval(70, 60, 16, 10, 0.85f) }
        }
    }
}
