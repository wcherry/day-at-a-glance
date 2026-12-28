package com.dayataglance.tv

import android.os.SystemClock
import android.util.Log
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.time.LocalDateTime

private const val FRESH_MILLIS = 10 * 60_000L
private const val LOOK_MILLIS = 60_000L

/** Runs only while it can be seen, and again each time it comes back. */
@Composable
private fun WhileSeen(vararg keys: Any?, block: suspend CoroutineScope.() -> Unit) {
    val owner = LocalLifecycleOwner.current
    LaunchedEffect(owner, *keys) { owner.repeatOnLifecycle(Lifecycle.State.STARTED, block) }
}

/** The time, told on the minute. */
@Composable
fun rememberNow(): LocalDateTime {
    var now by remember { mutableStateOf(LocalDateTime.now()) }
    WhileSeen {
        while (true) {
            now = LocalDateTime.now()
            delay(60_000 - System.currentTimeMillis() % 60_000 + 20)
        }
    }
    return now
}

@Stable
class Loaded<T> {
    var data by mutableStateOf<T?>(null)
        private set
    var failed by mutableStateOf(false)
        private set
    internal var goodAt = 0L
    internal var key: Any? = null
    internal var nudge by mutableIntStateOf(0)
    private var version = 0

    fun reload() { nudge++; goodAt = 0 }

    /** Changes what is shown, and lets no answer already on its way undo it. */
    fun set(change: (T) -> T) { version++; data = data?.let(change) }

    internal suspend fun load(from: suspend () -> T) {
        val mine = version
        try {
            val value = from()
            if (mine == version) data = value
            goodAt = SystemClock.elapsedRealtime()
            failed = false
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w("Dashboard", "load: $e")
            failed = true
        }
    }
}

/**
 * Loaded now, every ten minutes, when the TV comes back to it, and when [key] changes. A failure leaves
 * what was there and is tried again in a minute.
 */
@Composable
fun <T> rememberLoaded(key: Any?, load: (suspend () -> T)?): Loaded<T> {
    val loaded = remember { Loaded<T>() }
    WhileSeen(key, loaded.nudge, load != null) {
        if (load == null) return@WhileSeen
        if (loaded.key != key) { loaded.key = key; loaded.goodAt = 0 }
        while (true) {
            if (loaded.goodAt == 0L || SystemClock.elapsedRealtime() - loaded.goodAt >= FRESH_MILLIS) loaded.load(load)
            delay(LOOK_MILLIS)
        }
    }
    return loaded
}

/** The settings a user shares between browsers and TVs. Looked at each minute, for changes made elsewhere. */
@Stable
class Synced(private val account: Account, private val scope: CoroutineScope) {
    /** Null until they have been loaded once. */
    var settings by mutableStateOf<SyncedSettings?>(null)
        private set
    /** Loaded, or the first try failed: no longer worth waiting for. */
    var ready by mutableStateOf(false)
        private set
    var error by mutableStateOf<String?>(null)
        private set
    // An answer asked for before a change was made must not undo it.
    private var version = 0
    private var saving = 0
    private val queue = Mutex()

    suspend fun load() {
        if (saving > 0) return
        val mine = version
        try {
            val loaded = account.settings()
            if (mine == version) settings = loaded
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w("Dashboard", "settings: $e")
        }
        if (mine == version) ready = true
    }

    private fun change(part: (SyncedSettings) -> SyncedSettings, save: suspend () -> Unit) {
        version++
        saving++
        error = null
        settings = settings?.let(part)
        scope.launch {
            // One at a time and in order, so the last choice made is the last one saved.
            try {
                queue.withLock { save() }
            } catch (e: Exception) {
                Log.w("Dashboard", "settings not saved: $e")
                error = "Couldn’t save that. Try again in a moment."
            }
            // What was saved, or on a failure what still is.
            if (--saving == 0) load()
        }
    }

    fun setTopics(topics: List<String>) = change({ it.copy(newsTopics = topics) }) { account.saveTopics(topics) }
    fun setQuotes(quotes: QuoteSettings) = change({ it.copy(quotes = quotes) }) { account.saveQuotes(quotes) }
}

@Composable
fun rememberSynced(graph: TvGraph, account: Account): Synced {
    val synced = remember(account) { Synced(account, graph.scope) }
    WhileSeen(synced) { while (true) { synced.load(); delay(LOOK_MILLIS) } }
    return synced
}

@Stable
class Quotes {
    internal var batch by mutableStateOf<List<Quote>>(emptyList())
    internal var side by mutableStateOf(Side())
    /** Whether there is anything to turn to. */
    val ready get() = batch.isNotEmpty()
    val quote get() = side.quote
    val turn get() = side.next
    fun flip() { side = side.turned(batch) }
}

/** The side to show now, turned every so often and by hand. A quote stays as it is until it is turned away. */
@Composable
fun rememberQuotes(account: Account, settings: SyncedSettings?): Quotes {
    val quotes = remember(account) { Quotes() }
    val chosen = settings?.quotes?.takeIf { it.on && it.sources.isNotEmpty() }
    WhileSeen(account, chosen?.sources, settings?.myQuotes.takeIf { chosen != null && "mine" in chosen.sources }) {
        if (chosen == null) { quotes.batch = emptyList(); quotes.side = Side(null, quotes.side.next); return@WhileSeen }
        while (true) {
            val good = try { quotes.batch = account.quotes(); quotes.ready } catch (e: CancellationException) { throw e } catch (e: Exception) { Log.w("Dashboard", "quotes: $e"); false }
            delay(if (good) FRESH_MILLIS else LOOK_MILLIS)
        }
    }
    // Starts over with each turn, so one made by hand is given its full time.
    WhileSeen(quotes.ready, chosen?.every, quotes.side) {
        if (!quotes.ready || chosen == null) return@WhileSeen
        delay(chosen.every * 1000L)
        quotes.flip()
    }
    return quotes
}

/**
 * The stories with their pictures, as they are found. The news service gives a picture only with a
 * story's details, so those the server has not seen are asked for here, one at a time.
 */
@Composable
fun rememberPictures(account: Account, stories: List<NewsItem>?): Map<String, String?> {
    val found = remember(account) { mutableStateMapOf<String, String?>() }
    WhileSeen(account, stories) {
        // Only for stories still listed: a dashboard is left on for weeks.
        found.keys.retainAll(stories?.map { it.uuid }?.toSet() ?: return@WhileSeen)
        for (story in stories) {
            if (story.uuid.isEmpty() || story.thumbnail != NewsItem.UNKNOWN || story.uuid in found) continue
            try { found[story.uuid] = account.newsDetails(story.uuid).thumbnail } catch (e: CancellationException) { throw e } catch (e: Exception) { /* It does without. */ }
        }
    }
    return found
}
