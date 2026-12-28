package com.dayataglance.tv

import android.app.Application
import android.content.Context
import android.os.Build
import android.provider.Settings
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import java.util.concurrent.TimeUnit

/** Every long-lived object, built once per process and shared by the app and its screensaver. */
class TvGraph(context: Context) {
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    /** Gives up: a request made as the TV wakes can otherwise hang for minutes. */
    val http = OkHttpClient.Builder().connectTimeout(8, TimeUnit.SECONDS).callTimeout(30, TimeUnit.SECONDS).build()
    private val store = SecureStore(context)
    private val prefs = context.getSharedPreferences("tv", Context.MODE_PRIVATE)
    val deviceName: String = Settings.Global.getString(context.contentResolver, Settings.Global.DEVICE_NAME) ?: Build.MODEL ?: "Google TV"

    private val _account = MutableStateFlow(store.load()?.let { saved -> Account(http, saved.server, saved.session, store) })
    val account: StateFlow<Account?> = _account

    private val _settings = MutableStateFlow(
        prefs.getString(SETTINGS, null)?.let { runCatching { json.decodeFromString<TvSettings>(it) }.getOrNull() } ?: TvSettings(),
    )
    val settings: StateFlow<TvSettings> = _settings

    /** The one this app was built for, or the one typed in. */
    private val _server = MutableStateFlow(BuildConfig.SERVER.ifEmpty { prefs.getString(SERVER, null) })
    val server: StateFlow<String?> = _server
    val canChangeServer = BuildConfig.SERVER.isEmpty()

    init { _account.value?.let(::watch) }

    private fun watch(account: Account) {
        account.onEnded = { scope.launch { if (_account.value === account) _account.value = null } }
    }

    fun change(change: (TvSettings) -> TvSettings) {
        _settings.value = change(_settings.value)
        prefs.edit().putString(SETTINGS, json.encodeToString(TvSettings.serializer(), _settings.value)).apply()
    }

    fun useServer(server: String) {
        prefs.edit().putString(SERVER, server).apply()
        _server.value = server
    }

    fun setup(server: String) = Setup(http, server, deviceName, scope) { account ->
        account.keep(store)
        watch(account)
        _account.value = account
    }

    /** Signs this TV out, and forgets what it was told about its owner. */
    fun remove() {
        val account = _account.value ?: return
        _account.value = null
        prefs.edit().remove(SETTINGS).apply()
        _settings.value = TvSettings()
        scope.launch { account.leave() }
    }

    private companion object { const val SETTINGS = "settings"; const val SERVER = "server" }
}

class TvApplication : Application() {
    val graph by lazy { TvGraph(this) }
}

val Context.graph: TvGraph get() = (applicationContext as TvApplication).graph
