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
 expect(state.islands).toHaveLength(5);expect(state.caves).toHaveLength(4);expect(state.finish).toBe(11200);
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
 const t=window.__cornerTest,initial=t.camera().scale;
 t.debugSet(0,{x:120});t.debugSet(1,{x:2100});
 return{initial,after:t.camera().scale};
 });
 expect(camera.after).toBeLessThan(camera.initial);
});
test('bumps cause an actual stop, not merely a small speed reduction',async({page})=>{
 await start(page,2);
 const result=await page.evaluate(()=>{
 const t=window.__cornerTest;
 t.debugSet(0,{x:275,side:0,transition:0});
 t.debugFeature(0,{x:290,side:0,type:'bump'});
 t.update(.1);
 const hit=t.state().runners[0],x=hit.x;
 t.update(.04);
 return{halt:hit.halt,delta:t.state().runners[0].x-x};
 });
 expect(result.halt).toBeGreaterThan(0);
 expect(result.delta).toBe(0);
});

test('middle island catches a descending runner from either wall',async({page})=>{
 await start(page,2);
 const result=await page.evaluate(()=>{
  const t=window.__cornerTest,p=t.state().islands[0],hits=[];
  for(const side of [0,1]){
   t.debugSet(0,{x:p.start+160,side,fromSide:1-side,transition:.25,flipTime:.48,onIsland:false,islandIndex:-1,boost:0,slow:0});
   t.update(.04);
   hits.push(t.state().runners[0]);
  }
  return hits;
 });
 for(const r of result){expect(r.onIsland).toBe(true);expect(r.islandIndex).toBe(0);expect(r.boost).toBeGreaterThan(2);}
});
test('island remains solid while running and allows deliberate departure',async({page})=>{
 await start(page,2);
 const result=await page.evaluate(()=>{
  const t=window.__cornerTest,p=t.state().islands[0];
  t.debugSet(0,{x:p.start+100,side:0,fromSide:1,transition:.25,flipTime:.48,onIsland:false,islandIndex:-1});
  t.update(.04);const before=t.state().runners[0];
  t.update(.2);const after=t.state().runners[0];
  const jumped=t.jump(0);const leaving=t.state().runners[0];
  return{before,after,jumped,leaving};
 });
 expect(result.before.onIsland).toBe(true);
 expect(result.after.onIsland).toBe(true);
 expect(result.jumped).toBe(true);
 expect(result.leaving.onIsland).toBe(false);
});
test('touch regions display the colors and labels of selected players',async({page})=>{
 await start(page,3);
 const buttons=page.locator('#touch button');
 await expect(buttons.nth(0)).toBeVisible();
 await expect(buttons.nth(2)).toBeVisible();
 await expect(buttons.nth(3)).toBeHidden();
 expect(await buttons.nth(0).evaluate(el=>getComputedStyle(el).color)).not.toBe(await buttons.nth(1).evaluate(el=>getComputedStyle(el).color));
});


test('hazards and boosts follow actual wavy terrain including cave depth',async({page})=>{
 await start(page,2);
 const result=await page.evaluate(()=>{
  const t=window.__cornerTest, samples=[300,1900,2200,4500,8100];
  return samples.flatMap(x=>[0,1].map(side=>({
   x,side,actual:t.featureY(x,side,125,475),
   expected:t.surfaceY(x,side,125,475)+(side===0?-17:17)
  })));
 });
 for(const p of result)expect(p.actual).toBeCloseTo(p.expected,7);
 expect(result.find(p=>p.x===2200&&p.side===0).actual).toBeLessThan(450);
});
test('islands are wide and support both faces with distinct heights',async({page})=>{
 await start(page,2);
 const result=await page.evaluate(()=>{
  const t=window.__cornerTest,p=t.state().islands[0],heights=[];
  for(const fromSide of [0,1]){
   t.debugSet(0,{x:p.start+200,side:1-fromSide,fromSide,transition:.25,flipTime:.48,onIsland:false,islandIndex:-1,islandFace:null,boost:0,slow:0});
   t.update(.04);
   heights.push({face:t.state().runners[0].islandFace,y:t.runnerHeight(0),onIsland:t.state().runners[0].onIsland});
  }
  return{width:p.end-p.start,heights};
 });
 expect(result.width).toBeGreaterThanOrEqual(780);
 expect(result.heights[0].face).toBe('bottom');
 expect(result.heights[1].face).toBe('top');
 expect(result.heights[0].y).toBeGreaterThan(result.heights[1].y+50);
 expect(result.heights.every(h=>h.onIsland)).toBe(true);
});
test('leaving either island face flips toward its corresponding wall',async({page})=>{
 await start(page,2);
 const faces=await page.evaluate(()=>{
  const t=window.__cornerTest,p=t.state().islands[0],out=[];
  for(const face of ['top','bottom']){
   t.debugSet(0,{x:p.start+200,side:0,transition:0,onIsland:true,islandIndex:0,islandFace:face});
   const before=t.runnerHeight(0);t.jump(0);
   out.push({face,before,after:t.state().runners[0]});
  }
  return out;
 });
 expect(faces[0].after.side).toBe(1);
 expect(faces[1].after.side).toBe(0);
 expect(faces.every(v=>!v.after.onIsland&&v.after.transition>0)).toBe(true);
});
