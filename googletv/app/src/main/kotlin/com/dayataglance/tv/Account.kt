package com.dayataglance.tv

import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.Call
import okhttp3.Callback
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import java.io.IOException
import java.time.ZoneId
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

val json = Json { ignoreUnknownKeys = true; explicitNulls = false; encodeDefaults = true }
private val JSON_TYPE = "application/json".toMediaType()

class Answer(val code: Int, val body: String) { val ok get() = code in 200..299 }
class HttpException(val code: Int, path: String) : IOException("$path answered $code")
class SessionEnded : IOException("The session has ended")

/** [path] is below the server's address, which can have a path of its own. */
fun address(server: String, path: String, query: Map<String, String> = emptyMap()): HttpUrl {
    val url = "$server$path".toHttpUrlOrNull() ?: throw IOException("Not an address: $server")
    return url.newBuilder().apply { query.forEach { (k, v) -> addQueryParameter(k, v) } }.build()
}

suspend fun OkHttpClient.send(url: HttpUrl, method: String = "GET", body: JsonElement? = null, token: String? = null): Answer {
    val request = Request.Builder().url(url).method(method, (body?.toString() ?: "".takeIf { method in listOf("POST", "PATCH", "PUT") })?.toRequestBody(JSON_TYPE))
        .apply { token?.let { header("Authorization", "Bearer $it") } }.build()
    val call = newCall(request)
    return suspendCancellableCoroutine { c ->
        c.invokeOnCancellation { call.cancel() }
        call.enqueue(object : Callback {
            override fun onFailure(call: Call, e: IOException) { if (!c.isCancelled) c.resumeWithException(e) }
            override fun onResponse(call: Call, response: Response) {
                val answer = try { response.use { Answer(it.code, it.body?.string().orEmpty()) } } catch (e: IOException) {
                    if (!c.isCancelled) c.resumeWithException(e)
                    return
                }
                c.resume(answer)
            }
        })
    }
}

@Serializable data class Session(val token: String, val refresh_token: String, val email: String)
@Serializable data class Saved(val server: String, val session: Session)

interface SavedStore {
    fun load(): Saved?
    fun save(saved: Saved)
    fun clear()
}

/**
 * This TV's session with the dashboard's server, and what it can ask there. A new one is stored only
 * by [keep], once the person at the TV has confirmed the account.
 */
class Account(private val http: OkHttpClient, val server: String, session: Session, @Volatile private var store: SavedStore? = null) {
    @Volatile private var session: Session? = session
    val email = session.email
    /** Told when the server ends the session. By then this TV has forgotten it. */
    @Volatile var onEnded: () -> Unit = {}

    private val refreshing = Mutex()

    suspend fun keep(store: SavedStore) = withContext(Dispatchers.IO) {
        store.save(Saved(server, session ?: throw SessionEnded()))
        this@Account.store = store
    }

    private suspend fun forget() {
        session = null
        withContext(Dispatchers.IO) { store?.clear() }
        store = null
    }

    /** Signs this TV out on the server, as far as it can be reached, and forgets the session either way. */
    suspend fun leave() = withContext(NonCancellable) {
        val refresh = refreshing.withLock { session?.refresh_token.also { forget() } } ?: return@withContext
        try {
            http.send(address(server, "/api/auth/logout"), "POST", buildJsonObject { put("refresh_token", JsonPrimitive(refresh)) })
        } catch (e: IOException) { /* It runs out by itself. */ }
    }

