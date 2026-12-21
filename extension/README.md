# PrivacyLens Chrome Extension (Step E1)

Step E1 sets up the Manifest V3 skeleton, `MAIN`-world instrumentation, `ISOLATED`-world bridge, per-tab frame aggregation in the service worker, and a debug popup. No network capture, login, or backend calls are performed in this step.

## Permissions
- `storage`: Mirrors per-tab frame snapshots into `chrome.storage.session` so service worker restarts preserve in-flight counters.
- `webNavigation`: Resets per-tab counters when a top-level navigation (`frameId === 0`) commits.
- `host_permissions` (`http://*/*`, `https://*/*`): Required for content scripts now and for `chrome.webRequest` network capture in Step E2.

## Firefox Portability
- Scripts access extension APIs through `const ext = globalThis.browser ?? globalThis.chrome;` using promises/async-await.
- For a future Firefox manifest, replace `background.service_worker` with `background.scripts` and add `browser_specific_settings.gecko.id`.

## Security & Privacy Limits
- Stores only hostnames, frame IDs, timestamps, and non-negative numeric counters in `chrome.storage.session`.
- Never stores full URLs, query strings, cookies' values, form values, or page contents.
- Known limit: A malicious page can forge `pl-report` events or detect hooked globals. This matches the crawler threat model and is not a security hole for the user.

## Expected Counters (`test/test-page.html`)
| Metric / Counter | Expected | Deviation Notes |
|---|---:|---|
| `frames.n` | 2 | Top document + 1 `srcdoc` iframe |
| `cookie_writes` | 5 | 3 in parent + 2 in iframe |
| `cookie_reads` | 2 | 2 reads in parent |
| `canvas_toDataURL` | 2 | After `fillText` |
| `canvas_text_draw` | 4 | 4 `fillText` calls |
| `canvas_text_before_read` | 2 | Both `toDataURL` calls happen after `fillText` |
| `canvas_measureText` | 1 | 1 call |
| `ls_set` / `ls_get` | 3 / 2 | Exact calls |
| `ss_set` | 2 | Exact calls |
| `fetch_calls` / `xhr_calls` | 1 / 1 | Same-origin requests |
| `beacon_calls` / `beacon_bytes` | 1 / 10 | 10-byte string |
| `nav_hardwareConcurrency`, `nav_deviceMemory`, `nav_plugins`, `nav_languages` | 1 each | `deviceMemory` may be `undefined` in some browsers |
| `screen_reads` | >= 1 | Explicit `screen.width` read; browser/layout may add extra reads |

## Serve & Load
1. Serve the test page:
   ```bash
   cd extension/test
   python -m http.server 8080
