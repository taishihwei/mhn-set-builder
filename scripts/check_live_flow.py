import asyncio
from playwright.async_api import async_playwright

URL = "https://taishihwei.github.io/mhn-set-builder/"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 1440, "height": 1000})
        page = await ctx.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(URL, wait_until="networkidle")
        await page.wait_for_timeout(1500)
        # 開啟武器選擇
        await page.get_by_text("選擇武器").first.click()
        await page.wait_for_timeout(800)
        # 選第一把武器
        cards = page.locator(".picker-item, .weapon-item, button:has-text('骨')")
        print("picker items:", await cards.count())
        await cards.first.click()
        await page.wait_for_timeout(800)
        txt = await page.inner_text("body")
        print("errs:", errs[:3])
        print("技能合計區塊:", "技能合計" in txt)
        await page.screenshot(path="/home/ubuntu/mhnbuild/shots/live-weapon.png")
        # 魔物圖鑑
        await page.get_by_role("button", name="魔物圖鑑", exact=True).click()
        await page.wait_for_timeout(800)
        m = await page.inner_text("body")
        print("魔物數:", m.count("弱點"))
        await page.screenshot(path="/home/ubuntu/mhnbuild/shots/live-monsters.png")
        await b.close()

asyncio.run(main())
