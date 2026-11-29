const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
test('all inline scripts compile',()=>{
 const scripts=[...html.matchAll(/<script(?:\\s[^>]*)?>([\\s\\S]*?)<\\/script>/g)];
 assert.ok(scripts.length>=3);
 scripts.forEach(([_,code],i)=>assert.doesNotThrow(()=>new vm.Script(code,{filename:'index.html#script-'+i})));
});
test('all 21 chapters are registered',()=>{
 const names=html.match(/const chapterNames=\\[([\\s\\S]*?)\\];/);
 assert.ok(names,'chapter names registry');
 const items=[...names[1].matchAll(/'[^']*'/g)];
 assert.equal(items.length,22,'empty entry + 21 chapters');
});
test('start and exit menu handlers remain wired',()=>{
 for(const text of ["function intro()","panel.querySelector('#go').onclick","function changeLevel(n)","function hideAppLoader()","function resetAllGameTouches()","id=\"globalGameMenu\""])assert.ok(html.includes(text),text);
});
test('mobile Bounce joystick moves player, jump remains explicit',()=>{
 assert.match(html,/const direction=isTouchDevice&&Math\\.abs\\(tankJoy\\.x\\)/);
 assert.match(html,/const vertical=isTouchDevice&&Math\\.abs\\(tankJoy\\.y\\)/);
 assert.match(html,/level===9&&e\\.code==='Space'/);
 assert.match(html,/level===9&&!isTouchDevice&&!paused&&!dead/);
});
test('geometry dash does not receive joystick',()=>{
 assert.match(html,/\\[1,2,6,7,9,11\\]\\.includes\\(level\\)/);
});
test('flappy stations have wide capture and auto-entry',()=>{
 assert.match(html,/Math\\.abs\\(portalX-playerX\\)<78/);
 assert.match(html,/Math\\.abs\\(portalY-skyY\\)</);
});
test('academy includes expedition to zero and modulus tasks',()=>{
 assert.ok(html.includes("if(level===18){const t=(n,kind='distance')=>({type:'modulus'"));
 assert.ok(html.includes("else if(task.type==='modulus')content=acModulusView(task,w)"));
});
test('no startup handler on dynamically generated tankStick',()=>{
 assert.doesNotMatch(html,/document\\.querySelector\\('#tankStick'\\)\\.addEventListener/);
});
