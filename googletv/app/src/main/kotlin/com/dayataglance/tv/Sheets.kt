package com.dayataglance.tv

import android.graphics.Bitmap
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.animateScrollBy
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import coil3.compose.AsyncImage
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import java.time.LocalTime

/** Over the dashboard, in a window of its own: what is behind is out of reach, and has its focus back when this closes. */
@Composable
fun Sheet(onClose: () -> Unit, content: @Composable ColumnScope.() -> Unit) =
    Dialog(onClose, DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
        val window = (LocalView.current.parent as? DialogWindowProvider)?.window
        LaunchedEffect(window) { window?.setDimAmount(0f) }
        Box(Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.6f)), Alignment.Center) {
            Column(
                Modifier.width(1400.px).heightIn(max = 960.px).background(LocalLook.current.panel, RoundedCornerShape(36.px)).padding(horizontal = 64.px, vertical = 48.px),
                Arrangement.spacedBy(18.px), content = content,
            )
        }
    }

@Composable private fun Title(text: String, lines: Int = 1) = Words(text, 48, weight = 600, lines = lines, leading = 1.2f)

@Composable
private fun Choice(name: String, value: String, modifier: Modifier = Modifier, onClick: () -> Unit) = Row(
    modifier.fillMaxWidth().press(RoundedCornerShape(18.px), onClick).padding(horizontal = 24.px, vertical = 8.px),
    Arrangement.spacedBy(32.px),
) {
    Words(name, 32)
    Box(Modifier.weight(1f), Alignment.CenterEnd) { Sub(value, 32) }
}

/** Something to read. Up and down scroll it; Back or OK closes it. */
@Composable
private fun Reader(title: String, sub: String, onClose: () -> Unit, aside: @Composable () -> Unit = {}, content: @Composable ColumnScope.() -> Unit) = Sheet(onClose) {
    val scroll = rememberScrollState()
    val scope = rememberCoroutineScope()
    Column(
        Modifier.focusFirst().onKeyEvent { e ->
            when (e.key) {
                Key.DirectionUp, Key.DirectionDown -> if (e.type == KeyEventType.KeyDown) scope.launch { scroll.animateScrollBy(if (e.key == Key.DirectionUp) -300f else 300f) }
                // On the way up, or the same press would go on to open what is under this.
                Key.DirectionCenter, Key.Enter -> if (e.type == KeyEventType.KeyUp && e.nativeKeyEvent.flags and android.view.KeyEvent.FLAG_CANCELED == 0) onClose()
                else -> return@onKeyEvent false
            }
            true
        }.focusable(),
        Arrangement.spacedBy(18.px),
    ) {
        Sub(sub, 32)
        Title(title, 3)
        Row(Modifier.weight(1f, fill = false), Arrangement.spacedBy(56.px)) {
            Column(Modifier.weight(1f).verticalScroll(scroll), Arrangement.spacedBy(14.px), content = content)
            aside()
        }
    }
}

@Composable
fun DaySheet(day: CalendarDay, today: Boolean, clock24: Boolean, now: LocalTime, onClose: () -> Unit) =
    Reader("${day.dayName}, ${day.month} ${day.date}", if (today) "Today" else "Schedule", onClose) {
        if (day.events.isEmpty()) Words("Nothing planned.", 32)
        day.events.forEach { EventRow(it, clock24, today && isOver(it, now), true, 32) }
    }

@Composable
fun StorySheet(account: Account, story: NewsItem, onClose: () -> Unit) {
    var loading by remember { mutableStateOf(story.uuid.isNotEmpty()) }
    val details by produceState<NewsDetails?>(null) {
        if (loading) try { value = account.newsDetails(story.uuid) } catch (e: CancellationException) { throw e } catch (e: Exception) { /* Said below. */ }
        loading = false
    }
    val url = details?.original_url ?: story.url
    Reader(story.title, "${story.src} · ${story.time}", onClose, aside = {
        if (!url.isNullOrEmpty()) Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.px)) {
            QrCode(url, 260.px)
            Sub("Read it on your phone", 24)
        }
    }) {
        (details?.thumbnail ?: story.thumbnail.takeIf { it != NewsItem.UNKNOWN })?.let {
            AsyncImage(it, null, Modifier.heightIn(max = 420.px).clip(RoundedCornerShape(20.px)), contentScale = ContentScale.Fit)
        }
        if (loading) Sub("Loading…", 32) else Words(details?.body ?: details?.incipit ?: "No preview available.", 32, lines = Int.MAX_VALUE, leading = 1.55f)
    }
}