    /**
     * One at a time: a second attempt with a refresh token already used could end a valid session. Not
     * cut short either, or the new token could be lost and the old one no longer good.
     */
    private suspend fun refresh(used: Session) = withContext(NonCancellable) {
        refreshing.withLock {
            // Another request did it meanwhile.
            if (session !== used) return@withLock
            val answer = http.send(address(server, "/api/auth/refresh"), "POST", buildJsonObject { put("refresh_token", JsonPrimitive(used.refresh_token)) })
            // Only a rejected token ends the session: an outage or a rate limit must not sign the TV out.
            val token = when {
                answer.code in listOf(400, 401, 403) -> null
                !answer.ok -> throw HttpException(answer.code, "refresh")
                else -> json.decodeFromString<JsonObject>(answer.body)
            }
            fun field(name: String) = (token?.get(name) as? JsonPrimitive)?.contentOrNull?.takeIf { it.isNotEmpty() }
            val access = field("token")
            if (access == null) {
                forget()
                onEnded()
                throw SessionEnded()
            }
            val next = used.copy(token = access, refresh_token = field("refresh_token") ?: used.refresh_token)
            session = next
            withContext(Dispatchers.IO) { store?.save(Saved(server, next)) }
        }
    }

    private suspend fun ask(path: String, query: Map<String, String> = emptyMap(), method: String = "GET", body: JsonElement? = null): String {
        val url = address(server, "/api$path", query)
        val used = session ?: throw SessionEnded()
        var answer = http.send(url, method, body, used.token)
        if (answer.code == 401) {
            refresh(used)
            answer = http.send(url, method, body, (session ?: throw SessionEnded()).token)
        }
        if (!answer.ok) throw HttpException(answer.code, path)
        return answer.body
    }

    private val tz get() = mapOf("tz" to ZoneId.systemDefault().id)

    suspend fun weather(place: Place): Weather = json.decodeFromString(ask("/weather", tz + mapOf("lat" to "${place.lat}", "lon" to "${place.lon}")))
    suspend fun calendar(): List<CalendarDay> = json.decodeFromString(ask("/calendar", tz))
    suspend fun tasks(): List<Task> = inOrder(json.decodeFromString(ask("/tasks", tz)))
    suspend fun setDone(task: Task, done: Boolean) { ask("/tasks/${android.net.Uri.encode(task.id)}", tz, "PATCH", buildJsonObject { put("done", JsonPrimitive(done)) }) }
    /** On these topics, or the server's default ones. */
    suspend fun news(topics: List<String>?): List<NewsItem> = json.decodeFromString(ask("/news", topics?.let { mapOf("topics" to it.joinToString(",")) } ?: emptyMap()))
    suspend fun newsDetails(uuid: String): NewsDetails = json.decodeFromJsonElement(NewsDetails.serializer(), json.decodeFromString<JsonObject>(ask("/news/${android.net.Uri.encode(uuid)}"))["data"] ?: JsonNull)
    suspend fun newsTopics(): NewsTopics = json.decodeFromString(ask("/news/topics"))
    suspend fun gallery(): List<GalleryItem> = json.decodeFromString(ask("/gallery"))
    suspend fun places(q: String): List<Place> = json.decodeFromString(ask("/places", mapOf("q" to q)))
    suspend fun quotes(): List<Quote> = json.decodeFromString(ask("/quotes"))
    suspend fun readwise(): ReadwiseConnection = json.decodeFromString(ask("/quotes/readwise"))
    suspend fun settings(): SyncedSettings = json.decodeFromString(ask("/settings"))
    suspend fun saveTopics(topics: List<String>) { ask("/settings", method = "PATCH", body = buildJsonObject { put("newsTopics", json.encodeToJsonElement(topics)) }) }
    suspend fun saveQuotes(quotes: QuoteSettings) { ask("/settings", method = "PATCH", body = buildJsonObject { put("quotes", json.encodeToJsonElement(quotes)) }) }
}

/** The first address with a dashboard behind it, or null. */
suspend fun findServer(http: OkHttpClient, typed: String): String? {
    for (server in serverCandidates(typed)) {
        try {
            val answer = http.send(address(server, "/api/health"))
            if (answer.ok && json.decodeFromString<JsonObject>(answer.body)["ok"]?.jsonPrimitive?.contentOrNull == "true") return server
        } catch (e: CancellationException) { throw e } catch (e: Exception) { /* Not this one. */ }
    }
    return null
}
