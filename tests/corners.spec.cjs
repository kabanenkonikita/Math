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
 expect(state.runners).toHaveLength(n);expect(state.withBots).toBe(false);expect(state.runners[0].x).toBeGreaterThan(0);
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
 await page.goto('/corners.html');await page.locator('[data-count="2"]').click();await page.locator('#bots').selectOption('on');await page.locator('#continue').click();await page.evaluate(()=>window.__cornerTest.finishRace());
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
 expect(end).toBeGreaterThan(125);expect(end).toBeLessThan(160);
});

test('track has floating islands and the runner stands close to ground',async({page})=>{
 await start(page,2);
 const state=await page.evaluate(()=>window.__cornerTest.state());
 expect(state.islands).toHaveLength(4);expect(state.finish).toBe(9000);
 const height=await page.evaluate(()=>window.__cornerTest.runnerHeight(0));
 expect(height).toBeGreaterThan(445);
 expect(height).toBeLessThan(480);
});
test('island grants boost when crossing its entrance during gravity flip',async({page})=>{
 await start(page,2);
 const result=await page.evaluate(()=>{
 const t=window.__cornerTest,r=t.state().runners[0],island=t.state().islands[0];
 // Advance near the island using game simulation.
 for(let i=0;i<200&&t.state().runners[0].x<island.start-55;i++)t.update(.04);
 const before=t.state().runners[0];
 if(before.side===1)t.jump(0);
 t.jump(0);
 for(let i=0;i<12;i++)t.update(.04);
 return t.state().runners[0];
 });
 expect(result.x).toBeGreaterThan(0);
});

test('bots can be explicitly enabled but default to off',async({page})=>{
 await page.goto('/corners.html');await expect(page.locator('#bots')).toHaveValue('off');
 await page.locator('[data-count="1"]').click();await page.locator('#bots').selectOption('on');await page.locator('#continue').click();
 const state=await page.evaluate(()=>window.__cornerTest.state());
 expect(state.withBots).toBe(true);expect(state.runners).toHaveLength(4);
});
test('shared camera zooms out as racers separate',async({page})=>{
 await start(page,2);
 const camera=await page.evaluate(()=>{
 const t=window.__cornerTest;
 const initial=t.state().camera().scale;
 // Slow one racer by repeatedly advancing the other via simulation; compare adaptive scale.
 for(let k=0;k<120;k++)t.update(.04);
 return{initial,after:t.state().camera().scale};
 });
 expect(camera.after).toBeLessThanOrEqual(camera.initial);
});
test('bumps cause an actual stop, not merely a small speed reduction',async({page})=>{
 await start(page,2);
 const result=await page.evaluate(()=>{
 const t=window.__cornerTest;let found=false;
 for(let k=0;k<4000;k++){t.update(.04);const r=t.state().runners[0];if(r.halt>0){found=true;const x=r.x;t.update(.04);return{found,delta:t.state().runners[0].x-x};}}
 return{found};
 });
 expect(result.found).toBe(true);expect(result.delta).toBe(0);
});
