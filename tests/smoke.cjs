const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const nodes=new Map();const node=s=>{if(!nodes.has(s))nodes.set(s,{innerHTML:'',textContent:'',style:{},showModal(){},close(){},click(){}});return nodes.get(s)};
const ctx=vm.createContext({console,setTimeout,clearTimeout,localStorage:{getItem:()=>null,setItem(){}},document:{querySelector:node,addEventListener(){}},confirm:()=>true});
vm.runInContext(fs.readFileSync('app.js','utf8'),ctx);
const run=s=>vm.runInContext(s,ctx);
assert.equal(run('valid(state)'),true);
for(const p of ['dashboard','countries','players','diplomacy','challenges','history','settings','ranking','adventures','fairplay']){run(`page='${p}';render()`);assert.ok(node('#app').innerHTML.length>400)}
run("action('next')");assert.equal(run('state.day'),2);assert.equal(run('country(3).food'),80);assert.equal(run('country(1).food'),85);
run("action('farm:1')");assert.equal(run('country(1).buildings'),1);assert.equal(run('country(1).money'),1100);
run("role='یسنا';action('expand:3')");assert.equal(run('country(3).land'),4);
run("role='آراد';action('expand:3')");assert.equal(run('country(3).land'),5);
run("role='admin';state.day=4;state.fair.consents['1-2']=['یسنا','سامیار'];action('relation:1:2');submit({reason:'اختلاف جدی بر سر مسیر رودخانه'})");assert.equal(run('state.relations[0].status'),'war');
run("action('battle:1:2');submit({attacker:'1'})");assert.equal(run('country(1).army'),16);assert.equal(run('country(2).army'),16);
run("action('relation:1:2')");assert.equal(run('state.relations[0].status'),'peace');
run("action('challenge');submit({title:'تأمین غذا',country:'3',reward:'100'});action('complete:0')");assert.equal(run('state.challenges[0].done'),true);
run("action('death:0')");assert.equal(run('state.players[0].alive'),true);run('state.players[0].alive=false');
run("action('revive:0');submit({nick:'آذر دوم'})");assert.equal(run('state.players[0].alive'),true);
assert.equal(run('valid(state)'),true);assert.equal(run("esc('<script>')"),'&lt;script&gt;');
console.log('PASS: all views, daily economy, shared treasury, permissions, construction, war/peace, battle, challenge, death/succession, validation, escaping');

run("role='admin';action('accept:builder');submit({country:'1'});country(1).buildings=2;action('claim:0')");assert.equal(run('country(1).fame'),100);
const money=run('country(1).money');run("action('claim:0')");assert.equal(run('country(1).money'),money);
run("action('accept:harvest');submit({country:'2'});state.day+=6;country(2).food=200;action('claim:1')");assert.equal(run('state.adventures[1].claimed'),false);
assert.equal(run('valid(state)'),true);console.log('PASS: objective missions, no double reward, deadline expiry, strategic battles and ranking');

// Safety charter checks, isolated from the earlier economy scenario.
run("state=initial();season();charter();role='admin';action('relation:1:2')");assert.equal(run('state.relations.length'),0);
run("state.day=4;state.fair.consents['1-2']=['یسنا'];action('relation:1:2')");assert.equal(run('state.relations.length'),0);
run("state.fair.consents['1-2'].push('سامیار');action('relation:1:2');submit({reason:'اختلاف داستانی برای مسیر مهاجرت'})");assert.equal(run('state.relations[0].status'),'war');
run("action('battle:1:2');submit({attacker:'2'})");assert.equal(run('state.fair.captives.length'),1);assert.equal(run('state.fair.captives[0].count'),3);assert.equal(run('state.fair.lastBattle[1]'),4);
const treasury=run('country(1).money');run("action('battle:1:2')");assert.equal(run('country(1).money'),treasury);
run("action('pause');action('next');action('farm:1')");assert.equal(run('state.day'),4);assert.equal(run('country(1).buildings'),0);
run("action('pause');action('next');action('next')");assert.equal(run('state.fair.captives.length'),0);assert.equal(run('country(2).army'),19);
run("state.fair.consents['1-3']=['یسنا','رادمان']");assert.equal(run('readyConsent(1,3)'),false);run("state.fair.consents['1-3'].push('آراد')");assert.equal(run('readyConsent(1,3)'),true);
assert.equal(run('valid(state)'),true);run('state.fair.captives.push({owner:1,holder:1,count:99,until:5})');assert.equal(run('valid(state)'),false);run('state.fair.captives.pop()');
console.log('PASS: early protection, individual consent, both teammates, attacker selection, limited captivity, cooldown, pause, automatic release, safe backup validation');
run("state=initial();season();charter();state.day=8;state.relations=[{a:1,b:2,status:'war'}];state.fair.captives=[{owner:1,holder:2,count:2,until:10}];role='یسنا';action('release:0')");assert.equal(run('state.fair.captives.length'),1);
run("role='admin';action('relation:1:2')");assert.equal(run('state.fair.captives.length'),0);assert.equal(run('country(1).army'),22);
run("state.fair.captives=[{owner:2,holder:3,count:1,until:10}];action('release:0')");assert.equal(run('state.fair.captives.length'),0);
console.log('PASS: peace release, unconditional release, non-admin cannot release');
run("state=initial();season();charter();storyState();role='admin';page='story';render()");assert.ok(node('#app').innerHTML.includes('سرنوشت'));
const incident="{name:'یسنا',host:'2',scene:'border',choice:'surrender',exit:'no',rescue:'no',severity:'fatal'}";
assert.equal(run(`judgeStory(${incident}).result`),'warning');run("state.story.warnings.push({name:'یسنا',host:2})");assert.equal(run(`judgeStory(${incident}).result`),'capture');assert.equal(run(`judgeStory({...${incident},exit:'yes'}).result`),'safe');
assert.equal(run(`judgeStory({...${incident},scene:'hazard'}).result`),'safe');run("state.story.permissions.push('یسنا')");assert.equal(run(`judgeStory({...${incident},scene:'hazard'}).result`),'death');assert.equal(run(`judgeStory({...${incident},scene:'hazard',rescue:'yes'}).result`),'safe');
run("state.day=7;state.relations=[{a:1,b:2,status:'war'}];state.story.defeats={1:7,opponent1:2}");assert.equal(run(`judgeStory({...${incident},scene:'war',choice:'stand'}).result`),'death');assert.equal(run(`judgeStory({...${incident},scene:'war',choice:'surrender'}).result`),'capture');assert.equal(run(`judgeStory({...${incident},scene:'war',choice:'retreat',exit:'yes'}).result`),'safe');
run("state.story.permissions=[]");assert.equal(run(`judgeStory({...${incident},scene:'war',choice:'stand'}).result`),'capture');run("state.story.prisoners=[{name:'یسنا',holder:2,until:9}]");assert.throws(()=>run(`judgeStory({...${incident},scene:'war',choice:'stand'})`));assert.equal(run('valid(state)'),true);
run("action('next');action('next')");assert.equal(run('state.story.prisoners.length'),0);
run("state.story.resolved['یسنا']=state.day;state.story.defeats[1]=state.day");assert.throws(()=>run(`judgeStory({...${incident},scene:'war'})`));
console.log('PASS: story rules: warning/capture/escape, consent-gated death, surrender, rescue, prisoner protection, automatic release, repeat adjudication blocked');
