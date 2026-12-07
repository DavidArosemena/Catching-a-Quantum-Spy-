"""Browser smoke test + screenshots of every Project 2 view. Usage: python3 tests/smoke.py
Fails (exit 1) on any console error, page error, failed browser check, or withheld explanation."""
import os, sys, http.server, threading, functools
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "screenshots")
os.makedirs(OUT, exist_ok=True)
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8765), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()

errors = []
def watch(pg, tag=""):
    pg.on("console", lambda m: m.type == "error" and "ERR_FAILED" not in m.text and errors.append(f"{tag}console: {m.text}"))
    pg.on("pageerror", lambda e: errors.append(f"{tag}pageerror: {e}"))
    pg.route("**/fonts.googleapis.com/**", lambda r: r.abort())
    pg.route("**/fonts.gstatic.com/**", lambda r: r.abort())

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1440, "height": 950}, device_scale_factor=1.5)
    watch(pg)
    pg.goto("http://127.0.0.1:8765/index.html")
    pg.wait_for_timeout(900)
    pg.screenshot(path=f"{OUT}/hero.png")
    pg.evaluate("document.body.classList.add('capture')")

    def shot(sel, name, before=None, wait=900):
        el = pg.locator(sel)
        el.scroll_into_view_if_needed()
        if before: before()
        pg.wait_for_timeout(wait)
        el.screenshot(path=f"{OUT}/{name}.png")

    shot("#v1", "view1", lambda: (pg.fill("#v1z", "8"), pg.dispatch_event("#v1z", "input")))
    shot("#v2", "view2", lambda: pg.click('#v2presets button[data-s="+"]'))
    def v3():
        pg.click("#v3m1"); pg.wait_for_timeout(900); pg.click("#v3play")
    shot("#v3", "view3", v3, wait=4200)
    def v4():
        pg.click('#v4input button[data-i="0"]'); pg.click("#v4copyBtn")
        pg.click('#v4input button[data-i="+"]'); pg.click("#v4copyBtn")
        pg.click('#v4 .gate[data-g="X"]'); pg.click("#v4play")
    shot("#v4", "view4", v4, wait=3200)
    def v5():
        for _ in range(6):
            pg.click("#v5next"); pg.wait_for_timeout(3600 if _ == 1 else 150)
        pg.click("#v5table tbody tr:nth-child(3)")
    shot("#v5", "view5", v5)
    shot("#v6", "view6", wait=1600)
    shot("#v7", "view7", lambda: (pg.fill("#v7L", "120"), pg.dispatch_event("#v7L", "input")), wait=1600)
    def v8():
        pg.locator("#v8chart svg rect[tabindex='0']").nth(3).click()
    shot("#v8", "view8", v8)
    shot("#v9", "view9", lambda: pg.click("#v9mc"))
    shot("#v10", "view10", lambda: pg.click("#v10sync"))
    shot("#model", "model", lambda: pg.click("#runChecks"), wait=6000)
    print("checks:", pg.inner_text("#checkTime"))
    fails = pg.locator("#checks .badge.fail").count()
    if fails: errors.append(f"{fails} browser checks failed")
    print(pg.inner_text("#valLog"))
    withheld = pg.locator(".vbadge.bad").count()
    if withheld: errors.append(f"{withheld} explanations withheld: " + pg.evaluate("window.QS.vlog.last.join('; ')"))

    # coordination: View 6 slider drives Views 8 to 10
    pg.fill("#v6f", "0"); pg.dispatch_event("#v6f", "input"); pg.wait_for_timeout(300)
    print("after f=0 →", pg.inner_text("#v9read").replace("\n", " | ")[:160])
    # B3: more check bits than sifted bits in the selected run
    pg.fill("#v8n", "0"); pg.dispatch_event("#v8n", "input")
    pg.locator("#v8chart svg rect[tabindex='0']").first.click()
    pg.fill("#v9m", "400"); pg.dispatch_event("#v9m", "input"); pg.wait_for_timeout(200)
    b3 = "test disabled" in pg.inner_text("#v9read")
    print("B3 test disabled shown:", b3)
    if not b3: errors.append("B3 not shown")
    pg.evaluate("document.body.classList.remove('capture')")
    # reduced motion toggle
    pg.click("#motionBtn"); pg.wait_for_timeout(200)
    print("motion button:", pg.inner_text("#motionBtn"))
    # glossary
    pg.click("#glossBtn"); pg.wait_for_timeout(200)
    pg.locator("#glossary").screenshot(path=f"{OUT}/glossary.png"); pg.click("#glossClose")

    # mobile layout
    m = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    watch(m, "mobile ")
    m.goto("http://127.0.0.1:8765/index.html"); m.wait_for_timeout(900)
    m.screenshot(path=f"{OUT}/mobile_top.png")
    m.locator("#v6").scroll_into_view_if_needed(); m.wait_for_timeout(800)
    m.locator("#v6").screenshot(path=f"{OUT}/mobile_view6.png")
    wide = m.evaluate("document.documentElement.scrollWidth > innerWidth + 2")
    if wide: errors.append("mobile: horizontal overflow")
    # the midterm is still reachable
    mt = b.new_page(); watch(mt, "midterm ")
    r = mt.goto("http://127.0.0.1:8765/midterm/index.html"); mt.wait_for_timeout(600)
    print("midterm status:", r.status, mt.title())
    b.close()
srv.shutdown()
print("\n".join(errors) if errors else "NO ERRORS")
sys.exit(1 if errors else 0)
