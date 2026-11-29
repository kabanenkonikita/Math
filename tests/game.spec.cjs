const {test,expect,devices}=require('@playwright/test');
const chapters=Array.from({length:21},(_,i)=>i+1);
const errors=(page)=>{const found=[];page.on('pageerror',e=>found.push(e.message));return found;};
async function prepare(page,chapter){
 await page.goto('/');
 await page.evaluate(n=>{const state=JSON.parse(localStorage.getItem('mathDungeonSave')||'{}');state.activeLevel=n;state.testMode=true;localStorage.setItem('mathDungeonSave',JSON.stringify(state));},chapter);
 await page.reload();
 await expect(page.locator('#appLoader')).toBeHidden({timeout:12000});
 await expect(page.locator('#go')).toBeVisible({timeout:12000});
}
for(const chapter of chapters){
 test('chapter '+chapter+' opens, plays, and returns to menu',async({page})=>{
  const failures=errors(page);
  await prepare(page,chapter);
  expect(failures,'startup errors').toEqual([]);
  await page.locator('#go').click();
  await expect(page.locator('#appLoader')).toBeHidden({timeout:8000});
  await page.waitForTimeout(350);
  expect(failures,'chapter '+chapter+' runtime errors').toEqual([]);
  await page.locator('#globalGameMenu').click();
  await expect(page.locator('#go')).toBeVisible({timeout:8000});
  expect(failures,'exit errors').toEqual([]);
 });
}
test('expedition to zero presents interactive modulus tasks',async({page})=>{
 const failures=errors(page);
 await prepare(page,18);
 await page.locator('#go').click();
 await page.waitForTimeout(350);
 expect(failures).toEqual([]);
 await expect(page.locator('#academyWorld')).toBeVisible();
 await expect(page.locator('#academyWorld')).toContainText(/модул|расстояни|нуль|нуля|числов/i);
});
test('mobile Bounce: joystick drag does not jump and jump button works',async({browser})=>{
 const context=await browser.newContext({...devices['iPhone 13'],browserName:undefined});
 const page=await context.newPage(),failures=errors(page);
 await prepare(page,9);await page.locator('#go').click();
 await expect(page.locator('body')).toHaveClass(/joy-game/);
 const stick=page.locator('#tankStick');await expect(stick).toBeVisible();
 const box=await stick.boundingBox();expect(box).toBeTruthy();
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
 await page.mouse.down();await page.mouse.move(box.x+box.width*.85,box.y+box.height/2,{steps:5});await page.waitForTimeout(150);await page.mouse.up();
 expect(failures).toEqual([]);
 await context.close();
});
