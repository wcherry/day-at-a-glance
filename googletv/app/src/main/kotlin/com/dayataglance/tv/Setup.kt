package com.dayataglance.tv

import android.util.Log
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import okhttp3.OkHttpClient
import java.io.IOException

/**
 * Signing in from a phone (src/routes/tv.ts): shows a code, and asks the server for the session until
 * the phone has made one. It asks only from [show] to [hide]. On the main thread throughout.
 */
class Setup(private val http: OkHttpClient, val server: String, private val deviceName: String, private val scope: CoroutineScope, private val onDone: suspend (Account) -> Unit) {
    sealed interface State {
        data object Starting : State
        data class Showing(val code: String, val url: String) : State
        data class Confirm(val account: Account) : State
        data object Saving : State
        data class Failed(val message: String) : State
    }

    @Serializable private data class Offer(val code: String, val secret: String, val expiresIn: Long)

    private val _state = MutableStateFlow<State>(State.Starting)
    val state: StateFlow<State> = _state
    private var asking: Job? = null

    /** Shows a new code, unless a phone has already answered. */
    fun show() {
        if (_state.value is State.Confirm || _state.value is State.Saving) return
        hide()
        _state.value = State.Starting
        asking = scope.launch {
            try {
                while (isActive) {
                    val answer = post("/pairings", "deviceName" to deviceName)
                    if (!answer.ok) throw HttpException(answer.code, "pairings")
                    val offer = json.decodeFromString<Offer>(answer.body)
                    _state.value = State.Showing(offer.code, "$server/tv/${offer.code}")
                    val session = claimed(offer) ?: continue
                    _state.value = State.Confirm(Account(http, server, session))
                    return@launch
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.e("Setup", "no code", e)
                _state.value = State.Failed("The dashboard’s server can’t be reached. Check this TV’s connection.")
            }
        }
    }

    fun hide() {
        asking?.cancel()
        asking = null
    }

    /** The session, or null once the code has run out. */
    private suspend fun claimed(offer: Offer): Session? {
        repeat((offer.expiresIn * 1000 / POLL_MILLIS).toInt()) {
            delay(POLL_MILLIS)
            // One lost request is no reason to change the code someone is scanning.
            val answer = try { post("/pairings/${offer.code}/claim", "secret" to offer.secret) } catch (e: IOException) { null }
            if (answer?.code == 200) return json.decodeFromString<Session>(answer.body)
            if (answer != null && answer.code in 400..499) return null
        }
        return null
    }

    private suspend fun post(path: String, vararg body: Pair<String, String>): Answer =
        http.send(address(server, "/api/tv$path"), "POST", buildJsonObject { body.forEach { (k, v) -> put(k, JsonPrimitive(v)) } } as JsonObject)

    fun confirm() {
        val account = (_state.value as? State.Confirm)?.account ?: return
        _state.value = State.Saving
        scope.launch {
            try {
                onDone(account)
            } catch (e: Exception) {
                Log.e("Setup", "not saved", e)
                account.leave()
                _state.value = State.Failed("This TV couldn’t save your sign-in.")
            }
        }
    }

    fun cancel() {
        val account = (_state.value as? State.Confirm)?.account ?: return
        _state.value = State.Starting
        scope.launch { account.leave() }
        show()
    }

    private companion object { const val POLL_MILLIS = 2_000L }
}
