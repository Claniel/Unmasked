"""End-to-end tests: opens Unmasked in a real headless browser.

    pip install playwright
    python -m playwright install chromium      # or set CHROME=/path/to/chrome
    node scripts/serve.mjs &                    # serves web/ on http://localhost:8080
    python3 tests/e2e/test_site.py              # BROWSER=webkit or firefox to try others
"""
import asyncio
import json
import os
import re
import sys
import traceback

from playwright.async_api import async_playwright

URL = os.environ.get("UNMASKED_URL", "http://localhost:8080/")
BROWSER = os.environ.get("BROWSER", "chromium")
CHROME = os.environ.get("CHROME")
IP_REPLY = {"ip": "203.0.113.42", "city": "Lisbon", "region": "Lisbon", "country": "Portugal", "organization_name": "Example Telecom"}
RESULTS = []


def check(cond, msg):
    if not cond:
        raise AssertionError(msg)


async def open_page(browser, init_script=None, **kw):
    ctx = await browser.new_context(**kw)
    if init_script:
        await ctx.add_init_script(init_script)
    page = await ctx.new_page()
    page.errors, page.external = [], []
    page.on("pageerror", lambda e: page.errors.append(str(e)))
    page.on("console", lambda m: page.errors.append(m.text) if m.type == "error" else None)
    page.on("request", lambda r: page.external.append(r.url) if not r.url.startswith((URL.rstrip("/"), "data:", "blob:")) else None)

    async def fake_ip(route):
        await route.fulfill(status=200, content_type="application/json",
                            headers={"access-control-allow-origin": "*"}, body=json.dumps(IP_REPLY))
    await page.route("https://get.geojs.io/**", fake_ip)
    await page.goto(URL)
    await page.wait_for_selector('body[data-state="ready"]', timeout=20000)
    return ctx, page


async def card_value(page, card_id):
    return await page.inner_text(f'[data-id="{card_id}"] .value')


async def test_loads_without_errors_or_requests(browser):
    ctx, page = await open_page(browser, timezone_id="Europe/Lisbon", locale="pt-PT")
    for card_id in ["location", "ip", "languages", "device", "system", "screen", "gpu", "hardware", "battery",
                    "media", "prefs", "privacySignals", "fonts", "fingerprint", "canvas"]:
        check(await page.locator(f'[data-id="{card_id}"]').count() == 1, f"missing card {card_id}")
    check(await card_value(page, "location") == "Near Lisbon", "time zone city not shown")
    check("Portuguese" in await card_value(page, "languages"), "language not shown")
    score = int(await page.get_attribute("#score", "data-value"))
    check(0 <= score <= 100, f"bad score {score}")
    check(int(await page.inner_text("#found")) >= 5, "too few findings")
    check(page.external == [], f"made requests before any tap: {page.external}")
    check(page.errors == [], f"page errors: {page.errors}")
    await ctx.close()


async def test_fingerprint_survives_private_window(browser):
    ctx1, page1 = await open_page(browser)
    first = await card_value(page1, "fingerprint")
    check(re.fullmatch(r"[0-9A-F]{4}(-[0-9A-F]{4}){3}", first), f"bad id format {first}")
    await page1.reload()
    await page1.wait_for_selector('body[data-state="ready"]')
    check(await card_value(page1, "fingerprint") == first, "id changed after reload")
    ctx2, page2 = await open_page(browser)  # a brand new context has no cookies or storage, like a private window
    if BROWSER == "firefox":
        # Firefox adds new canvas noise in every session, and the page says so instead of claiming "exposed".
        check(await page2.get_attribute('[data-id="fingerprint"]', "data-state") == "info", "Firefox noise not explained")
        check("every new session" in await page2.inner_text('[data-id="fingerprint"] .tip'), "Firefox tip missing")
    else:
        check(await card_value(page2, "fingerprint") == first, "id changed in a fresh private context")
    await ctx1.close()
    await ctx2.close()


async def test_ip_lookup_only_after_tap(browser):
    ctx, page = await open_page(browser)
    check(page.external == [], "lookup ran before the tap")
    before = int(await page.get_attribute("#score", "data-value"))
    await page.click("#ipBtn")
    await page.wait_for_selector('[data-id="ip"][data-state="exposed"]')
    check(await card_value(page, "ip") == "Lisbon, Portugal", "city from IP not shown")
    check("203.0.113.42" in await page.inner_text('[data-id="ip"] .detail'), "IP not shown")
    check(int(await page.get_attribute("#score", "data-value")) == min(100, before + 10), "score did not include the IP")
    await page.wait_for_timeout(1200)
    check(await page.inner_text("#scoreValue") == str(min(100, before + 10)), "the shown score did not finish counting")
    check(page.external == ["https://get.geojs.io/v1/ip/geo.json"], f"unexpected requests: {page.external}")
    await ctx.close()


async def test_vpn_is_recognised(browser):
    ctx, page = await open_page(browser, timezone_id="Europe/Lisbon")
    before = int(await page.get_attribute("#score", "data-value"))
    vpn_reply = {"ip": "203.0.113.7", "city": "New York", "region": "New York", "country": "United States",
                 "country_code": "US", "organization_name": "M247 Europe SRL", "asn": 9009, "timezone": "America/New_York"}
    await page.unroute("https://get.geojs.io/**")
    await page.route("https://get.geojs.io/**", lambda route: route.fulfill(
        status=200, content_type="application/json", headers={"access-control-allow-origin": "*"}, body=json.dumps(vpn_reply)))
    await page.click("#ipBtn")
    await page.wait_for_selector('[data-id="ip"][data-state="hidden"]')
    check("VPN" in await card_value(page, "ip"), "VPN not named")
    warnings = await page.inner_text('[data-id="ip"]')
    check("Mullvad VPN" in warnings, "no VPN advice")
    check("near Lisbon" in warnings, "the clock leak was not pointed out")
    await page.wait_for_timeout(1200)
    check(int(await page.get_attribute("#score", "data-value")) == before, "a hidden IP raised the score")
    await ctx.close()


