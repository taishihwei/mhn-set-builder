import asyncio
from playwright.async_api import async_playwright

URL = "https://taishihwei.github.io/mhn-set-builder/"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        page = await ctx.new_page()
        errs = []
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(URL, wait_until="networkidle")
        await page.wait_for_timeout(2500)
        await page.screenshot(path="/home/ubuntu/mhnbuild/shots/live-mobile.png", full_page=False)
        txt = await page.inner_text("body")
        print("console errors:", errs[:5])
        print("has 防禦力:", "防禦" in txt, "| has 技能:", "技能" in txt)
        # desktop
        ctx2 = await b.new_context(viewport={"width": 1440, "height": 1000})
        p2 = await ctx2.new_page()
        await p2.goto(URL, wait_until="networkidle")
        await p2.wait_for_timeout(2500)
        await p2.screenshot(path="/home/ubuntu/mhnbuild/shots/live-desktop.png")
        await b.close()

asyncio.run(main())
