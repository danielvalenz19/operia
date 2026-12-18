import {chromium} from '@playwright/test'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({channel:'chrome',headless:true})
try {
for (let width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:width>500?940:875}})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('request',req=>{if(req.url().startsWith('http'))errors.push(req.url())})
 await page.goto(pathToFileURL(resolve('entrega/Reproducir.html')).href)
 await page.waitForFunction(()=>document.querySelector('video').readyState>=1)
 const v=page.locator('video')
 assert(Math.abs(await v.evaluate(e=>e.duration)-906.87)<.2)
 await page.waitForFunction(()=>document.querySelector('track').track.cues?.length===249)
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await page.screenshot({path:'trabajo/sala-'+width+'.png',fullPage:true})
 const buttons=page.locator('nav button')
 assert.equal(await buttons.count(),10)
 for (let i of [5,6,9,0]){
  await buttons.nth(i).click()
  await page.waitForFunction(i=>document.querySelectorAll('nav button')[i].getAttribute('aria-current')==='step'&&!document.querySelector('video').paused&&!document.querySelector('video').seeking,i)
  await page.waitForFunction(()=>document.querySelector('track').track.activeCues?.length>0)
  if(i===5)await page.screenshot({path:'trabajo/sala-activa-'+width+'.png'})
 }
 await page.locator('#cc').click()
 assert.equal(await page.evaluate(()=>document.querySelector('track').track.mode),'disabled')
 assert.deepEqual(errors,[]);console.log('Vista y reproducción verificadas',width);await page.close()
}
}finally{await browser.close()}