@Composable
fun QrCode(text: String, size: Dp) {
    val code = remember(text) {
        val m = QRCodeWriter().encode(text, BarcodeFormat.QR_CODE, 0, 0, mapOf(EncodeHintType.MARGIN to 2))
        Bitmap.createBitmap(IntArray(m.width * m.height) { i -> if (m[i % m.width, i / m.width]) 0xFF000000.toInt() else 0xFFFFFFFF.toInt() }, m.width, m.height, Bitmap.Config.ARGB_8888).asImageBitmap()
    }
    // One pixel to a square, enlarged without blurring.
    Image(code, "Code to scan", Modifier.size(size).clip(RoundedCornerShape(12.px)), filterQuality = FilterQuality.None)
}

@Composable
fun PlaceSheet(account: Account, onDone: (Place) -> Unit, onClose: () -> Unit) = Sheet(onClose) {
    var text by remember { mutableStateOf("") }
    var found by remember { mutableStateOf<List<Place>>(emptyList()) }
    var status by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val search = {
        if (text.trim().length >= 2) {
            found = emptyList()
            status = "Looking…"
            scope.launch {
                try {
                    found = account.places(text.trim())
                    status = if (found.isEmpty()) "No US city by that name." else ""
                } catch (e: CancellationException) { throw e } catch (e: Exception) { status = "Couldn’t look that up. Try again in a moment." }
            }
        }
    }
    Title("Weather for which city?")
    Sub("In the US. Add the state to narrow it down: “Portland, ME”.", 32)
    Row(horizontalArrangement = Arrangement.spacedBy(24.px), verticalAlignment = Alignment.CenterVertically) {
        Entry(text, { text = it }, "City", Modifier.width(800.px).focusFirst(), search)
        Pill("Search") { search() }
    }
    if (status.isNotEmpty()) Sub(status, 32)
    Column { found.forEachIndexed { i, p -> Choice(p.name, "", if (i == 0) Modifier.focusFirst() else Modifier) { onDone(p) } } }
}

/** The user's topics, on this TV and wherever else they are signed in. */
@Composable
fun TopicsSheet(account: Account, synced: Synced, onClose: () -> Unit) = Sheet(onClose) {
    val available = rememberLoaded(Unit) { account.newsTopics() }
    val topics = available.data
    val chosen = synced.settings?.newsTopics
    Title("News topics")
    if (topics == null || chosen == null) {
        val failed = if (chosen != null) available.failed else synced.ready
        Sub(if (failed) "Couldn’t load your topics. Trying again…" else "Loading…", 32, Modifier.focusFirst().focusable())
    } else {
        Sub(synced.error ?: "${chosen.joinToString { topicLabel(it) }}. Choose up to ${topics.max}, shared with your phone and computer.", 32, lines = 3)
        LazyColumn(Modifier.weight(1f, fill = false)) {
            itemsIndexed(topics.topics, key = { _, it -> it }) { i, topic ->
                Choice(topicLabel(topic), if (topic in chosen) "✓" else "", if (i == 0) Modifier.focusFirst() else Modifier) {
                    val next = toggleTopic(chosen, topic, topics.max)
                    if (next != chosen) synced.setTopics(next)
                }
            }
        }
    }
}

