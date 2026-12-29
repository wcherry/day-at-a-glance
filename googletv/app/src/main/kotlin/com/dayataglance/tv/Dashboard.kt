package com.dayataglance.tv

import android.util.Log
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private const val IDLE_MILLIS = 45_000L
private val ARROWS = setOf(Key.DirectionUp, Key.DirectionDown, Key.DirectionLeft, Key.DirectionRight, Key.DirectionCenter, Key.Enter)

/** What can be on screen over the dashboard. Each is left by Back, to the one under it. */
sealed interface Screen {
    data class Day(val day: CalendarDay, val today: Boolean) : Screen
    data class Story(val story: NewsItem) : Screen
    data object Settings : Screen
    data object Where : Screen
    data object Topics : Screen
    data object QuoteChoices : Screen
}

/** [dream]: as the screensaver, where there is nothing to press. */
@Composable
fun Dashboard(graph: TvGraph, account: Account, dream: Boolean = false) {
    val settings by graph.settings.collectAsState()
    val now = rememberNow()
    val today = now.toLocalDate()
    val place = settings.place
    val stack = remember { mutableStateListOf<Screen>() }

    val calendar = rememberLoaded(today) { account.calendar() }
    val tasks = rememberLoaded(today) { account.tasks() }
    val synced = rememberSynced(graph, account)
    val topics = synced.settings?.newsTopics
    // Once the user's topics are known, or can't be, when the server's own will do.
    val news = rememberLoaded(topics, if (synced.ready) suspend { account.news(topics) } else null)
    val pictures = rememberPictures(account, news.data)
    val gallery = rememberLoaded(Unit) { account.gallery() }.data.orEmpty()
    val weather = rememberLoaded(place, place?.let { suspend { account.weather(it) } })
    val alerts = if (place == null) emptyList() else activeAlerts(weather.data, now)
    val quotes = rememberQuotes(account, synced.settings)

    if (!dream) {
        val view = LocalView.current
        DisposableEffect(settings.awake) {
            view.keepScreenOn = settings.awake
            onDispose { view.keepScreenOn = false }
        }
    }

    // With nothing pressed for a while, the highlight goes and lists return to their start: this is
    // mostly looked at. The focus then rests where it can't be seen, and any arrow brings it back.
    val rest = remember { FocusRequester() }
    val first = remember { FocusRequester() }
    var resting by remember { mutableStateOf(true) }
    var used by remember { mutableIntStateOf(0) }
    val taskList = rememberLazyListState()
    val newsList = rememberLazyListState()
    LaunchedEffect(used, stack.size) {
        if (dream) return@LaunchedEffect
        if (used > 0) delay(IDLE_MILLIS)
        if (stack.isNotEmpty()) return@LaunchedEffect
        resting = true
        withFrameNanos { }
        runCatching { rest.requestFocus() }
        launch { taskList.animateScrollToItem(0) }
        newsList.animateScrollToItem(0)
    }

    fun toggle(task: Task) {
        fun mark(done: Boolean) = tasks.set { all -> all.map { if (it.id == task.id) it.copy(done = done) else it } }
        mark(!task.done)
        graph.scope.launch { try { account.setDone(task, !task.done) } catch (e: Exception) { Log.w("Dashboard", "task: $e"); mark(task.done) } }
    }

    val look = lookFor(now.hour, settings.theme)
    val density = LocalDensity.current
    CompositionLocalProvider(LocalLook provides look) {
        Box(Modifier.fillMaxSize().onPreviewKeyEvent { if (it.type == KeyEventType.KeyDown) used++; false }) {
            Backdrop(gallery.firstOrNull { it.id == settings.photoId }, look, settings.motion)
            Box(
                Modifier.size(1.dp).focusRequester(rest).onFocusChanged { if (!it.isFocused) resting = false }
                    .onPreviewKeyEvent { e -> (e.key in ARROWS).also { if (it && e.type == KeyEventType.KeyDown) first.requestFocus() } }
                    .focusProperties { canFocus = resting }.focusable(),
            )
            // Compact: everything smaller, which makes the screen bigger, and the room goes to the calendar, tasks and news.
            CompositionLocalProvider(LocalDensity provides Density(density.density * if (settings.compact) 0.8f else 1f, 1f)) {
                val compact = settings.compact
                Column(Modifier.fillMaxSize().padding(horizontal = if (compact) 100.px else 80.px, vertical = if (compact) 60.px else 48.px), Arrangement.spacedBy(20.px)) {
                    Row(Modifier.fillMaxWidth().height(if (compact) 244.px else 270.px), Arrangement.spacedBy(20.px)) {
                        ClockCard(Modifier.weight(if (compact) 3f else 4f).fillMaxHeight(), now, settings, calendar.failed && tasks.failed, Modifier.focusRequester(first), if (dream) null else ({ stack += Screen.Settings }))
                        WeatherCard(Modifier.weight(if (compact) 9f else 8f).fillMaxHeight(), weather, quotes, settings, now, if (dream) null else ({ stack += Screen.Where }))
                    }
                    if (alerts.isNotEmpty()) Alerts(Modifier.fillMaxWidth().height(56.px), alerts, settings, now)
                    Row(Modifier.fillMaxWidth().weight(1f), Arrangement.spacedBy(20.px)) {
                        CalendarCard(Modifier.weight(8f).fillMaxHeight(), calendar, settings, now.toLocalTime()) { day, isToday -> stack += Screen.Day(day, isToday) }
                        TasksCard(Modifier.weight(4f).fillMaxHeight(), tasks, taskList, compact, ::toggle)
                    }
                    NewsCard(Modifier.fillMaxWidth().height(if (compact) 210.px else 190.px), news, pictures, newsList, compact, stack.isEmpty()) { stack += Screen.Story(it) }
                }
            }
        }
        for (screen in stack.toList()) {
            val back: () -> Unit = { stack.remove(screen) }
            when (screen) {
                is Screen.Day -> DaySheet(screen.day, screen.today, settings.clock24, now.toLocalTime(), back)
                is Screen.Story -> StorySheet(account, screen.story, back)
                Screen.Settings -> SettingsSheet(graph, account, settings, synced, gallery, { stack += it }, back)
                Screen.Where -> PlaceSheet(account, { place -> graph.change { it.copy(place = place) }; back() }, back)
                Screen.Topics -> TopicsSheet(account, synced, back)
                Screen.QuoteChoices -> QuotesSheet(account, synced, back)
            }
        }
    }
}
