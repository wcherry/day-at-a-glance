package com.dayataglance.tv

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutLinearInEasing
import androidx.compose.animation.core.LinearOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import coil3.compose.AsyncImage
import kotlinx.coroutines.delay
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.format.DateTimeFormatter
import java.util.Locale

private const val STORY_MILLIS = 20_000L
private const val HALF_MILLIS = 320

private val TASK_COLORS = mapOf("overdue" to Color(0xFFE34A52), "important" to Color(0xFFF0A830), "normal" to Color(0xFF7D8590))
private val EVENT_COLORS = mapOf(
    "blue" to (Color(80, 140, 220).copy(alpha = 0.35f) to Color(0xFF3A7AD8)), "violet" to (Color(140, 100, 220).copy(alpha = 0.32f) to Color(0xFF7A4AD8)),
    "amber" to (Color(240, 180, 80).copy(alpha = 0.38f) to Color(0xFFD89A2A)), "rose" to (Color(230, 110, 140).copy(alpha = 0.32f) to Color(0xFFD8487A)),
    "teal" to (Color(80, 200, 180).copy(alpha = 0.32f) to Color(0xFF2AA898)), "green" to (Color(120, 200, 100).copy(alpha = 0.32f) to Color(0xFF5AAA3A)),
)

/** What a card says while it has nothing to show. */
@Composable
private fun Waiting(text: String, action: String? = null, onClick: () -> Unit = {}) =
    Row(Modifier.fillMaxSize(), Arrangement.spacedBy(28.px, Alignment.CenterHorizontally), Alignment.CenterVertically) {
        Sub(text, 28)
        action?.let { Pill(it, px = 28, onClick = onClick) }
    }

@Composable
private fun Waiting(of: Loaded<*>, what: String) = if (of.failed) Waiting("Couldn’t load $what.", "Try again", of::reload) else Waiting("Loading $what…")

// ── Clock ─────────────────────────────────────────────────────

private val DATE = DateTimeFormatter.ofPattern("EEEE, MMMM d", Locale.US)

@Composable
fun ClockCard(modifier: Modifier, now: LocalDateTime, settings: TvSettings, offline: Boolean, settingsButton: Modifier, onSettings: (() -> Unit)?) = Card(modifier) {
    val big = if (settings.compact) 140 else 168
    Column(Modifier.fillMaxSize().padding(horizontal = 28.px, vertical = 24.px), Arrangement.Center) {
        Row(verticalAlignment = Alignment.Bottom) {
            Words(if (settings.clock24) "%02d:%02d".format(Locale.US, now.hour, now.minute) else "${(now.hour + 11) % 12 + 1}:%02d".format(Locale.US, now.minute), big, Modifier.alignByBaseline(), family = Serif, leading = 0.86f)
            if (!settings.clock24) Words(if (now.hour >= 12) "PM" else "AM", big * 5 / 14, Modifier.alignByBaseline().padding(start = 14.px), family = Serif, leading = 1f)
        }
        Row(Modifier.fillMaxWidth().padding(top = 18.px), Arrangement.spacedBy(14.px), Alignment.CenterVertically) {
            Words(DATE.format(now), 28, Modifier.weight(1f))
            if (offline) Words("Offline", 28, color = LocalLook.current.accent)
            onSettings?.let { Pill("Settings", settingsButton, 24, it) }
        }
    }
}

// ── Weather and quotes ────────────────────────────────────────

/**
 * A card that turns over when [side] changes. Only one side is ever there: the old one turns until it
 * is edge on, and the new one from there.
 */
@Composable
private fun <T> Flip(side: T, modifier: Modifier, content: @Composable (T) -> Unit) {
    var shown by remember { mutableStateOf(side) }
    val angle = remember { Animatable(0f) }
    LaunchedEffect(side) {
        if (shown != side) {
            angle.animateTo(90f, tween(HALF_MILLIS, easing = FastOutLinearInEasing))
            shown = side
            angle.snapTo(-90f)
        }
        angle.animateTo(0f, tween(HALF_MILLIS, easing = LinearOutSlowInEasing))
    }
    Box(modifier.graphicsLayer { rotationX = angle.value; cameraDistance = 14 * density }) { content(shown) }
}

