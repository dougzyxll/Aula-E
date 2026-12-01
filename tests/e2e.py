"""Driver de CI da mesma suíte de navegador que pode ser executada manualmente."""
import os
import re
import subprocess
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as store:
    env = {**os.environ, "DATA_DIR": store, "NODE_ENV": "test", "DEMO_MODE": "true",
           "AULAE_BROWSER_TESTS": "true", "HOST": "127.0.0.1", "PORT": "0", "DB_ENGINE": "",
           "DATABASE_URL": "", "COOKIE_SECURE": "false", "OPENAI_API_KEY": "", "SMTP_URL": "", "JITSI_HOST": ""}
    server = subprocess.Popen(["node", "server.js"], cwd=root, env=env, stdout=subprocess.PIPE, text=True)
    try:
        base = re.search(r"http://\S+", server.stdout.readline()).group()
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
            page = browser.new_page(viewport={"width": 1440, "height": 900}, locale="pt-BR")
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(base + "/__qa")
            page.get_by_role("button", name="Executar fluxos no navegador").click()
            page.locator("#status[data-result]").wait_for(timeout=90000)
            print(page.locator("#steps").inner_text())
            expect(page.locator("#status")).to_have_attribute("data-result", "pass")
            assert not errors, errors
            browser.close()
    finally:
        server.terminate()
        server.wait(timeout=10)
