package com.dayataglance.tv

import kotlinx.serialization.Serializable
import java.time.Instant
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.roundToInt

// What the server sends, as client/src/types.ts has it.

@Serializable data class HourlyWeather(val h: Int, val f: Double, val cond: String, val pop: Double = 0.0)
@Serializable data class DayForecast(val day: String, val highF: Double, val lowF: Double, val cond: String)
/** [onset] and [ends] are ISO times. */
@Serializable data class WeatherAlert(val event: String, val severity: String, val onset: String? = null, val ends: String? = null)
@Serializable data class Weather(
    val nowF: Double, val highF: Double, val lowF: Double, val condition: String, val feelsLikeF: Double,
    val location: String, val hourly: List<HourlyWeather>, val threeDay: List<DayForecast>,
    /** Decimal hours. Null where the sun doesn't rise or set, or from an older server. */
    val sunrise: Double? = null, val sunset: Double? = null,
    /** The worst first. Null if they couldn't be loaded. */
    val alerts: List<WeatherAlert>? = emptyList(),
)
@Serializable data class CalendarEvent(val start: Double, val end: Double, val allDay: Boolean, val title: String, val loc: String = "", val color: String = "blue")
@Serializable data class CalendarDay(val dayName: String, val date: Int, val month: String, val events: List<CalendarEvent>)
@Serializable data class Task(val id: String, val title: String, val due: String = "", val priority: String = "normal", val done: Boolean = false)
@Serializable data class NewsItem(
    val id: Int, val src: String, val time: String, val title: String, val url: String? = null, val uuid: String = "",
    /** Null if it has none; [UNKNOWN] if the server doesn't know yet, and leaves it out. */
    val thumbnail: String? = UNKNOWN,
) {
    companion object { const val UNKNOWN = "?" }
}
@Serializable data class NewsDetails(val thumbnail: String? = null, val original_url: String? = null, val incipit: String? = null, val body: String? = null)
@Serializable data class NewsTopics(val topics: List<String>, val max: Int)
@Serializable data class GalleryItem(val id: String, val label: String, val css: String, val tint: String)
@Serializable data class Place(val name: String, val lat: Double, val lon: Double)
@Serializable data class Quote(val text: String, val author: String = "", val work: String = "", val source: String)
@Serializable data class QuoteSettings(val on: Boolean, /** Seconds between flips. */ val every: Int, val sources: List<String>)
@Serializable data class MyQuote(val text: String, val author: String = "")
@Serializable data class ReadwiseConnection(val connected: Boolean = false, val refused: Boolean = false)

/** The settings a user shares between browsers and TVs. The last two are absent from an older server. */
@Serializable data class SyncedSettings(val newsTopics: List<String>, val quotes: QuoteSettings? = null, val myQuotes: List<MyQuote>? = null)

/** This TV's own. */
@Serializable data class TvSettings(
    val compact: Boolean = false, val celsius: Boolean = false, val clock24: Boolean = false, val theme: String = "auto",
    val photoId: String = "alpine", val motion: Boolean = true, val awake: Boolean = true, val place: Place? = null,
)

/** The value after this one, round to the first. */
fun <T> List<T>.after(now: T): T = this[(indexOf(now) + 1) % size]

fun temperature(f: Double, celsius: Boolean): String = "${(if (celsius) (f - 32) * 5 / 9 else f).roundToInt()}°"

fun hourLabel(h: Int, clock24: Boolean): String =
    if (clock24) String.format(Locale.US, "%02d:00", h % 24) else "${(h % 12).let { if (it == 0) 12 else it }}${if (h % 24 >= 12) "pm" else "am"}"

/** Decimal hours as a clock time: 14.5 is "2:30 PM". */
fun eventTime(hours: Double, clock24: Boolean): String {
    val minutes = (hours * 60).roundToInt()
    val h = minutes / 60 % 24
    return if (clock24) String.format(Locale.US, "%02d:%02d", h, minutes % 60)
    else String.format(Locale.US, "%d:%02d %s", (h % 12).let { if (it == 0) 12 else it }, minutes % 60, if (h >= 12) "PM" else "AM")
}

fun eventSpan(e: CalendarEvent, clock24: Boolean): String = if (e.allDay) "All day" else "${eventTime(e.start, clock24)} – ${eventTime(e.end, clock24)}"

