package com.dayataglance.tv

import android.os.Bundle
import android.service.dreams.DreamService
import android.view.ViewGroup
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.ComposeView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.LifecycleRegistry
import androidx.lifecycle.setViewTreeLifecycleOwner
import androidx.savedstate.SavedStateRegistryController
import androidx.savedstate.SavedStateRegistryOwner
import androidx.savedstate.setViewTreeSavedStateRegistryOwner

class TvActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { Root(graph, dream = false) }
    }
}

@Composable
private fun Root(graph: TvGraph, dream: Boolean) = Box(Modifier.fillMaxSize().background(Color(0xFF0F1118))) {
    val account by graph.account.collectAsState()
    val a = account
    if (a != null) key(a) { Dashboard(graph, a, dream) }
    else if (!dream) SetUp(graph)
    else CompositionLocalProvider(LocalLook provides SetupLook) { Message("Day at a Glance", "Open the app to set up this screensaver.") }
}

/**
 * The dashboard as the TV's screensaver. Any key wakes the TV, so there is nothing to press. Compose
 * expects the lifecycle an activity has and a dream has not, so this keeps one of its own.
 */
class DashboardDream : DreamService(), LifecycleOwner, SavedStateRegistryOwner {
    private val registry = LifecycleRegistry(this)
    private val saved = SavedStateRegistryController.create(this)
    override val lifecycle: Lifecycle get() = registry
    override val savedStateRegistry get() = saved.savedStateRegistry

    override fun onCreate() {
        super.onCreate()
        saved.performRestore(null)
        registry.handleLifecycleEvent(Lifecycle.Event.ON_CREATE)
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        isInteractive = false
        isFullscreen = true
        // Nothing here can be pressed, so nothing should be highlighted.
        val view = ComposeView(this).apply { descendantFocusability = ViewGroup.FOCUS_BLOCK_DESCENDANTS }
        // Compose looks for its owners from the top of the window down.
        window.decorView.let { it.setViewTreeLifecycleOwner(this); it.setViewTreeSavedStateRegistryOwner(this) }
        view.setContent { Root(graph, dream = true) }
        setContentView(view)
    }

    override fun onDreamingStarted() {
        super.onDreamingStarted()
        registry.handleLifecycleEvent(Lifecycle.Event.ON_RESUME)
    }

    override fun onDreamingStopped() {
        registry.handleLifecycleEvent(Lifecycle.Event.ON_STOP)
        super.onDreamingStopped()
    }

    override fun onDestroy() {
        registry.handleLifecycleEvent(Lifecycle.Event.ON_DESTROY)
        super.onDestroy()
    }
}
