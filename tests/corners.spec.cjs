const {test,expect}=require('@playwright/test');
async function start(page,count=2,mode='shared'){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/corners.html');await page.locator('[data-count="'+count+'"]').click();await page.locator('#mode').selectOption(mode);await page.locator('#continue').click();
 await expect(page.locator('#overlay')).toBeHidden();return errors;
}
for(const n of [1,2,3,4])for(const mode of ['shared','separate']){
 test(n+' players '+mode+' starts, all runners move, no JS errors',async({page})=>{
 const errors=await start(page,n,mode);
 await page.waitForTimeout(280);
 const state=await page.evaluate(()=>window.__cornerTest.state());
 expect(state.count).toBe(n);expect(state.mode).toBe(mode);expect(state.features).toBeGreaterThan(15);
 expect(state.runners).toHaveLength(4);expect(state.runners[0].x).toBeGreaterThan(0);
 expect(errors).toEqual([]);
 });
}
test('jump toggles gravity only for the selected human, never kills',async({page})=>{
 await start(page,2);const before=await page.evaluate(()=>window.__cornerTest.state().runners.map(r=>r.side));
 const changed=await page.evaluate(()=>window.__cornerTest.jump(0));
 const after=await page.evaluate(()=>window.__cornerTest.state().runners.map(r=>r.side));
 expect(changed).toBe(true);expect(after[0]).toBe(1-before[0]);expect(after.slice(1)).toEqual(before.slice(1));
 expect(await page.evaluate(()=>window.__cornerTest.jump(3))).toBe(false);
});
test('race finishes, last human receives question, answer allows rematch',async({page})=>{
 await start(page,4);await page.evaluate(()=>window.__cornerTest.finishRace());
 await expect(page.locator('#overlay')).toBeVisible();await expect(page.locator('#title')).toContainText('Игрок 4');
 const q=await page.evaluate(()=>window.__cornerTest.state().question);expect(q.options).toHaveLength(4);
 await page.evaluate(v=>window.__cornerTest.answer(v),q.options.find(x=>x!==q.answer));
 await expect(page.locator('#feedback')).toContainText('Попробуй');
 await page.evaluate(v=>window.__cornerTest.answer(v),q.answer);
 await page.locator('#continue').click();await expect(page.locator('#overlay')).toBeHidden();
 expect((await page.evaluate(()=>window.__cornerTest.state())).ranking).toEqual([]);
});
test('last bot does not force a human to answer',async({page})=>{
 await start(page,2);await page.evaluate(()=>window.__cornerTest.finishRace());
 await expect(page.locator('#title')).toContainText('Гонка завершена');
 await expect(page.locator('#quiz')).toBeHidden();
});
test('main menu links to racing game',async({page})=>{
 await page.goto('/');await expect(page.locator('#appLoader')).toBeHidden({timeout:12000});
 await expect(page.locator('a[href="corners.html"]')).toBeVisible();
});

test('gravity flip animates smoothly instead of teleporting',async({page})=>{
 await start(page,2);
 const before=await page.evaluate(()=>window.__cornerTest.state().runners[0]);
 expect(before.side).toBe(0);
 await page.evaluate(()=>window.__cornerTest.jump(0));
 const started=await page.evaluate(()=>({state:window.__cornerTest.state(),height:window.__cornerTest.runnerHeight(0)}));
 expect(started.state.runners[0].transition).toBeGreaterThan(.4);
 expect(started.height).toBeGreaterThan(300);
 await page.evaluate(()=>window.__cornerTest.update(.24));
 const mid=await page.evaluate(()=>window.__cornerTest.runnerHeight(0));
 expect(mid).toBeLessThan(started.height);
 expect(mid).toBeGreaterThan(130);
 await page.evaluate(()=>window.__cornerTest.update(.25));
 const end=await page.evaluate(()=>window.__cornerTest.runnerHeight(0));
 expect(end).toBeCloseTo(170,0);
});
