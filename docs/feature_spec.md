# Feature specification (v1)

Source of truth: `crawler/crawler.js` (v2), `crawler/instrumentation.js` (v2), `crawler/label.py`.
Every definition below was read from those files. Items marked **[CHECK]** are not proven by the code and need confirmation.

The Chrome extension must produce the SAME numbers, selected by NAME (never by position), for the model in
`ml-service/models/rf_all_v1.json` (`feature_columns`, 56 names).

## 1. How the feature sets relate

| Set | Count | Rule |
|---|---:|---|
| Original features in `label.py` (`FEATURES`) | 60 | 33 page counters (incl. `first_api_ms`) + `has_api_calls` + 8 `tp_*` + 2 `frames_*` + 6 `page_*` + 10 `net_*` |
| `all` (model `rf_all_v1`) | 56 | 60 minus `first_api_ms` (depends on waiting time) minus 3 constant columns: `canvas_toBlob`, `media_requests`, `tp_geo_calls` |
| `no_net` (model `rf_no_net_v1`) | 46 | `all` minus the 10 `net_*` features |
| `behavior_only` (analysis only) | 38 | `no_net` minus 6 `page_*` minus 2 `frames_*` |

Never features (leakage or constant by crawler design): `user_gesture`, `geo_pre_gesture` (the crawler never clicks).
All numeric NaN values become 0 before modeling.

## 2. Group A: page API counters (30 features, summed over ALL frames)

Counted by `instrumentation.js` (wraps browser APIs; only counts, never changes results).

| Feature | What is counted |
|---|---|
| canvas_toDataURL, canvas_getImageData | calls |
| canvas_text_draw | fillText + strokeText calls |
| canvas_measureText | calls |
| canvas_text_before_read | canvas reads (toDataURL, toBlob, getImageData) made after some text was drawn |
| webgl_getParameter, webgl_getExtension, webgl_readPixels | calls (WebGL and WebGL2) |
| webgl_debug_renderer | getParameter calls for constants 37445 or 37446 |
| audio_oscillator, audio_analyser, audio_offline | createOscillator, createAnalyser (AudioContext and OfflineAudioContext), startRendering |
| nav_hardwareConcurrency, nav_deviceMemory, nav_plugins, nav_languages | property reads |
| screen_reads | reads of screen width, height, colorDepth, pixelDepth |
| geo_calls | getCurrentPosition + watchPosition calls |
| notif_requests | Notification.requestPermission calls |
| ls_get, ls_set, ss_get, ss_set | Storage getItem/setItem on localStorage (ls_) or sessionStorage (ss_) |
| cookie_writes, cookie_reads | document.cookie set / get |
| idb_open | indexedDB.open calls |
| beacon_calls, beacon_bytes | sendBeacon calls and the size of the data argument (string length or Blob size) |
| fetch_calls, xhr_calls | window.fetch calls, XMLHttpRequest.open calls |

Merging frames: counters are SUMMED across frames (top page and iframes).
Not counted: web workers, service workers, direct property access like `localStorage.key = ...`.

## 3. Group B: `has_api_calls`

1 if any "sensitive" API was called in any frame, otherwise 0.
Sensitive = a counter whose name starts with `canvas_`, `webgl_`, `audio_`, `geo_`, `beacon_`, `media_` or `notif_`.
In the crawler: `first_api_ms` (the minimum over frames) is -1 when none was called, and `has_api_calls = first_api_ms >= 0`.

## 4. Group C: third-party frame counters `tp_*` (7 features)

Computed from each frame's counters, only for THIRD-PARTY frames:

| Feature | Formula (summed over third-party frames) |
|---|---|
| tp_canvas_reads | canvas_toDataURL + canvas_toBlob + canvas_getImageData |
| tp_canvas_text | canvas_text_draw |
| tp_measureText | canvas_measureText |
| tp_webgl_debug | webgl_debug_renderer |
| tp_audio | audio_oscillator + audio_analyser + audio_offline |
| tp_beacon_calls | beacon_calls |
| tp_storage_ops | ls_get + ls_set + cookie_writes |

(`tp_geo_calls` also exists but is always 0, so it is not a model feature.)