SHIELD_MARK = "Object.defineProperty(window, 'unmaskedShield', {value: Object.freeze({version: '0.3.0', utc: false, protects: ['canvas','webgl','audio','gpu','hardware','screen','languages','battery','network','media','storage','hints']})})"


async def test_shield_marks_what_it_hides(browser):
    ctx, page = await open_page(browser, init_script=SHIELD_MARK)
    check(await page.is_visible("#shieldOn"), "no Shield banner")
    check(await card_value(page, "hardware") == "Hidden ✓", "hardware not marked hidden")
    check(await page.get_attribute('[data-id="hardware"]', "data-state") == "hidden", "hardware still exposed")
    check("shielded" in (await page.inner_text('[data-id="hardware"] .badge')).lower(), "no Shielded badge")
    check("on in this browser" in (await page.inner_text("#shieldState")).lower(), "the Shield section did not notice")
    await ctx.close()
    ctx, page = await open_page(browser)
    check(not await page.is_visible("#shieldOn"), "Shield banner without the Shield")
    await ctx.close()


async def test_ip_lookup_failure_is_friendly(browser):
    ctx, page = await open_page(browser)
    await page.unroute("https://get.geojs.io/**")
    await page.route("https://get.geojs.io/**", lambda route: route.abort())
    await page.click("#ipBtn")
    await page.wait_for_selector('#ipBtn:has-text("Try again")')
    check("did not answer" in await page.inner_text('[data-id="ip"] .detail'), "no friendly error")
    await ctx.close()


async def test_live_feed_sees_copy_and_tab_switch(browser):
    ctx, page = await open_page(browser)
    await page.evaluate("""() => {
        const p = document.querySelector('.lead');
        const range = document.createRange(); range.selectNodeContents(p);
        const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
        document.dispatchEvent(new Event('copy'));
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        document.dispatchEvent(new Event('visibilitychange'));
    }""")
    await page.wait_for_timeout(300)
    feed = await page.inner_text("#feed")
    check("You copied \"It found" in feed, f"copy not logged: {feed[:300]}")
    check("You left this tab." in feed, "tab switch not logged")
    check(await page.inner_text("#statTabs") == "1", "tab counter not updated")
    await ctx.close()


ANDROID_HINTS = """
Object.defineProperty(navigator, 'userAgentData', { configurable: true, get: () => ({
  brands: [], mobile: true, platform: 'Android',
  getHighEntropyValues: async () => ({ model: 'SM-S928B', platformVersion: '14.0.0', architecture: '', bitness: '64',
    fullVersionList: [{ brand: 'Google Chrome', version: '131.0.6778.135' }] }),
}) });
"""


async def test_android_model_from_client_hints(browser):
    if BROWSER != "chromium":
        return
    ctx, page = await open_page(browser, init_script=ANDROID_HINTS,
                                user_agent="Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
                                viewport={"width": 412, "height": 915}, device_scale_factor=3.5, is_mobile=True, has_touch=True)
    check(await card_value(page, "device") == "Samsung Galaxy S24 Ultra (SM-S928B)", await card_value(page, "device"))
    check((await card_value(page, "system")).startswith("Android 14 "), "real Android version not taken from client hints")
    check("Galaxy S24 Ultra" in await page.inner_text("#highlights"), "highlight chip missing")
    await ctx.close()


async def test_iphone_from_screen_size(browser):
    if BROWSER == "firefox":
        return  # Firefox in Playwright cannot emulate mobile devices
    ctx, page = await open_page(browser, user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1",
                                viewport={"width": 393, "height": 659}, screen={"width": 393, "height": 852},
                                device_scale_factor=3, is_mobile=True, has_touch=True)
    check(await card_value(page, "device") == "iPhone 14 Pro, 15, 15 Pro or 16 (probably)", await card_value(page, "device"))
    check("iOS 18.2" in await card_value(page, "system"), await card_value(page, "system"))
    await ctx.close()


async def test_share_falls_back_to_copying(browser):
    if BROWSER != "chromium":
        return
    ctx, page = await open_page(browser, permissions=["clipboard-read", "clipboard-write"])
    await page.evaluate("() => { delete Navigator.prototype.share; }")
    await page.click(".hero [data-share]")
    await page.wait_for_selector("#toast:not([hidden])")
    copied = await page.evaluate("navigator.clipboard.readText()")
    check(URL.rstrip("/") in copied and "Try it" in copied, f"wrong share text: {copied}")
    await ctx.close()


async def main():
    async with async_playwright() as p:
        kind = getattr(p, BROWSER)
        args = {"executable_path": CHROME} if CHROME and BROWSER == "chromium" else {}
        browser = await kind.launch(**args)
        tests = [v for k, v in globals().items() if k.startswith("test_")]
        for t in tests:
            try:
                await t(browser)
                RESULTS.append((t.__name__, True, ""))
            except Exception as e:  # noqa: BLE001 (report every failure, then exit non-zero)
                RESULTS.append((t.__name__, False, f"{e}\n{traceback.format_exc(limit=2)}"))
        await browser.close()
    for name, ok, err in RESULTS:
        print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"\n   {err}"))
    failed = [r for r in RESULTS if not r[1]]
    print(f"\n{len(RESULTS) - len(failed)}/{len(RESULTS)} passed ({BROWSER})")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    asyncio.run(main())
