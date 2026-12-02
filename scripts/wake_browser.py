"""Open Streamlit / Hugging Face apps in a real browser so the visit counts as traffic.

If an app is already asleep, click its wake-up button and wait for it to boot.
Results are sent back to the KeepAlive edge function.

Usage: python scripts/wake_browser.py due.json
Env:   KEEPALIVE_URL, CRON_SECRET
"""

import json
import os
import re
import sys
import time
import urllib.request

from playwright.sync_api import sync_playwright

# Text on the sleep screens of Streamlit Community Cloud and Hugging Face Spaces.
WAKE_BUTTON = re.compile(r"get this app back up|restart this space", re.IGNORECASE)

STAY_SECONDS = 15  # keep the page open so the session registers as a visit
BOOT_SECONDS = 60  # time to let a sleeping app start after clicking wake


def find_wake_button(page):
    """The sleep screen can be in the main page or inside the app iframe."""
    for frame in page.frames:
        button = frame.get_by_role("button", name=WAKE_BUTTON)
        if button.count() > 0:
            return button.first
    return None


def visit(page, url):
    started = time.time()
    page.goto(url, wait_until="domcontentloaded", timeout=60_000)
    page.wait_for_timeout(5_000)

    button = find_wake_button(page)
    if button:
        button.click()
        page.wait_for_timeout(BOOT_SECONDS * 1000)
        message = "Was asleep, clicked wake up"
    else:
        page.wait_for_timeout(STAY_SECONDS * 1000)
        message = None

    latency_ms = int((time.time() - started) * 1000)
    return {"status": "success", "latency_ms": latency_ms, "message": message}


def report(results):
    request = urllib.request.Request(
        os.environ["KEEPALIVE_URL"],
        data=json.dumps({"action": "report", "results": results}).encode(),
        headers={"Content-Type": "application/json", "x-cron-secret": os.environ["CRON_SECRET"]},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        print("Reported:", response.read().decode())


def main():
    with open(sys.argv[1]) as f:
        targets = json.load(f)["targets"]

    results = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for target in targets:
            page = browser.new_page()
            try:
                result = visit(page, target["url"])
            except Exception as error:  # one broken app should not stop the others
                result = {"status": "error", "latency_ms": 0, "message": str(error).splitlines()[0][:300]}
            finally:
                page.close()
            print(target["url"], "->", result)
            results.append({"id": target["id"], **result})
        browser.close()

    report(results)


if __name__ == "__main__":
    main()