Third-party frame = the frame has a non-empty `location.hostname` AND the registrable domain (eTLD+1, computed with the `tldts` library) of that hostname is NOT in the first-party set. Frames with an empty hostname (about:blank, srcdoc) are NOT third-party.

First-party set = { registrable domain of the SEED host, registrable domain of the FINAL host }.
The seed host is the bare domain the crawler was asked to visit. The final host is the host of the page after redirects.

## 5. Group D: frame counts (2 features)

- `frames_n` = number of documents (frames) that reported counters.
- `frames_third` = how many of those are third-party frames (rule above).

## 6. Group E: page structure (6 features), measured on the top document at the end of the visit

- `page_n_scripts` = `document.scripts.length`
- `page_n_inline` = number of scripts without a `src`
- `page_inline_chars` = total characters of those inline scripts
- `page_n_iframes` = `document.querySelectorAll('iframe').length`
- `page_n_links` = `document.links.length`
- `page_inline_ratio` = `page_n_inline / max(page_n_scripts, 1)`

## 7. Group F: network evidence `net_*` (10 features)

Source: the browser's network request events for the whole visit (all frames), NOT the page's JavaScript.
For each request, group by hostname `h` and keep: total requests, script requests (resource type `script`), image requests (type `image`), POST requests, POST body size (string length of the post data), and "pixel" responses (images whose Content-Length header is between 0 and 100 bytes; a missing header is not counted).
A hostname is third-party if its registrable domain is not in the first-party set (section 4). This is decided AFTER the page loads.

| Feature | Definition |
|---|---|
| net_req_total | all requests |
| net_req_third | requests to third-party hosts |
| net_post_third | POST requests to third-party hosts |
| net_post_bytes_third | POST body size to third-party hosts |
| net_pixel_req | tiny image responses from third-party hosts |
| net_script_req | script requests to ALL hosts |
| net_script_req_third | script requests to third-party hosts |
| net_img_req_third | image requests to third-party hosts |
| net_unique_third | number of DISTINCT third-party registrable domains contacted |
| net_third_ratio | `net_req_third / max(net_req_total, 1)` |

## 8. Conditions under which the training data was collected (parity checklist)

Facts from `crawler.js` (read directly):
- Playwright with Chromium, headless by default; fresh browser context for every site (no cookies, no logins, no ad blocker).
- Viewport 1366 x 768, locale en-US, a desktop Chrome user agent string.
- Visits the home page only: the bare domain first, then `www.` if the connection fails.
- Navigation waits for `domcontentloaded`, then up to 8 seconds for `load`.
- Then 5 steps of mouse-wheel scrolling (600 px each) with pauses of dwell/5 each (default dwell 15 000 ms, so about 15 seconds). No clicks. Consent banners are not clicked.
- Counters are collected from every frame: each frame sends a snapshot every second and at page hide; a last collection happens at the end.
- Popups and dialogs are closed. Rows with blocked, error, tiny or bad-status pages are removed by `label.py` (unless `--keep-all`).

The extension will differ in these ways (expected effect on the numbers):
1. A real profile: cookies, accepted consent banners and often an ad blocker. Network counts may be lower or different. Page counters may differ too.
2. The time window: counts grow with time, so the extension must scan at a fixed point, for example 15 seconds after load. **[DECIDE]**
3. Real users click and scroll differently; pages can be logged-in apps, not home pages.
4. Third-party detection needs the same registrable-domain rule (`tldts`) in the extension.

## 9. Labels (for the report) - **[CHECK before writing the report]**

`label.py` (the version in the repo) defines: threat = at least 1 third-party domain on a Fingerprinting list, OR at least K (default 3) distinct third-party domains on Fingerprinting + Advertising + Analytics lists; safe = no third-party domain on ANY list; everything else = "uncertain".

The dataset used for modeling (`data/dataset.csv`) has columns this version of `label.py` does not create (`hits_invasive`, `y3`, `y_binary`), and our analysis used a threat rule of at least 1 FingerprintingInvasive domain or at least 8 strict domains, and a safe rule of 0 strict domains. So the dataset was probably labeled by a different or later version. Find which version and which K were used, and describe THAT in the report.

## 10. Known limits

Labels come from tracker-domain lists: they mean "contacted known trackers", not proof of data theft. Home pages only, fresh profile, headless Chromium, no workers, hooks can be detected by sites.
