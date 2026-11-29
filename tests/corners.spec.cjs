const {test,expect,devices}=require('@playwright/test');
for(const n of [1,2,3,4]){
 test('four corners: start with '+n+' player(s)',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/corners.html');
 await expect(page.locator('#continue')).toBeDisabled();
 await page.locator('[data-count="'+n+'"]').click();
 await expect(page.locator('#continue')).toBeEnabled();
 await page.locator('#continue').click();
 await expect(page.locator('#overlay')).toBeHidden();
 expect((await page.evaluate(()=>window.__cornerTest.state())).count).toBe(n);
 expect(errors).toEqual([]);
 });
}
test('loser must solve a problem before the round continues',async({page})=>{
 await page.goto('/corners.html');await page.locator('[data-count="2"]').click();await page.locator('#continue').click();
 await page.evaluate(()=>window.__cornerTest.miss(0));
 await expect(page.locator('#overlay')).toBeVisible();
 await expect(page.locator('#title')).toContainText('Красный');
 const q=await page.evaluate(()=>window.__cornerTest.state().question);
 expect(q.options).toHaveLength(4);
 await page.evaluate(v=>window.__cornerTest.answer(v),q.options.find(v=>v!==q.answer));
 await expect(page.locator('#feedback')).toContainText('Попробуй');
 await page.evaluate(v=>window.__cornerTest.answer(v),q.answer);
 await expect(page.locator('#continue')).toBeVisible();
 await page.locator('#continue').click();await expect(page.locator('#overlay')).toBeHidden();
});
test('bot missing a ball does not force a human to solve its question',async({page})=>{
 await page.goto('/corners.html');await page.locator('[data-count="1"]').click();await page.locator('#continue').click();
 await page.evaluate(()=>window.__cornerTest.miss(3));
 await expect(page.locator('#overlay')).toBeHidden();
 await expect.poll(()=>page.evaluate(()=>window.__cornerTest.state().phase),{timeout:3000}).toBe('play');
});
test('all collection topics are represented in the question bank',async({page})=>{
 await page.goto('/corners.html');
 const content=await page.locator('script').last().textContent();
 for(const topic of ['arithmetic','multiply','divide','negative','modulus','powers','factorial','fibonacci','coordinate','signs','percent','fraction','geometry','area','volume','angles','equation','sequence','prime','rounding'])expect(content).toContain(topic+':');
});
test('new game is linked in Math home',async({page})=>{
 await page.goto('/');await expect(page.locator('#appLoader')).toBeHidden({timeout:12000});
 await expect(page.locator('a[href="corners.html"]')).toBeVisible();
});

test('ball can target all four corners and changes axis after successful returns',async({page})=>{
 await page.goto('/corners.html');await page.locator('[data-count="4"]').click();await page.locator('#continue').click();
 const seen=await page.evaluate(()=>{
  const api=window.__cornerTest;const corners=new Set();const paths=new Set();
  for(let i=0;i<120;i++){api.serve();let state=api.state();corners.add(state.target);
   for(let j=0;j<8;j++){api.reflect(state.target);state=api.state();corners.add(state.target);
    paths.add(Math.sign(state.ball.vx)+','+Math.sign(state.ball.vy));}
  }
  return {corners:[...corners],paths:[...paths]};
 });
 expect(seen.corners.sort()).toEqual([0,1,2,3]);
 expect(seen.paths.length).toBeGreaterThanOrEqual(4);
});

test('racing game: touching a player quadrant changes only their lane',async({page})=>{
 await page.goto('/corners.html');await page.locator('[data-count="4"]').click();await page.locator('#continue').click();
 const before=await page.evaluate(()=>window.__cornerTest.state().runners.map(r=>r.lane));
 await page.evaluate(()=>window.__cornerTest.press(2));
 const after=await page.evaluate(()=>window.__cornerTest.state().runners.map(r=>r.lane));
 expect(after[2]).toBe(1-before[2]);
 for(const i of [0,1,3])expect(after[i]).toBe(before[i]);
});
test('racing game: obstacle course advances in active gameplay',async({page})=>{
 await page.goto('/corners.html');await page.locator('[data-count="1"]').click();await page.locator('#continue').click();
 await page.waitForTimeout(450);
 const state=await page.evaluate(()=>window.__cornerTest.state());
 expect(state.runners[0].meters).toBeGreaterThan(0);
});