@Composable
private fun QuoteFace(quote: Quote) = Column(Modifier.fillMaxSize().padding(horizontal = 28.px, vertical = 24.px), Arrangement.spacedBy(10.px)) {
    Box(Modifier.weight(1f).fillMaxWidth(), Alignment.CenterStart) {
        BasicText(
            quoted(quote.text), overflow = TextOverflow.Ellipsis,
            style = TextStyle(LocalLook.current.text, fontFamily = Serif, lineHeight = 1.1.em, lineBreak = LineBreak.Heading),
            autoSize = TextAutoSize.StepBased(minFontSize = 12.sp, maxFontSize = 36.sp, stepSize = 1.sp),
        )
    }
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(28.px)) {
        Row(Modifier.weight(1f)) {
            Words(quote.author + if (quote.author.isNotEmpty() && quote.work.isNotEmpty()) ", " else "", 24, weight = 600)
            Words(quote.work, 24, Modifier.weight(1f, fill = false))
        }
        Sub(if (quote.source == "zenquotes") "zenquotes.io" else SOURCE_NAMES[quote.source].orEmpty(), 24)
    }
}

@Composable
private fun Forecast(w: Weather, settings: TvSettings, now: LocalDateTime, hours: Int) = Row(Modifier.fillMaxSize().padding(horizontal = 28.px, vertical = 24.px), Arrangement.spacedBy(24.px)) {
    Column(Modifier.weight(1f).fillMaxHeight(), Arrangement.SpaceBetween) {
        Sub("${w.location} · ${w.condition.replaceFirstChar { it.uppercase() }} · feels ${temperature(w.feelsLikeF, settings.celsius)}", 24)
        Row(Modifier.fillMaxWidth()) {
            val start = w.hourly.indexOfFirst { it.h == now.hour }.coerceAtLeast(0)
            w.hourly.drop(start).take(hours).forEachIndexed { i, h ->
                Column(Modifier.weight(1f), Arrangement.spacedBy(4.px), Alignment.CenterHorizontally) {
                    Sub(if (i == 0) "Now" else hourLabel(h.h, settings.clock24), 24)
                    WeatherGlyph(h.cond, 48.px)
                    Words(temperature(h.f, settings.celsius), 24, weight = 700)
                    Words(if (h.pop >= 30) "${h.pop.toInt()}%" else "", 22, color = LocalLook.current.rain, weight = 600)
                }
            }
        }
    }
    Column(Modifier.fillMaxHeight(), Arrangement.spacedBy(14.px, Alignment.CenterVertically)) {
        w.threeDay.forEach { d ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                Sub(d.day, 26, Modifier.width(62.px))
                WeatherGlyph(d.cond, 44.px)
                Words(temperature(d.highF, settings.celsius), 26, Modifier.padding(start = 10.px).width(60.px), weight = 700)
                Sub(temperature(d.lowF, settings.celsius), 26, Modifier.width(54.px))
            }
        }
    }
}

@Composable
private fun Today(w: Weather, settings: TvSettings, now: LocalDateTime) = Row(Modifier.fillMaxHeight().padding(horizontal = 28.px), Arrangement.spacedBy(18.px), Alignment.CenterVertically) {
    WeatherGlyph(w.condition, 130.px)
    Column {
        Words(temperature(w.nowF, settings.celsius), 140, family = Serif, leading = 0.9f)
        Sub("${temperature(w.highF, settings.celsius)} / ${temperature(w.lowF, settings.celsius)}", 32)
        (if (w.alerts == null) "Alerts unavailable" else nextSun(w, now.toLocalTime(), settings.clock24))?.let { Sub(it, 24) }
    }
}

/** Warnings from the National Weather Service, in the color of the worst. In a row of their own, as quotes take the forecast's place. */
@Composable
fun Alerts(modifier: Modifier, alerts: List<WeatherAlert>, settings: TvSettings, now: LocalDateTime) {
    val mild = alerts[0].severity == "moderate"
    Box(modifier.clip(RoundedCornerShape(18.px)).background(if (mild) Color(0xFFF2B33D) else Color(0xFFB3261E)).padding(horizontal = 28.px), Alignment.CenterStart) {
        Words("⚠\uFE0E " + alerts.joinToString("  ·  ") { alertText(it, now, settings.clock24) }, 28, color = if (mild) Color(0xFF2A1A00) else Color.White, weight = 600)
    }
}

