package com.dayataglance.tv

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.LifecycleStartEffect
import kotlinx.coroutines.launch

@Composable
fun Entry(value: String, onChange: (String) -> Unit, hint: String, modifier: Modifier = Modifier, onDone: () -> Unit) = Entry(value, onChange, hint, modifier, KeyboardType.Text, onDone)

/** A line to type on, with the TV's own keyboard. */
@Composable
fun Entry(value: String, onChange: (String) -> Unit, hint: String, modifier: Modifier, type: KeyboardType, onDone: () -> Unit) {
    var focused by remember { mutableStateOf(false) }
    val keyboard = LocalSoftwareKeyboardController.current
    val shape = RoundedCornerShape(16.px)
    BasicTextField(
        value, onChange,
        modifier.onFocusChanged { focused = it.isFocused }.background(Color.White, shape).border(3.dp, if (focused) Color(0xFF6EA8FF) else Color.Transparent, shape).padding(horizontal = 32.px, vertical = 18.px),
        singleLine = true, textStyle = TextStyle(Color(0xFF121318), 16.sp),
        keyboardOptions = KeyboardOptions(if (type == KeyboardType.Uri) KeyboardCapitalization.None else KeyboardCapitalization.Words, autoCorrectEnabled = false, keyboardType = type, imeAction = ImeAction.Go),
        keyboardActions = KeyboardActions(onGo = { keyboard?.hide(); onDone() }),
    ) { field -> Box { if (value.isEmpty()) Words(hint, 32, color = Color(0xFF6B6E78)); field() } }
}

@Composable
fun Message(title: String, detail: String? = null, actions: (@Composable () -> Unit)? = null) =
    Column(Modifier.fillMaxSize().padding(96.px), Arrangement.spacedBy(32.px, Alignment.CenterVertically), Alignment.CenterHorizontally) {
        Words(title, 60, weight = 600, lines = 2, leading = 1.2f, align = TextAlign.Center)
        detail?.let { Words(it, 32, Modifier.widthIn(max = 1240.px), lines = 4, align = TextAlign.Center) }
        actions?.let { Row(Modifier.padding(top = 12.px), Arrangement.spacedBy(24.px)) { it() } }
    }

@Composable
fun SetUp(graph: TvGraph) = CompositionLocalProvider(LocalLook provides SetupLook) {
    val server by graph.server.collectAsState()
    var changing by remember { mutableStateOf(false) }
    val known = server
    if (known == null || changing) {
        BackHandler(known != null) { changing = false }
        ServerScreen(graph, known.orEmpty()) { graph.useServer(it); changing = false }
    } else SignInScreen(graph, known) { changing = true }
}

/** Asked once, unless the app was built with its server's address. */
@Composable
private fun ServerScreen(graph: TvGraph, initial: String, onDone: (String) -> Unit) {
    var address by remember { mutableStateOf(initial) }
    var problem by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val submit: () -> Unit = {
        if (!busy && address.isNotBlank()) {
            busy = true
            problem = ""
            scope.launch {
                val found = findServer(graph.http, address)
                busy = false
                if (found != null) onDone(found) else problem = "There’s no dashboard at that address, or this TV can’t reach it."
            }
        }
    }
    // Toward the top, clear of the keyboard.
    Column(Modifier.fillMaxSize().padding(horizontal = 96.px, vertical = 110.px), Arrangement.spacedBy(28.px), Alignment.CenterHorizontally) {
        Words("Where is your dashboard?", 60, weight = 600, leading = 1.2f)
        Words("Type the address you open it at in a browser.", 32)
        Row(horizontalArrangement = Arrangement.spacedBy(24.px), verticalAlignment = Alignment.CenterVertically) {
            Entry(address, { address = it }, "dashboard.example.com", Modifier.width(900.px).focusFirst(), KeyboardType.Uri, submit)
            Pill(if (busy) "Checking…" else "Connect", onClick = submit)
        }
        Words(problem, 32, color = Color(0xFFFF9D9D))
    }
}

@Composable
private fun SignInScreen(graph: TvGraph, server: String, onChangeServer: () -> Unit) {
    val setup = remember(server) { graph.setup(server) }
    val state by setup.state.collectAsState()
    LifecycleStartEffect(setup) {
        setup.show()
        onStopOrDispose { setup.hide() }
    }
    // The code must not be covered by the screensaver while someone finds their phone.
    val view = LocalView.current
    DisposableEffect(Unit) {
        view.keepScreenOn = true
        onDispose { view.keepScreenOn = false }
    }
    when (val s = state) {
        is Setup.State.Showing -> Row(Modifier.fillMaxSize().padding(horizontal = 96.px, vertical = 54.px), Arrangement.spacedBy(96.px), Alignment.CenterVertically) {
            Column(Modifier.weight(1f), Arrangement.spacedBy(28.px)) {
                Words("Sign in with your phone", 60, weight = 600, leading = 1.2f)
                Words("1.  Scan this code with your phone’s camera.", 32, lines = 2)
                Words("2.  Check that your phone shows ${s.code}.", 32, lines = 2)
                Words("3.  Sign in to your Neutrino account.", 32, lines = 2)
                Sub("Your phone must be able to reach ${server.substringAfter("://")}.", 32, lines = 2)
                if (graph.canChangeServer) Pill("Change server", Modifier.padding(top = 12.px).focusFirst(), onClick = onChangeServer)
            }
            QrCode(s.url, 620.px)
        }
        is Setup.State.Confirm -> {
            BackHandler { setup.cancel() }
            Message("Is this your account?", s.account.email) {
                Pill("Yes, finish setup", Modifier.focusFirst()) { setup.confirm() }
                Pill("No, cancel") { setup.cancel() }
            }
        }
        is Setup.State.Failed -> Message("This TV wasn’t set up", s.message) {
            Pill("Try again", Modifier.focusFirst()) { setup.show() }
            if (graph.canChangeServer) Pill("Change server", onClick = onChangeServer)
        }
        Setup.State.Saving -> Message("Setting up…")
        Setup.State.Starting -> Message("Getting ready…")
    }
}
