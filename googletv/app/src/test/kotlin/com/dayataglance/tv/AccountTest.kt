package com.dayataglance.tv

import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.runBlocking
import okhttp3.OkHttpClient
import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.RecordedRequest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.concurrent.atomic.AtomicInteger

class AccountTest {
    private val server = MockWebServer()
    private val store = object : SavedStore {
        var saved: Saved? = null
        override fun load() = saved
        override fun save(saved: Saved) { this.saved = saved }
        override fun clear() { saved = null }
    }
    private val refreshes = AtomicInteger()
    private var refresh = { MockResponse().setBody("""{"token":"new","refresh_token":"r2"}""") }
    private var ended = 0

    private fun account(): Account {
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse = when {
                request.path == "/api/auth/refresh" -> { refreshes.incrementAndGet(); refresh() }
                request.path == "/api/auth/logout" -> MockResponse().setResponseCode(204)
                request.getHeader("Authorization") != "Bearer new" -> MockResponse().setResponseCode(401)
                else -> MockResponse().setBody("[]")
            }
        }
        return Account(OkHttpClient(), server.url("/").toString().trimEnd('/'), Session("old", "r1", "me@example.com")).also {
            it.onEnded = { ended++ }
            runBlocking { it.keep(store) }
        }
    }
    @After fun stop() = server.shutdown()

    @Test fun `refreshes once for many requests, and saves the new session`() = runBlocking {
        val account = account()
        List(5) { async { account.gallery() } }.awaitAll()
        assertEquals(1, refreshes.get())
        assertEquals(Session("new", "r2", "me@example.com"), store.saved?.session)
    }

    @Test fun `forgets a session the server has ended`() = runBlocking {
        val account = account()
        refresh = { MockResponse().setResponseCode(401) }
        assertTrue(runCatching { account.gallery() }.exceptionOrNull() is SessionEnded)
        assertNull(store.saved)
        assertEquals(1, ended)
    }

    @Test fun `keeps the session through an outage`() = runBlocking {
        val account = account()
        refresh = { MockResponse().setResponseCode(502) }
        assertTrue(runCatching { account.gallery() }.exceptionOrNull() is HttpException)
        assertEquals("r1", store.saved?.session?.refresh_token)
        assertEquals(0, ended)
    }

    @Test fun `leaves nothing behind when removed`() = runBlocking {
        val account = account()
        account.leave()
        assertNull(store.saved)
        assertEquals("""{"refresh_token":"r1"}""", server.takeRequest().body.readUtf8())
        assertTrue(runCatching { account.gallery() }.exceptionOrNull() is SessionEnded)
    }
}
