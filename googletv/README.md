# Day at a Glance for Google TV

An Android TV app in Kotlin and Compose, modelled on Neutrino Photos for TV. It shows what the LG app (`../lg`)
does, laid out the same way: the clock, weather and quotes, five days of calendar, tasks and news. It can also be the
TV's screensaver. Needs Android 8 or later.

It is built with JDK 17, and the Android SDK named in `local.properties` (`sdk.dir=…`) or `ANDROID_HOME`:

```sh
export JAVA_HOME=$(/usr/libexec/java_home -v 17)
./gradlew :app:testDebugUnitTest :app:lintDebug
./gradlew :app:assembleSideload    # app/build/outputs/apk/sideload/app-sideload.apk
```

The TV asks for the dashboard's address the first time. To build an app that already knows it, set
`DAAG_SERVER=https://dashboard.example.com`. The server must be running a version with `/api/tv`.

## Putting it on a TV

1. On the TV, open Settings > System > About and press OK on "Android TV OS build" seven times.
2. In Settings > System > Developer options, turn on USB debugging (or wireless debugging, if it is there).
3. `adb connect <the TV's address>`, and allow the computer on the TV.
4. `adb install -r app/build/outputs/apk/sideload/app-sideload.apk`

Use the sideload build: it is the release code under the debug key, and a debug build draws several times slower.
An update must be signed with the same debug key (`~/.android/debug.keystore`), or the app has to be removed first.

TCL TVs have no settings screen for choosing a screensaver. To choose this one:

```sh
adb shell settings put secure screensaver_components com.dayataglance.tv/.DashboardDream
```

"Keep the screen on" in the app's settings, which is on at first, holds off the screensaver while the app is open.

## Signing in

As on LG: the TV shows a code, the phone signs in, and the TV asks whether the account is the right one
(`Setup.kt`). The session is sealed with a key in the Android Keystore (`SecureStore.kt`). "Remove this TV" ends it.

## How it is put together

- `Model.kt` is the data and the plain rules about it, with tests. `Account.kt` is the session and the API calls.
- `Live.kt` keeps things loaded: every ten minutes, and when the TV comes back to the app. Shared settings and
  quotes are here too.
- `Dashboard.kt` is the screen and where the focus goes, `Cards.kt` its panels, `Sheets.kt` what opens over it.
- `Look.kt` has the colors, type and weather icons. Sizes are written in the LG app's pixels, two to a dp.
- After 45 seconds without the remote the highlight goes away; any arrow brings it back.

The city, size, units, clock, colors and background belong to this TV alone. News topics and quotes are shared with
the web app, where Readwise is connected and own quotes are added.

The fonts are Inter and Instrument Serif, under the licenses in `licenses/`.