/** Also the user's own. Readwise is connected in the web app, where a token can be pasted. */
@Composable
fun QuotesSheet(account: Account, synced: Synced, onClose: () -> Unit) = Sheet(onClose) {
    val readwise = rememberLoaded(Unit) { account.readwise() }.data
    val quotes = synced.settings?.quotes
    Title("Quotes")
    if (quotes == null) {
        Sub(if (!synced.ready) "Loading…" else if (synced.settings != null) "Your server needs an update to show quotes." else "Couldn’t load your quote settings. Trying again…", 32, Modifier.focusFirst().focusable())
        return@Sheet
    }
    Sub(synced.error ?: "Shown in turn with the forecast. Shared with your phone and computer.", 32, lines = 2)
    Column {
        Choice("Show quotes", if (quotes.on) "On" else "Off", Modifier.focusFirst()) { synced.setQuotes(quotes.copy(on = !quotes.on)) }
        if (quotes.on) {
            Choice("Flip every", FLIP_TIMES.toMap()[quotes.every].orEmpty()) { synced.setQuotes(quotes.copy(every = FLIP_TIMES.map { it.first }.after(quotes.every))) }
            val sources = listOfNotNull("famous", "zenquotes", "readwise".takeIf { readwise?.connected == true && !readwise.refused }, "mine".takeIf { !synced.settings?.myQuotes.isNullOrEmpty() })
            sources.forEach { Choice(SOURCE_NAMES.getValue(it), if (it in quotes.sources) "✓" else "") { synced.setQuotes(quotes.toggled(it)) } }
        }
    }
    if (quotes.on) Sub(if (readwise?.refused == true) "Your Readwise token no longer works. Replace it in the web app’s settings." else "Connect Readwise and add your own quotes in the web app’s settings.", 28, lines = 2)
}

private val THEMES = linkedMapOf("auto" to "By time of day", "morning" to "Morning", "day" to "Day", "evening" to "Evening", "night" to "Night")

@Composable
fun SettingsSheet(graph: TvGraph, account: Account, settings: TvSettings, synced: Synced, gallery: List<GalleryItem>, onOpen: (Screen) -> Unit, onClose: () -> Unit) {
    var asking by remember { mutableStateOf(false) }
    if (asking) return Sheet({ asking = false }) {
        Title("Remove this TV?")
        Words("It will be signed out. To use it again you’ll need to scan its code.", 32, lines = 2)
        Row(Modifier.padding(top = 12.px), Arrangement.spacedBy(24.px)) {
            Pill("Keep", Modifier.focusFirst()) { asking = false }
            Pill("Remove") { graph.remove() }
        }
    }
    val quotes = synced.settings?.quotes
    val now = lookFor(LocalTime.now().hour, "auto").name
    fun onOff(on: Boolean) = if (on) "On" else "Off"
    Sheet(onClose) {
        Title("Settings")
        Column(Modifier.weight(1f, fill = false).verticalScroll(rememberScrollState())) {
            Choice("Weather location", settings.place?.name ?: "Not set", Modifier.focusFirst()) { onOpen(Screen.Where) }
            Choice("News topics", synced.settings?.newsTopics?.joinToString { topicLabel(it) }.orEmpty()) { onOpen(Screen.Topics) }
            Choice("Quotes", if (quotes == null) "" else if (!quotes.on) "Off" else quotes.sources.joinToString { SOURCE_NAMES[it] ?: it }.ifEmpty { "No sources chosen" }) { onOpen(Screen.QuoteChoices) }
            Choice("Size", if (settings.compact) "Compact" else "Standard") { graph.change { it.copy(compact = !it.compact) } }
            Choice("Temperature", if (settings.celsius) "°C" else "°F") { graph.change { it.copy(celsius = !it.celsius) } }
            Choice("Clock", if (settings.clock24) "24-hour" else "12-hour") { graph.change { it.copy(clock24 = !it.clock24) } }
            Choice("Colors", if (settings.theme == "auto") "By time of day (now ${THEMES[now]})" else THEMES[settings.theme].orEmpty()) { graph.change { it.copy(theme = THEMES.keys.toList().after(it.theme)) } }
            Choice("Background", gallery.firstOrNull { it.id == settings.photoId }?.label ?: "—") { if (gallery.isNotEmpty()) graph.change { it.copy(photoId = gallery.map { g -> g.id }.after(it.photoId)) } }
            Choice("Moving background", onOff(settings.motion)) { graph.change { it.copy(motion = !it.motion) } }
            Choice("Keep the screen on", onOff(settings.awake)) { graph.change { it.copy(awake = !it.awake) } }
            Choice("Remove this TV", account.email) { asking = true }
        }
        Sub("Day at a Glance for Google TV ${BuildConfig.VERSION_NAME}", 24)
    }
}
