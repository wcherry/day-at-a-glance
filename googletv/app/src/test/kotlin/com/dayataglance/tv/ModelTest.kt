package com.dayataglance.tv

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalTime

class ModelTest {
    private fun event(end: Double = 10.0, allDay: Boolean = false) = CalendarEvent(9.0, end, allDay, "")

    @Test fun `tells times either way`() {
        assertEquals(listOf("12:00 AM", "9:15 AM", "12:00 PM", "2:30 PM", "12:00 AM"), listOf(0.0, 9.25, 12.0, 14.5, 24.0).map { eventTime(it, false) })
        assertEquals(listOf("00:00", "09:15", "23:45"), listOf(0.0, 9.25, 23.75).map { eventTime(it, true) })
        assertEquals(listOf("12am", "9am", "12pm", "11pm"), listOf(0, 9, 12, 23).map { hourLabel(it, false) })
        assertEquals("All day", eventSpan(event(allDay = true), false))
    }

    @Test fun `knows what is over`() {
        val now = LocalTime.of(10, 0)
        assertTrue(isOver(event(), now))
        assertFalse(isOver(event(10.5), now))
        assertFalse(isOver(event(0.0, allDay = true), now))
    }

    @Test fun `puts pressing tasks first and done ones last`() {
        val tasks = listOf(Task("a", "a"), Task("b", "b", priority = "overdue", done = true), Task("c", "c", priority = "overdue"), Task("d", "d", priority = "important"))
        assertEquals(listOf("c", "d", "a", "b"), inOrder(tasks).map { it.id })
    }

    @Test fun `keeps between one topic and the most allowed`() {
        assertEquals(listOf("a", "b"), toggleTopic(listOf("a"), "b", 2))
        assertEquals(listOf("b"), toggleTopic(listOf("a", "b"), "a", 2))
        assertEquals(listOf("a", "b"), toggleTopic(listOf("a", "b"), "c", 2))
        assertEquals(listOf("a"), toggleTopic(listOf("a"), "a", 2))
    }

    @Test fun `shows the weather between quotes, which come in turn`() {
        val batch = listOf(Quote("a", source = "mine"), Quote("b", source = "mine"))
        val seen = generateSequence(Side()) { it.turned(batch) }.drop(1).take(6).map { it.quote?.text }.toList()
        assertEquals(listOf("a", null, "b", null, "a", null), seen)
        assertNull(Side(null, 3).turned(emptyList()).quote)
    }

    @Test fun `reads a typed address`() {
        assertEquals(listOf("https://home.example.com", "http://home.example.com"), serverCandidates(" home.example.com/ "))
        assertEquals(listOf("http://192.168.1.5:3000"), serverCandidates("http://192.168.1.5:3000"))
        assertEquals(emptyList<String>(), serverCandidates("not an address"))
        assertEquals(emptyList<String>(), serverCandidates("  "))
    }

    @Test fun `tells a story without a picture from one not looked up yet`() {
        fun read(more: String) = json.decodeFromString<NewsItem>("""{"id":1,"src":"s","time":"1h","title":"t","category":"c"$more}""").thumbnail
        assertEquals(NewsItem.UNKNOWN, read(""))
        assertNull(read(""","thumbnail":null"""))
    }

    @Test fun `reads the gallery's gradients`() {
        val g = parseGradient("linear-gradient(135deg, #ffecd2 0%, #fcb69f 25%, #c2e9fb 100%)")!!
        assertEquals(135f, g.degrees)
        assertEquals(listOf(0f, 0.25f, 1f), g.stops.map { it.first })
        assertEquals(0xFFFFECD2.toInt(), g.stops[0].second)
        assertNull(parseGradient("url(photo.jpg)"))
    }
}