@Composable
fun WeatherCard(modifier: Modifier, weather: Loaded<Weather>, quotes: Quotes, settings: TvSettings, now: LocalDateTime, onPlace: (() -> Unit)?) {
    val w = weather.data
    when {
        settings.place == null -> Card(modifier) { Waiting("Weather needs to know where you are.", onPlace?.let { "Set your city" }) { onPlace?.invoke() } }
        w == null -> Card(modifier) { Waiting(weather, "the weather") }
        !quotes.ready -> Card(modifier) {
            Row(Modifier.fillMaxSize()) { Today(w, settings, now); Box(Modifier.weight(1f)) { Forecast(w, settings, now, if (settings.compact) 10 else 7) } }
        }
        // The temperature stays, and the rest shares its place with the quotes.
        else -> Row(modifier, Arrangement.spacedBy(20.px)) {
            Card(Modifier.fillMaxHeight()) { Today(w, settings, now) }
            Flip(quotes.quote, Modifier.weight(1f).fillMaxHeight()) { quote ->
                Card(Modifier.fillMaxSize(), quotes::flip) { if (quote != null) QuoteFace(quote) else Forecast(w, settings, now, if (settings.compact) 10 else 6) }
            }
        }
    }
}

// ── Calendar ──────────────────────────────────────────────────

@Composable
fun EventRow(event: CalendarEvent, clock24: Boolean, over: Boolean, full: Boolean, px: Int) {
    val (fill, bar) = EVENT_COLORS[event.color] ?: EVENT_COLORS.getValue("blue")
    Column(
        Modifier.fillMaxWidth().alpha(if (over) 0.5f else 1f).clip(RoundedCornerShape(10.px))
            .drawBehind { drawRect(fill); drawRect(bar, size = Size(3 * density, size.height)) }
            .padding(start = 18.px, top = 8.px, end = 12.px, bottom = 8.px),
    ) {
        Words(event.title, px, weight = 600, lines = if (full) 3 else 2, leading = 1.3f)
        Sub(eventSpan(event, clock24) + if (full && event.loc.isNotEmpty()) " · ${event.loc}" else "", px * 86 / 100, lines = if (full) 1 else 2)
    }
}

@Composable
fun CalendarCard(modifier: Modifier, days: Loaded<List<CalendarDay>>, settings: TvSettings, now: LocalTime, onDay: (CalendarDay, Boolean) -> Unit) = Card(modifier) {
    val all = days.data ?: return@Card Waiting(days, "your calendar")
    Row(Modifier.fillMaxSize().padding(14.px), Arrangement.spacedBy(10.px)) {
        all.take(5).forEachIndexed { i, day ->
            val today = i == 0
            val shape = RoundedCornerShape(20.px)
            Column(
                Modifier.weight(if (today) 1.9f else 1f).fillMaxHeight().then(if (today) Modifier.background(LocalLook.current.chip, shape) else Modifier)
                    .press(shape) { onDay(day, today) }.padding(14.px).clipToBounds(),
                Arrangement.spacedBy(8.px),
            ) {
                Words(if (today) "Today" else day.dayName.take(3), 24, color = if (today) LocalLook.current.accent else LocalLook.current.sub, weight = 600)
                Words("${day.date}", 60, Modifier.padding(bottom = 6.px), family = Serif, leading = 0.9f)
                // On the card, what is still to come goes first: there may not be room for it all.
                val events = day.events.sortedBy { today && isOver(it, now) }
                if (events.isEmpty()) Sub("Free", 22)
                Events(events, settings.clock24, today, now)
            }
        }
    }
}

@Composable
private fun ColumnScope.Events(events: List<CalendarEvent>, clock24: Boolean, today: Boolean, now: LocalTime) {
    // Not scrolled, and pressing the day shows them all. A list draws only as many as there is room for.
    LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.px), userScrollEnabled = false) {
        items(events) { EventRow(it, clock24, today && isOver(it, now), today, if (today) 26 else 22) }
    }
}

