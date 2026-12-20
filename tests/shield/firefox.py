"""Installs the built Firefox extension into a real Firefox and checks it end to end.

    node scripts/build-shield.mjs
    pip install selenium                     # needs Firefox and geckodriver on PATH
    python3 tests/shield/firefox.py
"""
import glob
import json
import os
import sys
import threading
import time
import uuid
import warnings
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from selenium import webdriver
from selenium.webdriver.firefox.service import Service

ROOT = Path(__file__).resolve().parents[2]
ADDON = sorted(glob.glob(str(ROOT / "dist" / "unmasked-shield-firefox-*.zip")))[-1]
ADDON_ID = "unmasked-shield@claniel.github.io"
EXT_UUID = str(uuid.uuid4())
failures = 0


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / "web"), **kwargs)

    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path == "/headers":
            body = json.dumps({k.lower(): v for k, v in self.headers.items()}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(body)
        elif self.path == "/blank":
            body = b"<!DOCTYPE html><title>probe</title><body></body>"
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.end_headers()
            self.wfile.write(body)
        else:
            super().do_GET()


server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
SITE = f"http://127.0.0.1:{server.server_address[1]}"

READ = """
const done = arguments[arguments.length - 1];
(async () => {
  const g = document.createElement('canvas');
  g.width = 256; g.height = 1;
  const ctx = g.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#000'); grad.addColorStop(1, '#f00');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 256, 1);
  const noise = Array.from(ctx.getImageData(0, 0, 256, 1).data).some((v, i) => (i % 4 === 1 || i % 4 === 2) && v !== 0);
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const frameCores = frame.contentWindow.navigator.hardwareConcurrency;
  frame.remove();
  const headers = await (await fetch('/headers')).json();
  // WebDriver scripts get their own Date and Intl in Firefox, so the time zone is read by a script of the page itself.
  const script = document.createElement('script');
  script.textContent = 'document.documentElement.dataset.zone = Intl.DateTimeFormat().resolvedOptions().timeZone';
  document.head.append(script);
  done({ noise, cores: navigator.hardwareConcurrency, frameCores, gpc: navigator.globalPrivacyControl,
         languages: [...navigator.languages], zone: document.documentElement.dataset.zone, headers });
})().catch((e) => done({ error: String(e) }));
"""


def test(title, fn):
    global failures
    try:
        fn()
        print(f"  PASS {title}")
    except Exception as e:  # noqa: BLE001
        failures += 1
        print(f"  FAIL {title}: {e}")


def check(ok, message):
    if not ok:
        raise AssertionError(message)


# A real time zone other than UTC, so the UTC switch has something to hide.
os.environ["TZ"] = "Europe/Sofia"
warnings.filterwarnings("ignore", category=DeprecationWarning)
options = webdriver.FirefoxOptions()
options.add_argument("-headless")
options.set_preference("intl.accept_languages", "bg-BG, bg, en-US, en")
options.set_preference("extensions.webextensions.uuids", json.dumps({ADDON_ID: EXT_UUID}))
if os.environ.get("FIREFOX"):
    options.binary_location = os.environ["FIREFOX"]
# System access lets the test open the extension's own page, which WebDriver may not load directly.
driver = webdriver.Firefox(options=options, service=Service(service_args=["--allow-system-access"]))
driver.set_script_timeout(20)
print("firefox", driver.capabilities.get("browserVersion"), "extension")
try:
    driver.install_addon(ADDON, temporary=True)

    def read():
        return driver.execute_async_script(READ)

    def settle(want_shield=True):
        """Waits until the background has (re)registered the page scripts, then returns a fresh reading."""
        for _ in range(40):
            driver.get(f"{SITE}/blank")
            r = read()
            if bool(r.get("noise")) == want_shield:
                return r
            time.sleep(0.25)
        return r

    def open_popup():
        before = set(driver.window_handles)
        with driver.context(driver.CONTEXT_CHROME):
            driver.execute_script("openTrustedLinkIn(arguments[0], 'tab')", f"moz-extension://{EXT_UUID}/popup.html")
        for _ in range(40):
            new = set(driver.window_handles) - before
            if new:
                break
            time.sleep(0.1)
        driver.switch_to.window(new.pop())
        for _ in range(40):
            if driver.execute_script("return document.body && document.body.dataset.state") == "ready":
                break
            time.sleep(0.1)

    def message(msg):
        open_popup()
        reply = driver.execute_async_script(
            "const done = arguments[arguments.length - 1];"
            "browser.runtime.sendMessage(arguments[0]).then(done, (e) => done(String(e)));", msg)
        driver.close()
        driver.switch_to.window(driver.window_handles[0])
        return reply

    on = settle()
    test("pages get common values and noise", lambda: (
        check(on.get("noise"), json.dumps(on)),
        check(on["cores"] in (4, 8) and on["frameCores"] in (4, 8), json.dumps(on)),
        check(on["gpc"] is True, json.dumps(on)),
    ))
    test("languages: only the main one, in the page and in the header", lambda: (
        check(on["languages"] == ["bg-BG", "bg"], json.dumps(on["languages"])),
        check(on["headers"].get("accept-language") == "bg-BG,bg;q=0.9", on["headers"].get("accept-language")),
    ))
    test("Global Privacy Control header is sent", lambda: check(on["headers"].get("sec-gpc") == "1", json.dumps(on["headers"])))

    def popup_renders():
        open_popup()
        state = driver.execute_script("return document.body.dataset.state")
        driver.close()
        driver.switch_to.window(driver.window_handles[0])
        check(state == "ready", f"popup state {state}")
    test("the popup opens", popup_renders)

    def pause():
        reply = message({"type": "set", "site": "127.0.0.1", "paused": True})
        check("127.0.0.1" in reply.get("paused", []), json.dumps(reply))
        off = settle(want_shield=False)
        message({"type": "set", "site": "127.0.0.1", "paused": False})
        check(not off["noise"], json.dumps(off))
        check(settle()["noise"], "did not come back on")
    test("pausing a site gives it the real values", pause)

    def utc():
        check(on["zone"] == "Europe/Sofia", f"the browser's own zone is {on['zone']}")
        message({"type": "set", "utc": True})
        time.sleep(0.5)
        zone = settle()["zone"]
        message({"type": "set", "utc": False})
        time.sleep(0.5)
        check(zone == "UTC", zone)
        check(settle()["zone"] == "Europe/Sofia", "did not go back")
    test("UTC mode hides the time zone", utc)

    def unmasked():
        ids = []
        for _ in range(2):
            driver.get(f"{SITE}/")
            for _ in range(80):
                if driver.execute_script("return document.body.dataset.state") == "ready":
                    break
                time.sleep(0.25)
            ids.append(driver.execute_script("return document.querySelector('[data-id=\"fingerprint\"] .value').textContent"))
        check(ids[0] != ids[1], f"same id {ids[0]}")
        canvas = driver.execute_script("return document.querySelector('[data-id=\"canvas\"] .value').textContent")
        check("Randomized" in canvas, canvas)
    test("the Unmasked site sees a new fingerprint on every visit", unmasked)

    def marker():
        # localhost stands in for the real site, like a copy you run yourself; other sites never see the marker
        driver.get(f"http://localhost:{server.server_address[1]}/")
        for _ in range(80):
            if driver.execute_script("return document.body.dataset.state") == "ready":
                break
            time.sleep(0.25)
        hardware = driver.execute_script("return document.querySelector('[data-id=\"hardware\"] .value').textContent")
        check(hardware == "Hidden ✓", hardware)
        check(driver.execute_script("return !document.getElementById('shieldOn').hidden"), "no Shield banner")
        driver.get(f"{SITE}/blank")
        check(driver.execute_script("return !('unmaskedShield' in window)"), "another site saw the marker")
    test("only the Unmasked site learns that the shield is on", marker)

    def youtube():
        state = message({"type": "state", "tabId": -1})
        check("youtube.com" in state["paused"] and "youtube-nocookie.com" in state["paused"], json.dumps(state))
    test("YouTube starts paused", youtube)
finally:
    driver.quit()
    server.shutdown()

print(f"\n{failures} failed" if failures else "\nall passed")
sys.exit(1 if failures else 0)
