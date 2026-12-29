# Day at a Glance for LG TVs

A packaged webOS app, modelled on Neutrino Photos for LG TVs. It shows the clock, weather, five days of
calendar, tasks and news, made to be read from across a room and used with the remote. Needs webOS 24 or later.

```sh
npm ci
npm run type-check && npm test
npm run package          # dist/com.dayataglance.lg_<version>_all.ipk
```

`package` fetches LG's CLI with `npx`, or uses the `ares-package` named by `ARES_PACKAGE`. To put the result
on a TV in Developer Mode: `ares-install --device <tv> <ipk>`.

The TV asks for the dashboard's address the first time. To build an app that already knows it:
`DAAG_SERVER=https://dashboard.example.com npm run package`. The server must be running a version with `/api/tv`.

## Signing in

1. The TV asks the server for a code (`POST /api/tv/pairings`) and shows it as a QR code, good for five minutes.
2. The phone opens `/tv/<code>` on the server and signs in there, with a two-factor code if the account has one.
3. The TV collects the session, using a secret that only it was given, and asks whether the account is the right one.

The session is the TV's own. It is listed among the account's devices under the TV's name, and "Remove this TV"
ends it. The server holds it in memory only until the TV collects it; one never collected is revoked.

## Settings

The news topics and quotes are the user's, shared with the web app through `/api/settings`; a change made elsewhere shows
here within a minute. Readwise is connected, and own quotes are added, in the web app only. The rest (city, size, units, clock, colors, background) belong to this TV alone.

## How it is put together

- `../client/src` provides the API calls, types, themes, background and weather icons. The API code is told where
  the server is and where to keep its tokens (`configureApi`). The cards are this app's own.
- `src/vault.ts` seals the session under a key held in the TV's secure hardware.
- `src/remote.ts` moves the highlight with the arrows. Every button is reachable; a list marked `data-scroll` follows it.
- The page is loaded from a file, so it must stay a plain script: no module scripts or code splitting.

## Limits

- Weather alerts are looked for every ten minutes, so they can come late. Don't rely on them alone. Minor ones are left out.
- TVs have no geolocation, so the city for the weather is set in Settings. US cities only, as the forecast is.
- LG's screensaver starts after about 30 minutes without the remote, the longest it allows an app like this.
- Developer Mode expires after 1,000 hours unless it is extended on the TV, and LG then removes the app.
