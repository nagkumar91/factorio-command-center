// Agricultural science loop page (scripts/agricultural-science-loop.mjs, site/agricultural-science-loop/): the page exists after the build, is one
// entry (the first) of the left menu, shows exactly the committed strings and hashes, links the published strings, draws a map whose rectangles are
// the world origins of the blueprint files (checked against the save positions given by the owner), shows no labs on the map, and follows the
// data: a changed string, a failed report, a report for another string or a restructured README stops the build, and the committed page is a
// fresh render of the committed files. Needs neither the game nor a prototype dump.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {BUILDS,ID,TITLE,SAVE,VIEWS,FAMILY,STRING_URL,loadBuilds,verifyBuild,describe,renderPage,rev6YardOverlap,originOf,mapData,pointOf,handoffRows,supplyItems,checkSave} from '../scripts/agricultural-science-loop.mjs';
import {readmeLines} from '../scripts/vulcanus-foundry-builds.mjs';
import '../site/flight-plans.js';

const read=p=>fs.readFile(p,'utf8');
const sha=s=>createHash('sha256').update(s.trim()).digest('hex');
const catalog=JSON.parse(await read('site/data/catalog.json'));
const names=new Map([...catalog.items,...catalog.fluids].map(i=>[i.id,i.name]));
const builds=await loadBuilds();
const views=builds.map(b=>describe(b,names));
const html=await read(`site/${ID}/index.html`);
const decode=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
const text=h=>decode(h.replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ');
const nav=()=>globalThis.FlightPlans.links('../',ID);
const card=key=>html.split(`<article class="today-card agri-card`)[1+BUILDS.findIndex(b=>b.key===key)].split('</article>')[0];
const view=key=>views.find(v=>v.key===key);

test('the page exists, is the first entry of the left menu with an existing icon, and marks itself as the current page',async()=>{
 assert.equal(ID,'agricultural-science-loop');assert.equal(TITLE,'Agricultural science loop');
 const plans=globalThis.FlightPlans.plans,plan=plans.find(p=>p.id===ID);
 assert.ok(plan);assert.equal(plans[0].id,ID,'at the front of the menu');assert.equal(plan.href,`${ID}/index.html`);assert.equal(plan.label,'Agricultural science loop');
 await fs.access(`site/assets/icons/${plan.icon}.png`);
 assert.equal(new Set(plans.map(p=>p.id)).size,plans.length);
 assert.match(globalThis.FlightPlans.links('',''),new RegExp(`href="${ID}/index.html"`));
 assert.ok(html.includes(`aria-current="page" href="../${ID}/index.html"`),'the sidebar of the page marks itself');
 assert.ok(html.includes('href="../index.html"'),'back to the Command Center');
 assert.ok(html.includes(nav()),'the sidebar is the shared FlightPlans list, unchanged');
 assert.doesNotMatch(html,/https?:\/\//,'no network');
 assert.ok(await read('scripts/build.mjs').then(b=>b.includes('scripts/agricultural-science-loop.mjs')),'the build writes the page');
});

test('eight cards in build order, each with its folder; every string, hash and string link equals the committed files',async()=>{
 assert.deepEqual(BUILDS.map(b=>b.key),['01-yumako-farm','02-yumako-processing','03-jellynut-processing','04-biflux','05-nutrients','06-egg-cell','07-pack-line','08-lab-link']);
 assert.equal((html.match(/<article /g)||[]).length,8);assert.equal((html.match(/<textarea /g)||[]).length,8);assert.equal((html.match(/data-copy="/g)||[]).length,8);
 const at=k=>html.indexOf(`id="${k}"`);
 for(let i=1;i<8;i++)assert.ok(at(BUILDS[i-1].key)<at(BUILDS[i].key),'order '+BUILDS[i].key);
 for(const b of builds){
  const key=b.spec.key,dir=`blueprint-sources/${FAMILY}/${key}`,code=(await read(`${dir}/blueprint.txt`)).trim(),c=card(key);
  assert.equal(b.code,code);assert.equal(b.hash,b.m.candidateSha256);assert.equal(sha(code),b.m.candidateSha256);
  assert.equal(JSON.parse(await read(`${dir}/manifest.json`)).candidateSha256,b.hash,key+': manifest');
  assert.equal(c.match(/Blueprint SHA-256: <code>([0-9a-f]{64})<\/code>/)?.[1],b.m.candidateSha256,key+': the hash on the page');
  assert.equal(decode(c.match(/<textarea[^>]*>([\s\S]*?)<\/textarea>/)[1]),code,key+': the string on the page');
  assert.ok(c.includes(`href="${STRING_URL(key)}"`)&&c.includes(`data-copy="${key}"`));
  assert.equal(STRING_URL(key),`../sources/designed-blueprints/${FAMILY}/${key}/blueprint.txt`);
  assert.equal((await read(`site/sources/designed-blueprints/${FAMILY}/${key}/blueprint.txt`)).trim(),code,key+': the linked published string exists and is the committed one');
  assert.equal(b.report.passed,true);assert.equal(b.report.blueprintSha256,b.m.candidateSha256);
  assert.ok(html.includes(`href="#${key}"`),key+' is in the list of links at the top');
 }
 assert.equal(views.length,8);
});

test('only the egg cell says it is partially native-tested (from its native status); the others say they are natively tested',()=>{
 const partial=builds.filter(b=>b.status?.nativeProductionValidated===false).map(b=>b.spec.key);
 assert.deepEqual(partial,['06-egg-cell']);
 for(const b of builds){const c=card(b.spec.key),t=text(c);
  if(partial.includes(b.spec.key)){assert.ok(c.includes('native-status partial')&&t.includes('Partially native-tested in Factorio'),b.spec.key);assert.ok(t.includes('What did not pass'));assert.ok(html.includes('<article class="today-card agri-card partial" id="06-egg-cell"'));}
  else{assert.ok(c.includes('native-status tested')&&!t.includes('Partially native-tested'),b.spec.key);assert.ok(t.includes(`Natively tested in Factorio ${b.report.gameVersion}`));}}
 assert.equal((html.match(/class="native-status partial"/g)||[]).length,1);
 assert.ok(text(html).includes('7 of them are natively tested for exactly the string shown; egg cell is only partially native-tested'));
});

test('every card shows its size, origin, entrances and exits with tiles, and the open numbers of its README',()=>{
 for(const b of builds){
  const v=view(b.spec.key),c=text(card(b.spec.key));
  assert.ok(c.includes(`${v.size.width} × ${v.size.height} tiles (${v.size.area} tiles), ${v.size.entities} entities`),b.spec.key);
  assert.ok(c.includes(`world tile (${v.origin.x}, ${v.origin.y}) is tile (0, 0)`),b.spec.key);
  for(const line of readmeLines(b.readme,b.spec.open).map(l=>l.replace(/^\d+\.\s+/,'')))assert.ok(c.replace(/\s/g,'').includes(text(line.replace(/\*\*/g,'').replace(/`/g,'')).replace(/\s/g,'').slice(0,50)),`${b.spec.key}: open number "${line.slice(0,50)}"`);
  for(const p of [...v.inputs,...v.outputs])assert.ok(c.includes(`world (${Number.isInteger(p.cx)?p.cx:p.cx}, ${p.cy})`.replace(/\.0\b/g,'')),`${b.spec.key} ${p.id}: tile and world`);
  assert.ok(text(card(b.spec.key)).includes('Entrances and exits')&&c.includes('Open numbers'));
 }
 assert.ok(text(card('06-egg-cell')).includes('Stalled pack sink for 40 minutes'),'what did not pass is on the egg cell card');
});

test('evidence gate: a changed string, a failed report, a report for another string or a restructured README stops the build',()=>{
 const b=builds[3],parts=()=>structuredClone({m:b.m,ports:b.ports,report:b.report,code:b.code});
 assert.equal(verifyBuild(b.spec,parts()),b.m.candidateSha256);
 assert.throws(()=>verifyBuild(b.spec,{...parts(),code:b.code+'x'}),/does not match the manifest hash/);
 const failed=parts();failed.report.passed=false;assert.throws(()=>verifyBuild(b.spec,failed),/no passing native report/);
 const stale=parts();stale.report.blueprintSha256='0'.repeat(64);assert.throws(()=>verifyBuild(b.spec,stale),/no passing native report/);
 const wrong=parts();wrong.m.id='other';assert.throws(()=>verifyBuild(b.spec,wrong),/unexpected manifest/);
 const ports=parts();ports.ports.candidateSha256='0'.repeat(64);assert.throws(()=>verifyBuild(b.spec,ports),/does not match the manifest hash/);
 assert.throws(()=>describe({...b,readme:b.readme.replace('## Open numbers','## Other')},names),/no "Open numbers" section/);
});

test('stale-page check: the committed page is a fresh render of the committed blueprint files, and follows a re-released blueprint',async()=>{
 const fresh=renderPage(views,nav(),builds,await rev6YardOverlap());
 assert.equal(fresh,html,'run npm run build: the page on disk is out of date');
 const edited=structuredClone(builds.map(b=>({...b})));
 const b=edited[4];b.m={...b.m,candidateSha256:'f'.repeat(64)};b.ports={...b.ports,candidateSha256:'f'.repeat(64)};b.code='x';b.hash='f'.repeat(64);
 const page=renderPage(edited.map(x=>describe(x,names)),nav(),edited);
 assert.ok(page.includes('f'.repeat(64))&&!page.includes(builds[4].hash),'a new hash shows up on the page');
});

test('how the loop works: the order farm, processing, biflux, nutrients, egg cell, pack line, labs, then the cards, then what you supply; the map is first',()=>{
 const at=id=>html.indexOf(`id="${id}"`);
 assert.ok(at('map')<at('how-it-works')&&at('how-it-works')<at('builds')&&at('builds')<at('01-yumako-farm')&&at('08-lab-link')<at('supply'));
 assert.ok(text(html).includes('Farm → processing → biflux → nutrients → egg cell → pack line → labs'));
 const rows=handoffRows(views);
 for(const r of rows)assert.ok(text(html).includes(`${r.from.n} ${r.from.name}`),'hand-off row');
 const by=(from,port)=>rows.find(r=>r.from.key===from&&r.ports.split(' + ').includes(port));
 assert.equal(by('01-yumako-farm','F-OUT-1').perMinute,view('01-yumako-farm').outputs.find(p=>p.id==='F-OUT-1').perMinute);
 assert.equal(by('06-egg-cell','OUT-1').perMinute,view('06-egg-cell').outputs.find(p=>p.id==='OUT-1').perMinute);
 assert.equal(rows.filter(r=>r.item==='Nutrients').length,6);
});

test('what you need to supply: eggs, nutrients, water barrels and robots, each from a README or a file',()=>{
 const items=supplyItems(views,builds),t=text(html.split('id="supply"')[1]);
 assert.deepEqual(items.map(i=>i.title.split(',')[0]),['Pentapod eggs','Nutrients','Water barrels for the egg cell','Robots for the lab link']);
 const egg=view('06-egg-cell'),hand=egg.inputs.find(p=>p.hand).hand;
 assert.ok(t.includes(`${hand.barrelsHeld.toLocaleString('en-US')} barrels`)&&t.includes('3 market eggs, 135 nutrients')&&t.includes('Put 45 nutrients and one market egg'));
 assert.equal(egg.m.sizing.startNutrients,45);
 const lab=builds[7];assert.ok(t.includes(`${lab.readme.match(/(\d+) robots are the measured minimum/)[1]} robots are the measured minimum`));assert.ok(t.includes(lab.m.equipment.robots));
 assert.ok(t.includes('10 nutrients into JP1')&&t.includes('60 for the whole bioflux chain'));
});

test('map: every blueprint is its footprint at the world origin of its own files, and the origins match the save positions',()=>{
 const expect={'01-yumako-farm':[161,50,6,8],'02-yumako-processing':[165,54,7,11],'03-jellynut-processing':[180,53,14,8],'04-biflux':[171,55,10,11],'05-nutrients':[165,50,22,25],
  '06-egg-cell':[170,74,25,25],'07-pack-line':[177,64,20,28],'08-lab-link':[74,181,8,8]};
 for(const [key,[x,y,w,h]] of Object.entries(expect)){const v=view(key);
  assert.deepEqual([v.origin.x,v.origin.y,v.size.width,v.size.height],[x,y,w,h],key);
  assert.deepEqual([v.rect.x1-v.rect.x0,v.rect.y1-v.rect.y0],[w,h]);}
 assert.match(view('06-egg-cell').origin.source,/ports\.json origin/);assert.match(view('08-lab-link').origin.source,/derived from port/);
 // the egg cell yard of its manifest is x0..x1, y0..y1 inclusive: the same box
 const yard=builds[5].m.yard;assert.deepEqual([yard.x0,yard.y0,yard.x1+1,yard.y1+1],[view('06-egg-cell').rect.x0,view('06-egg-cell').rect.y0,view('06-egg-cell').rect.x1,view('06-egg-cell').rect.y1]);
 // every port that states both a blueprint tile and a world position agrees with origin + tile (the nutrient chamber's bioflux entrance names its inserter tiles)
 for(const b of builds){const v=view(b.spec.key);
  for(const p of [...(b.ports.inputs||[]),...(b.ports.outputs||[])]){const w=p.worldCentre??p.world??(Number.isInteger(p.worldTile?.x)?{x:p.worldTile.x+0.5,y:p.worldTile.y+0.5}:p.worldTile);
   if(!p.tile||!w||p.id==='IN-BF1')continue;const q=[...v.inputs,...v.outputs].find(x=>x.id===p.id);
   const near=(a,c)=>Math.abs(a-c)<0.51;assert.ok(near(q.cx,w.x)&&near(q.cy,w.y),`${b.spec.key} ${p.id}: ${q.cx},${q.cy} vs ${w.x},${w.y}`);}}
 // the save's features that a blueprint file states agree with the map, and the labs are in neither SAVE nor the map
 checkSave(views);
 assert.deepEqual(SAVE.yumakoSoil,{x0:120,y0:15,x1:164,y1:59});assert.deepEqual(SAVE.jellynutSoil,{x0:185,y0:15,x1:229,y1:59});assert.deepEqual(SAVE.strip,{x0:-85,y0:15,x1:229,y1:1725});
 assert.deepEqual(SAVE.towers.map(t=>[t.x,t.y]),[[162.5,56.5],[192.5,56.5],[-174.5,-40.5],[-70.5,40.5],[-34.5,-149.5]]);assert.deepEqual([SAVE.roboport.x,SAVE.roboport.y],[173,68]);
 assert.equal(SAVE.labs,undefined);
 assert.deepEqual(VIEWS.zoom,{x0:120,y0:40,x1:200,y1:100});
 const t1=view('01-yumako-farm').entities.find(e=>e.name==='agricultural-tower');assert.deepEqual([t1.cx,t1.cy],[162.5,56.5]);assert.deepEqual(builds[2].m.tower.world,{x:192.5,y:56.5});
 assert.ok(builds[2].readme.includes('(173, 68)'),'the roboport of the save is named in the jellynut README');
});

test('map: two SVG pictures, seven numbered boxes, the flows between ports, coordinate captions, and no labs',()=>{
 const full=html.match(/<figure class="map-figure" id="map-full">([\s\S]*?)<\/figure>/)[1],zoom=html.match(/<figure class="map-figure" id="map-zoom">([\s\S]*?)<\/figure>/)[1];
 assert.ok(full.startsWith('<svg')&&zoom.startsWith('<svg'));
 const zt=text(zoom),ft=text(full);
 for(const v of views.filter(x=>x.n<=7)){assert.ok(zt.includes(`(${v.origin.x}, ${v.origin.y})`),`zoom caption ${v.key}`);assert.ok(zoom.includes(`${v.n} ${v.name}: ${v.size.width} x ${v.size.height} tiles at world tile (${v.origin.x}, ${v.origin.y})`),`zoom box ${v.key}`);}
 assert.ok(zt.includes('Yumako soil (120,15)-(164,59)')&&zt.includes('Jellynut soil (185,15)-(229,59)')&&zt.includes('roboport (173, 68)')&&zt.includes('tower (162.5, 56.5)')&&zt.includes('tower (192.5, 56.5)'));
 for(const c of ['(-174.5, -40.5)','(-70.5, 40.5)','(-34.5, -149.5)','(162.5, 56.5)','(192.5, 56.5)','(-85,15)-(229,1725)','(120,15)-(164,59)','(185,15)-(229,59)','(173, 68)'])assert.ok(ft.includes(c),'full view caption '+c);
 assert.ok(ft.includes('continues south past this edge')&&ft.includes('zoom: x 120..200, y 40..100'));
 // the pack link ends at the pack line's provider chest; nothing beyond it on the map
 assert.ok(zt.includes('provider chest (196.5, 86.5)'));
 for(const part of [full,zoom,text(html.split('Coordinates on the map')[1].split('</section>')[0])])assert.doesNotMatch(part,/labs? block|lab chest|requester|Lab link|181\.5|188\.5|requests/i);
 assert.doesNotMatch(zoom,/to the labs/);assert.doesNotMatch(full+zoom,/08-lab-link|>8<\/text>/);
 const data=mapData(views);assert.equal(data.rects.length,7);assert.ok(data.flows.every(f=>!f.noMap&&!/08-lab/.test(f.path.join())));
 assert.ok(data.flows.every(f=>f.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))));
 // each flow ends at the port the files name: the egg cell exit to the pack line chest, bioflux entrance of the egg cell
 const packs=data.flows.find(f=>f.path.join()==='P:06-egg-cell:OUT-1,P:07-pack-line:OUT-1');assert.deepEqual(packs.points.at(-1),{x:196.5,y:86.5});
 assert.deepEqual(pointOf(views,'P:06-egg-cell:IN-1'),{x:177.5,y:74.5});assert.deepEqual(pointOf(views,'P:06-egg-cell:IN-2'),{x:179.5,y:74.5});
 for(const k of ['yumako','seed','mash','jelly','bioflux','nutrients','eggs','packs'])assert.ok(data.flows.some(f=>f.kind===k),'flow '+k);
 assert.ok(!data.flows.some(f=>f.kind==='eggs'&&f.points.some(p=>p.x<170||p.x>195||p.y<74||p.y>99)),'eggs stay inside the yard');
 const rows=text(html.split('Coordinates on the map')[1].split('</section>')[0]);
 assert.ok(rows.includes('Yumako soil square (120, 15) to (164, 59)')&&rows.includes('Natural jellynut strip (-85, 15) to (229, 1725)')&&rows.includes('Roboport (173, 68)')&&!/Labs block/.test(rows)&&!/Lab link/.test(rows));
});
const mapOf=h=>h.split('id="map"')[1].split('id="how-it-works"')[0];

test('no figures or hashes are typed into the generator',async()=>{
 const src=await read('scripts/agricultural-science-loop.mjs');
 for(const b of builds)assert.ok(!src.includes(b.hash),'hash of '+b.spec.key);
 for(const hard of [/\b68\.5\b/,/\b238\b/,/\b1058\.9\b/,/\b902\b/,/\b135\b/,/\b1440\b/,/\b1427\b/,/\b191\b/,/\b110\.6\b/,/\b105\b/])assert.ok(!hard.test(src),hard+' is not typed into the generator');
});
