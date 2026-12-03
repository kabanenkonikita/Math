const {test,expect,devices}=require('@playwright/test');
test('new two-player Pong is accessible from main menu',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');await expect(page.locator('#appLoader')).toBeHidden({timeout:12000});
 const link=page.locator('a[href="duel.html"]');await expect(link).toBeVisible();await link.click();
 await expect(page).toHaveURL(/duel\.html/);await expect(page.locator('#continue')).toBeVisible();
 expect(errors).toEqual([]);
});
test('Pong: losing player answers before rally resumes, score persists',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/duel.html');
 await page.locator('#continue').click();await expect(page.locator('#overlay')).toBeHidden();
 await page.evaluate(()=>window.__duelTest.forceMiss(0));
 await expect(page.locator('#title')).toContainText('Игрок 1');
 await expect(page.locator('#s2')).toHaveText('1');
 await expect(page.locator('#continue')).toBeHidden();
 const question=await page.evaluate(()=>window.__duelTest.getState().question);
 await page.evaluate(a=>window.__duelTest.answer(a),question.options.find(x=>x!==question.answer));
 await expect(page.locator('#feedback')).toContainText('Попробуй');
 await page.evaluate(a=>window.__duelTest.answer(a),question.answer);
 await expect(page.locator('#continue')).toBeVisible();
 await page.locator('#continue').click();await expect(page.locator('#overlay')).toBeHidden();
 expect((await page.evaluate(()=>window.__duelTest.getState())).scores).toEqual([0,1]);
 expect(errors).toEqual([]);
});
test('Pong: seven points ends match after last math question',async({page})=>{
 await page.goto('/duel.html');await page.locator('#continue').click();
 for(let i=0;i<7;i++){await page.evaluate(()=>window.__duelTest.forceMiss(0));const q=await page.evaluate(()=>window.__duelTest.getState().question);await page.evaluate(a=>window.__duelTest.answer(a),q.answer);await page.locator('#continue').click();}
 await expect(page.locator('#title')).toContainText('Победил Игрок 2');
 await expect(page.locator('#s2')).toHaveText('7');
});
test('Pong: simultaneous touch input moves two separate paddles',async({browser})=>{
 const context=await browser.newContext({...devices['iPhone 13']});const page=await context.newPage();
 await page.goto('/duel.html');await page.locator('#continue').click();
 const result=await page.evaluate(()=>{
 const canvas=document.querySelector('#field'),rect=canvas.getBoundingClientRect();
 const send=(type,id,x,y)=>canvas.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:id,clientX:rect.left+rect.width*x,clientY:rect.top+rect.height*y,pointerType:'touch'}));
 const before=window.__duelTest.getState().paddles;
 send('pointerdown',101,.2,.15);send('pointerdown',102,.8,.85);
 send('pointermove',101,.2,.25);send('pointermove',102,.8,.75);
 const after=window.__duelTest.getState().paddles;
 send('pointerup',101,.2,.25);send('pointerup',102,.8,.75);
 return{before,after};
 });expect(result.after[0]).toBeLessThan(result.before[0]);expect(result.after[1]).toBeGreaterThan(result.before[1]);
 await context.close();
});

for(const stage of ['start','play','question','answered','finished']){
 test('Pong: Home accessible immediately in '+stage+' state',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/duel.html');
  if(stage!=='start')await page.locator('#continue').click();
  if(stage==='question'||stage==='answered')await page.evaluate(()=>window.__duelTest.forceMiss(0));
  if(stage==='answered')await page.evaluate(()=>{const q=window.__duelTest.getState().question;window.__duelTest.answer(q.answer)});
  if(stage==='finished')for(let i=0;i<7;i++){await page.evaluate(()=>window.__duelTest.forceMiss(0));const q=await page.evaluate(()=>window.__duelTest.getState().question);await page.evaluate(a=>window.__duelTest.answer(a),q.answer);await page.locator('#continue').click()}
  const home=page.locator('#duelHome');await expect(home).toBeVisible();
  await expect(home).toBeEnabled();await home.click();
  await expect(page).toHaveURL(/(?:\/|\/index\.html)$/);
  await expect(page.locator('#go')).toBeVisible({timeout:12000});
  expect(errors).toEqual([]);
 });
}
