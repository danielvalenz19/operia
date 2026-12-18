import {chromium} from '@playwright/test'
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width:1320,height:900},deviceScaleFactor:2})
await page.goto('http://localhost:3086/ayuda')
await page.evaluate(()=>document.fonts.ready)
await page.waitForTimeout(600)
await page.screenshot({path:'recursos/pantallas/ayuda.png'})
await browser.close()