private fun local(iso: String, zone: ZoneId): LocalDateTime = LocalDateTime.ofInstant(Instant.parse(iso), zone)

/** The alerts that are not over yet. What is shown may have been loaded a while ago. */
fun activeAlerts(w: Weather?, now: LocalDateTime, zone: ZoneId = ZoneId.systemDefault()): List<WeatherAlert> =
    w?.alerts.orEmpty().filter { it.ends == null || local(it.ends, zone) > now }

private val WEEKDAY = DateTimeFormatter.ofPattern("EEE", Locale.US)
private val MONTH_DAY = DateTimeFormatter.ofPattern("MMM d", Locale.US)

/** "Flood Warning until 10:00 PM", or from when if it has yet to start. */
fun alertText(a: WeatherAlert, now: LocalDateTime, clock24: Boolean, zone: ZoneId = ZoneId.systemDefault()): String {
    // With the day unless that is today, and as a date from about a week on.
    fun moment(at: LocalDateTime): String {
        val time = eventTime(at.hour + at.minute / 60.0, clock24)
        return when {
            at.toLocalDate() == now.toLocalDate() -> time
            at < now.plusDays(6) -> "${WEEKDAY.format(at)} $time"
            else -> MONTH_DAY.format(at)
        }
    }
    val onset = a.onset?.let { local(it, zone) }
    return if (onset != null && onset > now) "${a.event} from ${moment(onset)}" else a.event + a.ends?.let { " until ${moment(local(it, zone))}" }.orEmpty()
}

/** "Sunset 4:43 PM" or "Sunrise 7:20 AM", whichever comes next. Null where the sun does neither. */
fun nextSun(w: Weather, now: LocalTime, clock24: Boolean): String? {
    if (w.sunrise == null || w.sunset == null) return null
    fun until(h: Double) = (h - now.hour - now.minute / 60.0 + 24) % 24
    return if (until(w.sunrise) < until(w.sunset)) "Sunrise ${eventTime(w.sunrise, clock24)}" else "Sunset ${eventTime(w.sunset, clock24)}"
}

/** Today's events that are over, by the clock on the wall. */
fun isOver(e: CalendarEvent, now: LocalTime): Boolean = !e.allDay && e.end <= now.hour + now.minute / 60.0

/** What is still to do, most pressing first; then what is done. */
fun inOrder(tasks: List<Task>): List<Task> =
    tasks.sortedWith(compareBy({ it.done }, { when (it.priority) { "overdue" -> 0; "important" -> 1; else -> 2 } }))

/** With [topic] added or taken away. Unchanged if that would leave none or more than [max]. */
fun toggleTopic(chosen: List<String>, topic: String, max: Int): List<String> = when {
    topic !in chosen -> if (chosen.size < max) chosen + topic else chosen
    chosen.size > 1 -> chosen - topic
    else -> chosen
}

fun topicLabel(topic: String): String = when (topic) {
    "tv" -> "TV"
    "arts-design" -> "Arts & design"
    else -> topic.replaceFirstChar { it.uppercase() }
}

val SOURCE_NAMES = mapOf("famous" to "Famous quotes", "zenquotes" to "ZenQuotes", "readwise" to "Readwise", "mine" to "My quotes")
val FLIP_TIMES = listOf(30 to "30 seconds", 60 to "Minute", 300 to "5 minutes")

fun QuoteSettings.toggled(source: String) = copy(sources = if (source in sources) sources - source else sources + source)

/** In quotation marks, unless it brings its own. */
fun quoted(text: String): String = if (text.firstOrNull() in listOf('"', '“', '«')) text else "“$text”"

/** What the panel shows: the weather while [quote] is null. */
data class Side(val quote: Quote? = null, val next: Int = 0) {
    /** The other side. Quotes come in turn, and with none to show the weather stays. */
    fun turned(batch: List<Quote>): Side = if (quote != null || batch.isEmpty()) copy(quote = null) else Side(batch[next % batch.size], next + 1)
}

/** What a typed address may mean, in the order to try. */
fun serverCandidates(typed: String): List<String> {
    val address = typed.trim().trimEnd('/')
    if (address.isEmpty() || address.any { it.isWhitespace() }) return emptyList()
    return if (Regex("^https?://", RegexOption.IGNORE_CASE).containsMatchIn(address)) listOf(address) else listOf("https://$address", "http://$address")
}