// ── Tasks ─────────────────────────────────────────────────────

@Composable
fun TasksCard(modifier: Modifier, tasks: Loaded<List<Task>>, list: LazyListState, compact: Boolean, onToggle: (Task) -> Unit) = Card(modifier) {
    val all = tasks.data ?: return@Card Waiting(tasks, "your tasks")
    Column(Modifier.fillMaxSize().padding(horizontal = 14.px, vertical = 24.px)) {
        Row(Modifier.padding(start = 14.px, bottom = 12.px), Arrangement.spacedBy(10.px)) {
            Words("Tasks", 32, weight = 600)
            all.count { !it.done }.takeIf { it > 0 }?.let { Sub("$it", 32) }
        }
        if (all.isEmpty()) Waiting("Nothing to do.")
        LazyColumn(Modifier.weight(1f), list) {
            items(all, key = { it.id }) { task ->
                val color = TASK_COLORS[task.priority] ?: TASK_COLORS.getValue("normal")
                Row(
                    Modifier.fillMaxWidth().alpha(if (task.done) 0.55f else 1f).press(RoundedCornerShape(16.px)) { onToggle(task) }
                        .padding(horizontal = 14.px, vertical = if (compact) 9.px else 14.px),
                    Arrangement.spacedBy(16.px), Alignment.CenterVertically,
                ) {
                    Box(Modifier.size(34.px).then(if (task.done) Modifier.background(color, CircleShape) else Modifier.border(4.px, color, CircleShape)), Alignment.Center) {
                        if (task.done) Words("✓", 20, color = Color.White, weight = 700)
                    }
                    Words(task.title, 26, Modifier.weight(1f), struck = task.done)
                    Sub(task.due, 22)
                }
            }
        }
    }
}

// ── News ──────────────────────────────────────────────────────

/** Stories side by side. They move along by themselves until someone is among them. */
@Composable
fun NewsCard(modifier: Modifier, news: Loaded<List<NewsItem>>, pictures: Map<String, String?>, list: LazyListState, compact: Boolean, moving: Boolean, onOpen: (NewsItem) -> Unit) {
    val stories = news.data
    if (stories.isNullOrEmpty()) return Card(modifier) { if (stories == null) Waiting(news, "the news") else Waiting("No stories just now.") }
    var among by remember { mutableStateOf(false) }
    val across = if (compact) 3 else 2
    val stay by rememberUpdatedState(among || !moving)
    val owner = LocalLifecycleOwner.current
    LaunchedEffect(owner, across) {
        owner.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while (true) {
                delay(STORY_MILLIS)
                if (stay) continue
                if (list.canScrollForward) list.animateScrollToItem(list.firstVisibleItemIndex + across) else list.scrollToItem(0)
            }
        }
    }
    BoxWithConstraints(modifier) {
        val width = (maxWidth - 20.px * (across - 1)) / across
        LazyRow(Modifier.fillMaxSize().onFocusChanged { among = it.hasFocus }, list, horizontalArrangement = Arrangement.spacedBy(20.px)) {
            items(stories, key = { it.id }) { story ->
                Card(Modifier.width(width).fillMaxHeight(), { onOpen(story) }) {
                    Row(Modifier.fillMaxSize().padding(12.px), Arrangement.spacedBy(8.px), Alignment.CenterVertically) {
                        val picture = if (story.thumbnail == NewsItem.UNKNOWN) pictures[story.uuid] else story.thumbnail
                        // Takes no room until it is there, and none if it can't be had.
                        var broken by remember(picture) { mutableStateOf(false) }
                        if (picture != null && !broken) AsyncImage(picture, null, Modifier.width(290.px).fillMaxHeight().clip(RoundedCornerShape(18.px)), contentScale = ContentScale.Crop, onError = { broken = true })
                        Column(Modifier.weight(1f).padding(horizontal = 16.px), Arrangement.spacedBy(6.px)) {
                            Sub("${story.src} · ${story.time}", 22)
                            Words(story.title, 26, weight = 600, lines = 3)
                        }
                    }
                }
            }
        }
    }
}
