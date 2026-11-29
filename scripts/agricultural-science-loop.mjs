/** One page for the agricultural science loop (Gleba): the eight blueprints of blueprint-sources/agri-supplies/ in build order, a map of where
 * everything stands in the world of the save (a full view with the strip and the chamber block, and a zoom on the chamber block; the labs are not drawn), how the loop works,
 * the hand-offs between the blueprints, and what you have to supply yourself: site/agricultural-science-loop/ (index.html, agri.css).
 * Every figure, tile and hash is read from the committed files of each blueprint folder (manifest, ports, footprint, README, native report and
 * status) when this runs, never typed here, so the page follows the data when a blueprint is re-released. The prose of the caveats is read from
 * each README. The one thing no file holds is where the existing features of the save stand (soil, towers, roboport, the strip); they are
 * given in SAVE below, as the owner read them from the save, and checked against every blueprint file that also states one of them.
 * The page is written only when every blueprint's native report passed for the exact SHA-256 of its blueprint.txt; otherwise this throws.
 * Styling and the copy button are the ones of the today page (../todays-flight-builds/today.css, today.js).
 * CLI: node scripts/agricultural-science-loop.mjs   (run from factorio-command-center/; no game data needed)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readmeLines,fmt} from './vulcanus-foundry-builds.mjs';

const ROOT=fileURLToPath(new URL('../',import.meta.url));
export const ID='agricultural-science-loop';
export const TITLE='Agricultural science loop';
export const BUILT='29 November 2026';
export const FAMILY='agri-supplies';
export const STRING_URL=key=>`../sources/designed-blueprints/${FAMILY}/${key}/blueprint.txt`;

/** The eight blueprints in build order. Only folders, which README sections to quote and how to find chambers live here; no figures.
 * `open` is the README's list of open numbers, `more` the sections shown under "More to know before connecting", `start` how it is started. */
export const BUILDS=[
 {key:'01-yumako-farm',open:'Open numbers',start:{section:'Hand-off',only:/^- Bootstrap/},more:[{title:'Hand-offs and spoilage',section:'Hand-off'}]},
 {key:'02-yumako-processing',open:'Open numbers',start:{section:'Starting it (bootstrap)'},more:[{title:'Spoilage',section:'Spoilage (read before connecting it)'}]},
 {key:'03-jellynut-processing',open:'Open numbers',start:{section:'Bootstrap'},more:[{title:'Spoilage and idle behaviour',section:'Spoilage and idle behaviour (native findings)'}]},
 {key:'04-biflux',open:'Open numbers',start:{section:'Bootstrap (hand-fed nutrients)'},more:[{title:'What the native run found',section:'What the native run found (and the design now does)'}]},
 {key:'05-nutrients',open:'Open numbers',more:[{title:'Spoilage',section:'Spoilage (read before connecting it)'},{title:'Hand-offs to the other blueprints',section:'Hand-offs and what the other briefs must know'}]},
 {key:'06-egg-cell',open:"Open numbers (the brief's list)",didNotPass:'What did not pass, and what the brief expected',start:{section:'Start and operation'},more:[{title:'Containment rules',section:'Containment rules (all checked by the static audit)'}]},
 {key:'07-pack-line',open:'Open numbers',more:[{title:'Behaviour to know before connecting it',section:'Behaviour to know before connecting it'},{title:'What it asks of its neighbours',section:'What this blueprint asks of its neighbours'}]},
 {key:'08-lab-link',open:'Open numbers',more:[{title:'Request amounts',section:'Request amounts'},{title:'Robot arithmetic',section:'Robot arithmetic (from the pinned bot and technologies)'}]}
];

/** What the save holds that no blueprint file does: given by the owner, in world tiles of surface nauvis (x east, y south).
 * Squares are (x0,y0)-(x1,y1) in tiles; towers and the roboport are tile centres. The labs are deliberately not on the map. */
export const SAVE={
 yumakoSoil:{x0:120,y0:15,x1:164,y1:59},
 jellynutSoil:{x0:185,y0:15,x1:229,y1:59},
 strip:{x0:-85,y0:15,x1:229,y1:1725},
 towers:[{kind:'yumako',x:162.5,y:56.5,note:'tower T1, built into the yumako farm'},{kind:'jellynut',x:192.5,y:56.5,note:'tower T2, built into jellynut processing'},
  {kind:'jellynut',x:-174.5,y:-40.5},{kind:'jellynut',x:-70.5,y:40.5},{kind:'jellynut',x:-34.5,y:-149.5}],
 roboport:{x:173,y:68,size:4}
};
/** The two pictures: the full view and the zoom on the chamber block. */
export const VIEWS={full:{x0:-190,y0:-165,x1:245,y1:125},zoom:{x0:120,y0:40,x1:200,y1:100}};

/** Colours: one per blueprint (by build number) and one per kind of flow. */
const HUE=['#8fc24a','#d9a441','#b57edc','#4fb3d9','#e8e06a','#e8765a','#4fd1a5','#aab6c8'];
const FLOW={yumako:{label:'Fruit (yumako)',color:'#c8d84a'},seed:{label:'Seeds (back to the towers, by robots)',color:'#9be07a',dash:'5 4'},mash:{label:'Yumako mash',color:'#f0963c'},
 jelly:{label:'Jelly',color:'#d27ee8'},bioflux:{label:'Bioflux',color:'#4fb3d9'},nutrients:{label:'Nutrients',color:'#f0e870',width:1.2},eggs:{label:'Eggs (inside the cell only)',color:'#ff6b6b'},
 packs:{label:'Agricultural science packs',color:'#4fe0a8'},robots:{label:'Packs by robots',color:'#4fe0a8',dash:'7 5'}};
/** The flows, as paths through points: P:build:port id, C:build:chamber id, E:build:entity name. Each row of the hand-off table is one flow with `table`. */
const N=(port,to)=>({kind:'nutrients',item:'nutrients',how:'turbo belt trunk',path:['C:05-nutrients:nutrients',`P:05-nutrients:${port}`,to],table:{from:'05-nutrients',port,to:to.split(':')[1]}});
export const FLOWS=[
 {kind:'yumako',item:'yumako',how:'belt',path:['E:01-yumako-farm:agricultural-tower','P:02-yumako-processing:IN-FRUIT'],table:{from:'01-yumako-farm',port:'F-OUT-1',to:'02-yumako-processing'}},
 {kind:'seed',item:'yumako-seed',how:'logistic robots',path:['P:02-yumako-processing:SEED-1','P:01-yumako-farm:SEED-IN'],table:{from:'02-yumako-processing',port:['SEED-1','SEED-2'],to:'01-yumako-farm'}},
 {kind:'seed',item:'yumako-seed',how:'logistic robots',path:['P:02-yumako-processing:SEED-2','P:01-yumako-farm:SEED-IN']},
 {kind:'mash',item:'yumako-mash',how:'belt',path:['C:02-yumako-processing:YP1','P:02-yumako-processing:M-OUT-1','P:04-biflux:IN-1'],table:{from:'02-yumako-processing',port:['M-OUT-1','M-OUT-2'],to:'04-biflux'}},
 {kind:'mash',item:'yumako-mash',how:'belt',path:['C:02-yumako-processing:YP2','P:02-yumako-processing:M-OUT-2','P:04-biflux:IN-2']},
 {kind:'jelly',item:'jelly',how:'belt',path:['C:03-jellynut-processing:jelly-processing','P:03-jellynut-processing:OUT-1','P:04-biflux:IN-3'],table:{from:'03-jellynut-processing',port:'OUT-1',to:'04-biflux'}},
 {kind:'bioflux',item:'bioflux',how:'bulk inserters',path:['C:04-biflux:BF1','P:04-biflux:OUT-1','C:05-nutrients:nutrients'],table:{from:'04-biflux',port:'OUT-1',to:'05-nutrients'}},
 {kind:'bioflux',item:'bioflux',how:'belt',path:['C:04-biflux:BF2','P:04-biflux:OUT-2','P:07-pack-line:IN-1','P:06-egg-cell:IN-1'],table:{from:'04-biflux',port:'OUT-2',to:'07-pack-line',then:'06-egg-cell'}},
 N('N1','P:02-yumako-processing:N1'),N('N2','P:02-yumako-processing:N2'),N('N3','P:03-jellynut-processing:IN-1'),N('N4','P:04-biflux:IN-4'),N('N5','P:04-biflux:IN-5'),N('N-GATE','P:06-egg-cell:IN-2'),
 ...['A','B','C'].map(l=>({kind:'eggs',item:'pentapod-egg',how:'inserters, inside the wall',path:[`C:06-egg-cell:${l}-e1`,`C:06-egg-cell:${l}-e2`,`C:06-egg-cell:${l}-p`]})),
 ...['A','B','C'].map(l=>({kind:'packs',item:'agricultural-science-pack',how:'belt',path:[`C:06-egg-cell:${l}-p`,'P:06-egg-cell:OUT-1']})),
 {kind:'packs',item:'agricultural-science-pack',how:'belt, to the pack line chest',path:['P:06-egg-cell:OUT-1','P:07-pack-line:OUT-1'],table:{from:'06-egg-cell',port:'OUT-1',to:'07-pack-line'}},
 // the pack link is the provider chest and the robots that carry the lab requests: a row of the hand-off table, nothing on the map
 {kind:'robots',item:'agricultural-science-pack',how:'logistic robots, on the requests of the lab link',noMap:true,path:['P:07-pack-line:OUT-1','P:08-lab-link:OUT-1'],table:{from:'07-pack-line',port:'OUT-1',to:'08-lab-link'}}
];

const sha=s=>createHash('sha256').update(s.trim()).digest('hex');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const readJSON=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const maybeJSON=f=>readJSON(f).catch(()=>null);
const plain=t=>t.replace(/\\\|/g,'|').replace(/^\d+\.\s+/,'');
const inline=t=>esc(plain(t)).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/`([^`]+)`/g,'<code>$1</code>');
const sayNum=n=>Number.isInteger(n)?String(n):String(Number(n.toFixed(2)));
const pt=(x,y)=>`(${sayNum(x)}, ${sayNum(y)})`;
export const folderName=key=>{const s=key.replace(/^\d+-/,'').replaceAll('-',' ');return s[0].toUpperCase()+s.slice(1);};

/** The exact-hash checks: the string matches the manifest and ports, and the native report passed for that string. */
export function verifyBuild(spec,{m,ports,report,code}){
 const hash=sha(code);
 if(m.id!==spec.key)throw Error(`${spec.key}: unexpected manifest id ${m.id}`);
 if(hash!==m.candidateSha256||ports.candidateSha256!==m.candidateSha256)throw Error(`${spec.key}: blueprint.txt does not match the manifest hash`);
 if(report.passed!==true||report.blueprintSha256!==hash)throw Error(`${spec.key}: no passing native report for this exact string`);
 return hash;
}
export async function loadBuild(spec,root=ROOT){
 const dir=path.join(root,'blueprint-sources',FAMILY,spec.key);
 const [m,ports,fp,report,status,readme,codeRaw]=await Promise.all([readJSON(path.join(dir,'manifest.json')),readJSON(path.join(dir,'ports.json')),readJSON(path.join(dir,'footprint.json')),
  readJSON(path.join(dir,'native-report.json')),maybeJSON(path.join(dir,'native-status.json')),fs.readFile(path.join(dir,'README.md'),'utf8'),fs.readFile(path.join(dir,'blueprint.txt'),'utf8')]);
 const code=codeRaw.trim();
 return {spec,m,ports,fp,report,status,readme,code,hash:verifyBuild(spec,{m,ports,report,code})};
}
export const loadBuilds=(root=ROOT)=>Promise.all(BUILDS.map(s=>loadBuild(s,root)));

/** Where tile (0, 0) of the blueprint stands in the world, and which file says so. The lab link states no origin: it is derived from a port. */
export function originOf(b){
 const {ports,fp}=b;
 if(ports.worldOrigin)return {x:ports.worldOrigin.x,y:ports.worldOrigin.y,source:'ports.json worldOrigin'};
 if(ports.origin)return {x:ports.origin.x,y:ports.origin.y,source:'ports.json origin'};
 if(ports.site?.originWorldTile)return {x:ports.site.originWorldTile.x,y:ports.site.originWorldTile.y,source:'ports.json site.originWorldTile'};
 if(ports.anchor)return {x:ports.anchor.x,y:ports.anchor.y,source:'ports.json anchor'};
 if(ports.footprint&&Number.isFinite(ports.footprint.left))return {x:ports.footprint.left,y:ports.footprint.top,source:'ports.json footprint (world bounds)'};
 const p=(ports.outputs||[]).find(o=>o.tile&&o.world);
 if(p)return {x:p.world.x-0.5-p.tile.x,y:p.world.y-0.5-p.tile.y,source:`derived from port ${p.id} of ports.json (world centre minus tile minus 0.5)`};
 throw Error(`${b.spec.key}: no world origin in its files`);
}
const FARM_FRAME=b=>Boolean(b.ports.footprint&&Number.isFinite(b.ports.footprint.left)&&!b.ports.worldOrigin&&!b.ports.origin&&!b.ports.anchor&&!b.ports.site);

const SIDES=/^(west|east|south|north)(-(west|east))?$/;
/** One port of ports.json in one shape: centre in the world, tile in the blueprint (column, row), item, kind, side and the per-minute figure. */
function portView(p,b,origin,names){
 const farm=FARM_FRAME(b),t=(p.tiles&&p.tiles[0])||p.tile;
 let cx,cy,col,row;
 if(farm&&p.position){cx=p.position.x;cy=p.position.y;col=p.tile.x-origin.x;row=p.tile.y-origin.y;}
 else if(t){cx=origin.x+t.x+0.5;cy=origin.y+t.y+0.5;col=t.x;row=t.y;}
 else if(p.world){cx=p.world.x;cy=p.world.y;}
 return {id:p.id,item:p.item,itemName:names(p.item),mode:p.kind,side:SIDES.test(p.side||'')?p.side:'',cx,cy,col,row,perMinute:p.perMinute,shared:p.sharedBetweenPorts===true,
  label:p.label||p.name||p.note||'',from:p.from};
}
/** Everything the page needs from one blueprint folder, in one shape. */
export function describe(b,namesMap){
 const names=id=>(id==='water-barrel'?'Water barrel':namesMap.get(id))||id.replaceAll('-',' ').replace(/^./,c=>c.toUpperCase());
 const {spec,m,ports,fp,report,status}=b,origin=originOf(b);
 const ins=(ports.inputs||[]).map(p=>portView(p,b,origin,names)),outs=(ports.outputs||[]).map(p=>portView(p,b,origin,names));
 if(ports.spoilage)outs.push(portView(ports.spoilage,b,origin,names));
 if(ports.handFed){ // chests the player fills by hand (water barrels of the egg cell)
  const h=ports.handFed,e0=h.entities[0],tiles=h.entities.map(e=>`(${e.tile.x}, ${e.tile.y})`).join(', ');
  ins.push({id:h.id,item:h.item,itemName:names(h.item),mode:`${h.kind}, stocked by hand`,side:'',cx:e0.world.x+0.5,cy:e0.world.y+0.5,col:e0.tile.x,row:e0.tile.y,perMinute:h.perMinute,shared:false,
   label:`chests at tiles ${tiles}`,hand:h});
 }
 const chambers=(m.machines||[]).filter(x=>x.tile&&/^(biochamber|assembling-machine-3|agricultural-tower)$/.test(x.name)).map(x=>{
  const centre=x.worldCentre||{x:origin.x+x.tile.x+1.5,y:origin.y+x.tile.y+1.5};
  const id=x.lineage?`${x.lineage}-${x.role==='pack'?'p':x.key}`:String(x.role).split(':')[0];
  return {id,cx:centre.x,cy:centre.y,role:x.role,recipe:x.recipe,name:x.name};
 });
 const entities=(ports.entities||[]).map(e=>({name:e.name,cx:e.position.x,cy:e.position.y}));
 const measuredOut=ports.measuredOutputsPerMinute??ports.measured?.outputsPerMinute,measuredIn=ports.measuredInputsPerMinute??ports.measured?.inputsPerMinute;
 /** Per item: the native measured figure when the ports file has one for the item, else the sum of its ports (a figure shared between ports counted once). */
 const totals=(rows,measured)=>{const out=[];for(const item of new Set(rows.map(r=>r.item))){
  const mine=rows.filter(r=>r.item===item),f=measured?.[item];
  const sum=mine.some(r=>r.shared)?Math.max(...mine.map(r=>r.perMinute??0)):mine.reduce((a,r)=>a+(r.perMinute??0),0);
  out.push({item,label:names(item),perMinute:f!==undefined?f:sum,measured:f!==undefined});
 }return out;};
 const partial=status?.nativeProductionValidated===false;
 return {key:spec.key,n:Number(spec.key.slice(0,2)),name:folderName(spec.key),code:b.code,hash:b.hash,origin,spec,farmFrame:FARM_FRAME(b),
  size:{width:fp.width,height:fp.height,area:fp.area,entities:fp.entities},rect:{x0:origin.x,y0:origin.y,x1:origin.x+fp.width,y1:origin.y+fp.height},
  intended:m.intendedUse,gameVersion:report.gameVersion,partial,scope:status?.scope?.replace(/^partial:\s*/,''),scenarios:status?.scenarios,
  inputs:ins,outputs:outs,chambers,entities,makes:totals(outs.filter(o=>o.item!=='spoilage'),measuredOut),needs:totals(ins,measuredIn),power:ports.power?.label,
  sections:readSections(b),readme:b.readme,m,ports};
}

/** The README passages of one blueprint card. A section that does not exist is an error, so a restructured README stops the build instead of leaving a stale card. */
function readSections(b){
 const s=b.spec,take=(section,only,opt)=>readmeLines(b.readme,section,only,opt).map(plain);
 const sec={open:take(s.open),didNotPass:s.didNotPass?take(s.didNotPass,/^- /):[],start:s.start?take(s.start.section,s.start.only):[],
  more:s.more.map(x=>({title:x.title,lines:take(x.section,x.only,x)}))};
 if(!sec.open.length)throw Error(`${s.key}: no open numbers in its README`);
 return sec;
}

/** Resolve a path point of FLOWS: P:build:port id, C:build:chamber id, E:build:entity name. */
export function pointOf(views,ref){
 const [kind,key,id]=ref.split(':'),v=views.find(x=>x.key===key);if(!v)throw Error('no blueprint '+key);
 const list=kind==='P'?[...v.inputs,...v.outputs].filter(p=>p.id===id):kind==='C'?v.chambers.filter(c=>c.id===id||c.id.startsWith(id)):v.entities.filter(e=>e.name===id);
 if(!list.length)throw Error(`${ref}: not found in ${key}`);
 return {x:list[0].cx,y:list[0].cy};
}
/** The map's coordinates: every blueprint's rectangle, every port and flow in world tiles. Also the data of the test that checks the map against the save. */
export function mapData(views){
 const flows=FLOWS.map(f=>{const pts=f.path.map(r=>pointOf(views,r)),dedup=pts.filter((p,i)=>!i||Math.hypot(p.x-pts[i-1].x,p.y-pts[i-1].y)>0.01);return {...f,points:dedup,contact:dedup.length===1};});
 return {rects:views.filter(v=>v.n<=7).map(v=>({key:v.key,n:v.n,...v.rect,origin:v.origin})),flows:flows.filter(f=>!f.noMap)};
}

/* ---------- the map (SVG, in the style of the layout pictures: dark blue ground, Arial, flat fills) ---------- */
const INK='#f2f6fc',SUB='#a8bed4',BG='#101b29',GRID='#1c2c42';
const arrowDefs=()=>`<defs>${Object.entries(FLOW).map(([k,f])=>`<marker id="arrow-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${f.color}"/></marker>`).join('')}</defs>`;
const rectPath=(r,X,Y)=>`x="${X(r.x0)}" y="${Y(r.y0)}" width="${+(X(r.x1)-X(r.x0)).toFixed(1)}" height="${+(Y(r.y1)-Y(r.y0)).toFixed(1)}"`;
const txt=(x,y,s,{size=11,fill=INK,anchor='start',weight,opacity}={})=>`<text x="${+x.toFixed(1)}" y="${+y.toFixed(1)}" font-size="${size}" fill="${fill}" text-anchor="${anchor}"${weight?` font-weight="${weight}"`:''}${opacity?` opacity="${opacity}"`:''}>${esc(s)}</text>`;
const badge=(x,y,n,color)=>`<circle cx="${+x.toFixed(1)}" cy="${+y.toFixed(1)}" r="9" fill="${color}" stroke="${BG}" stroke-width="1.5"/><text x="${+x.toFixed(1)}" y="${+(y+4).toFixed(1)}" font-size="11" font-weight="700" fill="#101b29" text-anchor="middle">${n}</text>`;
const flowLine=(f,X,Y,S)=>{
 const st=FLOW[f.kind],dash=st.dash?` stroke-dasharray="${st.dash}"`:'',w=st.width??1.8;
 if(f.contact)return `<circle cx="${X(f.points[0].x)}" cy="${Y(f.points[0].y)}" r="${Math.max(4,S*0.35).toFixed(1)}" fill="none" stroke="${st.color}" stroke-width="1.6"/>`;
 return `<polyline points="${f.points.map(p=>`${X(p.x)},${Y(p.y)}`).join(' ')}" fill="none" stroke="${st.color}" stroke-width="${w}" stroke-opacity="${st.width?0.6:1}"${dash} stroke-linejoin="round" marker-end="url(#arrow-${f.kind})"><title>${esc(st.label)}: ${esc(f.item)}</title></polyline>`;
};
/** Captions of the save's existing features, with their coordinates (also listed in the table under the map). */
export function featureRows(views){
 const f=SAVE,row=(name,coords,source)=>({name,coords,source});
 const sq=s=>`(${s.x0}, ${s.y0}) to (${s.x1}, ${s.y1})`;
 const out=[row('Yumako soil square',sq(f.yumakoSoil),'the save; matches soil.square of the yumako farm manifest'),row('Jellynut soil square',sq(f.jellynutSoil),'the save'),
  row('Natural jellynut strip',sq(f.strip),'the save (drawn as a faint outline; it runs on south past the edge of the full view)')];
 for(const t of f.towers)out.push(row(`${t.kind[0].toUpperCase()+t.kind.slice(1)} tower`,pt(t.x,t.y),t.note?`the save; ${t.note}`:'the save'));
 out.push(row('Roboport',pt(f.roboport.x,f.roboport.y),'the save; also named in the blueprint READMEs'));
 return out;
}
function mapSvg(kind,allViews,data){
 const views=allViews.filter(v=>v.n<=7);
 const V=VIEWS[kind],zoom=kind==='zoom',S=zoom?14:2.4,L=36,T=66,B=zoom?150:24,W=Math.round((V.x1-V.x0)*S),H=Math.round((V.y1-V.y0)*S);
 const X=x=>+(L+(x-V.x0)*S).toFixed(1),Y=y=>+(T+(y-V.y0)*S).toFixed(1),inView=(x,y,pad=0)=>x>=V.x0-pad&&x<=V.x1+pad&&y>=V.y0-pad&&y<=V.y1+pad;
 const clipId=`clip-${kind}`,hue=v=>HUE[v.n-1],by=Object.fromEntries(views.map(v=>[v.key,v]));
 const o=[`<svg width="${W+L+16}" height="${H+T+B}" viewBox="0 0 ${W+L+16} ${H+T+B}" role="img" aria-label="${zoom?'Chamber block, zoomed':'Whole map, with the soil squares, towers and the strip'}">`,`<rect width="100%" height="100%" fill="${BG}"/>`,arrowDefs(),
  `<clipPath id="${clipId}"><rect x="${L}" y="${T}" width="${W}" height="${H}"/></clipPath><g font-family="Arial,sans-serif">`];
 o.push(txt(L,28,zoom?`Chamber block, zoomed: x ${V.x0} to ${V.x1}, y ${V.y0} to ${V.y1}`:'The whole map: the chamber block and the strip',{size:20}),
  txt(L,48,zoom?`1 tile = ${S} px · world tiles of the save, surface nauvis · x east, y south · each blueprint's box is its footprint placed at its world origin`:`1 tile = ${S} px · world tiles of the save · the zoom below shows the dashed box`,{size:13,fill:SUB}));
 o.push(`<rect x="${L}" y="${T}" width="${W}" height="${H}" fill="#0c1520" stroke="#2b405c"/>`);
 // grid and axis numbers
 const step=zoom?10:50,g=[];
 for(let x=Math.ceil(V.x0/step)*step;x<=V.x1;x+=step){g.push(`<line x1="${X(x)}" y1="${T}" x2="${X(x)}" y2="${T+H}" stroke="${GRID}"/>`,txt(X(x),T-5,String(x),{size:10,fill:SUB,anchor:'middle'}));}
 for(let y=Math.ceil(V.y0/step)*step;y<=V.y1;y+=step){g.push(`<line x1="${L}" y1="${Y(y)}" x2="${L+W}" y2="${Y(y)}" stroke="${GRID}"/>`,txt(L-4,Y(y)+3,String(y),{size:10,fill:SUB,anchor:'end'}));}
 o.push(...g,`<g clip-path="url(#${clipId})">`);
 const sq=(s,color,name,dash)=>`<rect ${rectPath(s,X,Y)} fill="${color}" fill-opacity="${dash?0.02:0.1}" stroke="${color}" stroke-opacity="${dash?0.55:0.7}" stroke-width="1.2"${dash?` stroke-dasharray="${dash}"`:''}><title>${esc(name)}</title></rect>`;
 o.push(sq(SAVE.strip,'#b57edc','Natural jellynut strip','8 6'),sq(SAVE.yumakoSoil,'#d9c24a','Yumako soil'),sq(SAVE.jellynutSoil,'#b57edc','Jellynut soil'));
 // the roboport
 const rp=SAVE.roboport,rpr={x0:rp.x-rp.size/2,y0:rp.y-rp.size/2,x1:rp.x+rp.size/2,y1:rp.y+rp.size/2};
 o.push(`<rect ${rectPath(rpr,X,Y)} fill="#6d7b8d" fill-opacity="0.55" stroke="#aab6c8"><title>Roboport ${pt(rp.x,rp.y)}</title></rect>`);
 // blueprints, biggest first so the small ones stay visible
 const ordered=[...views].sort((a,b)=>b.size.area-a.size.area);
 for(const v of ordered)o.push(`<rect ${rectPath(v.rect,X,Y)} fill="${hue(v)}" fill-opacity="${zoom?0.07:0.35}" stroke="${hue(v)}" stroke-width="${zoom?1.6:1}"><title>${v.n} ${esc(v.name)}: ${v.size.width} x ${v.size.height} tiles at world tile ${esc(pt(v.origin.x,v.origin.y))}</title></rect>`);
 if(zoom){
  for(const v of views)for(const c of v.chambers)o.push(`<rect x="${X(c.cx-1.5)}" y="${Y(c.cy-1.5)}" width="${3*S}" height="${3*S}" fill="${hue(v)}" fill-opacity="0.3" stroke="${hue(v)}" stroke-opacity="0.8"><title>${esc(c.name)} ${esc(c.role)} ${esc(pt(c.cx,c.cy))}</title></rect>`);
  for(const t of SAVE.towers)if(inView(t.x,t.y,2))o.push(`<rect x="${X(t.x-1.5)}" y="${Y(t.y-1.5)}" width="${3*S}" height="${3*S}" fill="#d9c24a" fill-opacity="0.35" stroke="#f2f6fc" stroke-width="1.4"><title>${t.kind} tower ${esc(pt(t.x,t.y))}</title></rect>`,`<circle cx="${X(t.x)}" cy="${Y(t.y)}" r="3" fill="#f2f6fc"/>`);
 }
 if(zoom)for(const f of data.flows)o.push(flowLine(f,X,Y,S));
 if(zoom)for(const v of views)for(const p of [...v.inputs,...v.outputs])if(Number.isFinite(p.cx)&&inView(p.cx,p.cy))o.push(`<circle cx="${X(p.cx)}" cy="${Y(p.cy)}" r="3" fill="${BG}" stroke="${INK}" stroke-width="1.2"><title>${v.n} ${esc(p.id)}: ${esc(p.itemName)}${p.perMinute!==undefined?` ${fmt(p.perMinute)} a minute`:''} at ${esc(pt(p.cx,p.cy))}</title></circle>`);
 o.push('</g>');
 // labels (outside the clip so they stay whole)
 const cap=(x,y,s,opt)=>{if(inView(x,y))o.push(txt(X(x),Y(y),s,opt));};
 if(zoom){
  const place={'01-yumako-farm':{dx:-0.4,dy:1.2,anchor:'end',name:true},'02-yumako-processing':{dx:-0.4,dy:6.2,anchor:'end',name:true},'03-jellynut-processing':{dx:0.2,dy:-0.5,anchor:'start',name:true},
   '04-biflux':{dx:0.4,dy:11.8,anchor:'start',name:false},'05-nutrients':{dx:21.8,dy:1.2,anchor:'end',name:true},'06-egg-cell':{dx:0.6,dy:24.4,anchor:'start',name:true},'07-pack-line':{dx:19.8,dy:1.2,anchor:'end',name:true}};
  for(const v of views){const p=place[v.key];if(!p)continue;
   o.push(badge(X(v.rect.x0),Y(v.rect.y0),v.n,hue(v)));
   const label=`${v.name} (${v.origin.x}, ${v.origin.y})`;
   if(p.name)o.push(txt(X(v.rect.x0+p.dx),Y(v.rect.y0+p.dy),label,{size:11,anchor:p.anchor,fill:hue(v),weight:700}));}
  const biflux=by['04-biflux'];o.push(txt(X(biflux.rect.x0+0.4),Y(biflux.rect.y0+9.6),'Biflux',{size:11,fill:hue(biflux),weight:700}),txt(X(biflux.rect.x0+0.4),Y(biflux.rect.y0+10.6),pt(biflux.origin.x,biflux.origin.y),{size:10,fill:hue(biflux)}));
  o.push(txt(X(SAVE.yumakoSoil.x0+0.5),Y(SAVE.yumakoSoil.y1-0.6),`Yumako soil (${SAVE.yumakoSoil.x0},${SAVE.yumakoSoil.y0})-(${SAVE.yumakoSoil.x1},${SAVE.yumakoSoil.y1})`,{size:11,fill:'#d9c24a'}));
  o.push(txt(X(SAVE.jellynutSoil.x0+0.5),Y(V.y0+1.2),`Jellynut soil (${SAVE.jellynutSoil.x0},${SAVE.jellynutSoil.y0})-(${SAVE.jellynutSoil.x1},${SAVE.jellynutSoil.y1})`,{size:11,fill:'#b57edc'}));
  const t1=SAVE.towers[0],t2=SAVE.towers[1];
  o.push(txt(X(t1.x),Y(t1.y+2.6),`tower ${pt(t1.x,t1.y)}`,{size:10,fill:INK,anchor:'middle'}),txt(X(t2.x),Y(t2.y+2.6),`tower ${pt(t2.x,t2.y)}`,{size:10,fill:INK,anchor:'middle'}));
  o.push(txt(X(rp.x),Y(rp.y+3.4),`roboport ${pt(rp.x,rp.y)}`,{size:10,fill:'#aab6c8',anchor:'middle'}));
  const chest=by['07-pack-line'].outputs.find(p=>p.id==='OUT-1');
  o.push(`<rect x="${X(chest.cx-0.5)}" y="${Y(chest.cy-0.5)}" width="${S}" height="${S}" fill="${FLOW.packs.color}" stroke="${INK}"><title>passive provider chest ${esc(pt(chest.cx,chest.cy))}</title></rect>`,txt(X(V.x1-0.4),Y(chest.cy+2.2),`provider chest ${pt(chest.cx,chest.cy)}`,{size:11,fill:FLOW.packs.color,anchor:'end'}));
  o.push(txt(L+4,T+H-8,'The chamber block sits on the natural jellynut strip (-85,15)-(229,1725).',{size:10,fill:SUB}));
 }else{
  const blocks=views.filter(v=>v.n<=7),bx={x0:Math.min(...blocks.map(v=>v.rect.x0)),y0:Math.min(...blocks.map(v=>v.rect.y0)),x1:Math.max(...blocks.map(v=>v.rect.x1)),y1:Math.max(...blocks.map(v=>v.rect.y1))};
  o.push(`<rect ${rectPath(VIEWS.zoom,X,Y)} fill="none" stroke="${INK}" stroke-dasharray="6 4" stroke-width="1.2"><title>The zoom below</title></rect>`);
  o.push(txt(X(VIEWS.zoom.x0)-6,Y(VIEWS.zoom.y1)+13,`zoom: x ${VIEWS.zoom.x0}..${VIEWS.zoom.x1}, y ${VIEWS.zoom.y0}..${VIEWS.zoom.y1}`,{size:11,anchor:'end'}));
  o.push(txt(X(VIEWS.zoom.x0)-6,Y(VIEWS.zoom.y0)-6,`1 to 7: chamber block, x ${bx.x0}..${bx.x1}, y ${bx.y0}..${bx.y1}`,{size:11,fill:HUE[3],anchor:'end'}));
  o.push(txt(X(SAVE.yumakoSoil.x0)+4,Y(SAVE.yumakoSoil.y0)+14,`Yumako soil (${SAVE.yumakoSoil.x0},${SAVE.yumakoSoil.y0})-(${SAVE.yumakoSoil.x1},${SAVE.yumakoSoil.y1})`,{size:11,fill:'#d9c24a'}));
  o.push(txt(X(SAVE.jellynutSoil.x0)+4,Y(SAVE.jellynutSoil.y0)+14,`Jellynut soil (${SAVE.jellynutSoil.x0},${SAVE.jellynutSoil.y0})-(${SAVE.jellynutSoil.x1},${SAVE.jellynutSoil.y1})`,{size:11,fill:'#b57edc'}));
  o.push(txt(X(SAVE.strip.x0)+4,Y(SAVE.strip.y0)-5,`Natural jellynut strip (${SAVE.strip.x0},${SAVE.strip.y0})-(${SAVE.strip.x1},${SAVE.strip.y1}): continues south past this edge`,{size:11,fill:'#b57edc',opacity:0.9}));
  for(const t of SAVE.towers){if(!inView(t.x,t.y))continue;o.push(`<circle cx="${X(t.x)}" cy="${Y(t.y)}" r="4" fill="#d9c24a" stroke="${INK}" stroke-width="1.3"><title>${t.kind} tower ${esc(pt(t.x,t.y))}</title></circle>`);
   if(t.note)continue;o.push(txt(X(t.x)+8,Y(t.y)+4,`jellynut tower ${pt(t.x,t.y)}`,{size:11,fill:INK}));}
  o.push(txt(X(SAVE.towers[0].x)-8,Y(SAVE.towers[0].y)-8,`yumako tower ${pt(SAVE.towers[0].x,SAVE.towers[0].y)}`,{size:11,fill:INK,anchor:'end'}),txt(X(SAVE.towers[1].x)+8,Y(SAVE.towers[1].y)-8,`jellynut tower ${pt(SAVE.towers[1].x,SAVE.towers[1].y)}`,{size:11,fill:INK}));
  o.push(txt(X(rp.x)-8,Y(rp.y)+22,`roboport ${pt(rp.x,rp.y)}`,{size:11,fill:'#aab6c8',anchor:'end'}));
 }
 // legend (the zoom only: the full view draws no flows)
 if(zoom){let lx=L,ly=T+H+26;
 const used=[...new Set(data.flows.filter(f=>zoom||!['eggs','seed','mash','jelly','nutrients'].includes(f.kind)||true).map(f=>f.kind))];
 for(const k of used){const st=FLOW[k],w=190;if(lx+w>L+W){lx=L;ly+=20;}
  o.push(`<line x1="${lx}" y1="${ly-4}" x2="${lx+26}" y2="${ly-4}" stroke="${st.color}" stroke-width="2"${st.dash?` stroke-dasharray="${st.dash}"`:''}/>`,txt(lx+32,ly,st.label,{size:11,fill:SUB}));lx+=w+30;}
 ly+=22;
 o.push(`<circle cx="${L+6}" cy="${ly-4}" r="3" fill="${BG}" stroke="${INK}"/>`,txt(L+16,ly,'port (an entrance or exit of a blueprint)',{size:11,fill:SUB}),
  `<circle cx="${L+260}" cy="${ly-4}" r="5" fill="none" stroke="${INK}"/>`,txt(L+272,ly,'a ring is a contact: the exit of one blueprint is the entrance of the next',{size:11,fill:SUB}));}
 o.push('</g></svg>');
 return o.join('');
}

/* ---------- the page ---------- */
const table=(head,body,cls='')=>`<div class="table-scroll"><table class="agri-table ${cls}"><thead><tr>${head.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
const where=p=>`${[p.side?`${esc(p.side)} edge`:p.mode&&/logistic/.test(p.mode)?'logistic network':'',Number.isFinite(p.col)?`tile (${p.col}, ${p.row})`:''].filter(Boolean).join(', ')||'—'}<br><span class="muted">world ${esc(pt(p.cx,p.cy))}</span>`;
const list=lines=>`<ul>${lines.map(l=>`<li>${inline(l)}</li>`).join('')}</ul>`;

function factsHtml(v){
 const f=[['Size',`${v.size.width} × ${v.size.height} tiles (${fmt(v.size.area)} tiles), ${fmt(v.size.entities)} entities`],
  ['Placed at',`world tile ${pt(v.origin.x,v.origin.y)} is tile (0, 0); box from ${pt(v.rect.x0,v.rect.y0)} to ${pt(v.rect.x1,v.rect.y1)} (read from ${v.origin.source})`],
  ['Tested',v.partial?`Partially native-tested in Factorio ${v.gameVersion}, for exactly this string. ${v.scope}`:`Natively tested in Factorio ${v.gameVersion}, for exactly this string`]];
 if(v.scenarios)f.push(['Scenarios that passed',v.scenarios.join(', ')]);
 return `<dl>${f.map(([k,x])=>`<dt>${esc(k)}</dt><dd>${esc(x)}</dd>`).join('')}</dl>`;
}
function card(v){
 const s=v.sections,rate=r=>r.perMinute===undefined?'—':fmt(r.perMinute);
 const makes=v.makes.length?table(['Item','Per minute'+(v.makes.some(r=>r.measured)?' (native measured, else the port figure)':' (port figure)')],v.makes.map(r=>`<tr><td>${esc(r.label)}</td><td class="num">${rate(r)}</td></tr>`).join('')):'';
 const needs=v.needs.length?table(['Item','Per minute'+(v.needs.some(r=>r.measured)?' (native measured, else the port figure)':' (port figure)')],v.needs.map(r=>`<tr><td>${esc(r.label)}</td><td class="num">${rate(r)}</td></tr>`).join('')):'';
 const ports=[...v.inputs.map(p=>['In',p]),...v.outputs.map(p=>['Out',p])].map(([d,p])=>`<tr><td>${d}</td><td>${esc(p.itemName)}</td><td>${esc(p.mode)}</td><td>${where(p)}<br><span class="muted">${esc(p.id)}${p.label?`: ${esc(p.label)}`:''}</span></td><td class="num">${p.perMinute===undefined?'—':fmt(p.perMinute)}</td></tr>`).join('');
 return `<article class="today-card agri-card${v.partial?' partial':''}" id="${esc(v.key)}" data-build-id="${esc(v.key)}"><div class="eyebrow">Build ${v.n} of ${BUILDS.length} · folder ${esc(v.key)}</div><h2>${v.n}. ${esc(v.name)}</h2>
<p>${esc(v.intended[0].toUpperCase()+v.intended.slice(1))}.</p>
<p class="native-status ${v.partial?'partial':'tested'}"><strong>${v.partial?'Partially native-tested':'Natively tested'}</strong>${v.partial?`: ${esc(v.scope)}`:` for exactly this string in Factorio ${esc(v.gameVersion)}`}</p>
<div class="today-actions"><button class="button primary" data-copy="${esc(v.key)}">Copy string</button><a class="button secondary" href="${esc(STRING_URL(v.key))}" download>Open the string (.txt)</a></div>
${factsHtml(v)}<h3>What it makes</h3>${makes}<h3>What it needs</h3>${needs}
<h3>Entrances and exits</h3><p class="muted">Tiles count from the top-left corner of the blueprint (column, row); world tile centres are the save's.</p>${table(['','Item','Belt, chest or link','Where','Per minute'],ports)}${v.power?`<p><strong>Power:</strong> connect the labelled substation or pole (panel text <code>${esc(v.power)}</code>).</p>`:''}
${s.start.length?`<h3>Starting it</h3>${list(s.start)}`:''}
${s.didNotPass.length?`<h3>What did not pass</h3>${list(s.didNotPass)}`:''}
<h3>Open numbers</h3>${list(s.open)}
${s.more.length?`<details><summary>More to know before connecting</summary>${s.more.map(x=>`<h4>${esc(x.title)}</h4>${list(x.lines)}`).join('')}</details>`:''}
<p class="hash">Blueprint SHA-256: <code>${esc(v.hash)}</code></p><details><summary>Import string</summary><textarea readonly aria-label="${esc(v.name)} import string">${esc(v.code)}</textarea></details></article>`;
}

/** The hand-off table: one row per flow marked `table`, with the figure of its source port. */
export function handoffRows(views){
 const by=Object.fromEntries(views.map(v=>[v.key,v])),rows=[];
 for(const f of FLOWS.filter(x=>x.table)){
  const t=f.table,src=by[t.from],ids=[].concat(t.port),ps=ids.map(id=>src.outputs.find(p=>p.id===id));
  if(ps.some(p=>!p))throw Error(`${t.from}: no port ${ids}`);
  const shared=ps.some(p=>p.shared),per=shared?Math.max(...ps.map(p=>p.perMinute)):ps.reduce((a,p)=>a+p.perMinute,0);
  rows.push({from:src,to:by[t.to],then:t.then&&by[t.then],item:ps[0].itemName,ports:ids.join(' + '),perMinute:per,how:f.how});
 }
 return rows;
}
function handoffHtml(views){
 const rows=handoffRows(views).map(r=>`<tr><td><a href="#${esc(r.from.key)}">${r.from.n} ${esc(r.from.name)}</a> → <a href="#${esc(r.to.key)}">${r.to.n} ${esc(r.to.name)}</a>${r.then?` → <a href="#${esc(r.then.key)}">${r.then.n} ${esc(r.then.name)}</a>`:''}</td><td>${esc(r.item)}</td><td class="num">${fmt(r.perMinute)}</td><td>${esc(r.how)}</td><td class="muted">${esc(r.ports)}</td></tr>`).join('');
 const egg=views.find(v=>v.n===6),net=egg.m.sizing?.perMinute?.netEggs;
 return table(['From → to','What','Per minute','How','Exit port'],rows)+(net!==undefined?`<p>Inside the egg cell the eggs never leave the wall: the three lineages make a net ${fmt(net)} eggs a minute and use them all.</p>`:'');
}
/** "What you need to supply": hand-fed starts and stocks, each quoted from the README or file that states it. */
export function supplyItems(views,builds){
 const by=Object.fromEntries(builds.map(b=>[b.spec.key,b])),v=Object.fromEntries(views.map(x=>[x.key,x])),q=(key,section,only,opt)=>readmeLines(by[key].readme,section,only,opt).map(plain);
 const egg=v['06-egg-cell'],hand=egg.inputs.find(p=>p.hand)?.hand,bots=by['08-lab-link'].readme.match(/(\d+) robots are the measured minimum/),planned=by['08-lab-link'].m.equipment.robots;
 if(!bots)throw Error('08-lab-link README no longer states the measured minimum of robots');
 return [
  {title:'Pentapod eggs, to start the egg cell',n:6,lines:[...q('06-egg-cell','Start and operation',/^3\./),...q('06-egg-cell','Native evidence (exact string, 2.1.25, protocol in `native-report.json`)',/^Seed figure/),...q('06-egg-cell','What did not pass, and what the brief expected',/^- \*\*Not tested\*\*/)]},
  {title:'Nutrients, fed by hand once',n:null,lines:[`Build 2: ${q('02-yumako-processing','Starting it (bootstrap)')[0]}`,`Build 3: ${q('03-jellynut-processing','Bootstrap')[0]}`,`Build 4: ${q('04-biflux','Bootstrap (hand-fed nutrients)')[0]}`,
   `Build 5: ${q('05-nutrients','Native evidence (exact string, 2.1.25, protocol in `native-report.json`)',/^Research:/,{sentences:/hand-fed nutrients/})[0]}`,
   `Build 6: the egg cell's start stock is ${fmt(egg.m.sizing.startNutrients)} nutrients per market egg (manifest, sizing.startNutrients), put in with the egg.`]},
  {title:'Water barrels for the egg cell, and the empties back',n:6,lines:[...q('06-egg-cell','Ports',/^- \*\*Water barrels/),`The three steel chests hold ${fmt(hand.barrelsHeld)} barrels (${fmt(hand.stackSlots)} stack slots); the cell uses ${fmt(hand.perMinute)} barrels a minute at 60 packs a minute (about ${fmt(hand.hourlyBarrels)} an hour).`]},
  {title:'Robots for the lab link',n:8,lines:[`${bots[1]} robots are the measured minimum for ${fmt(by['08-lab-link'].m.targets['agricultural-science-pack'])} packs a minute; the manifest plans for: ${planned}.`,...q('08-lab-link','Open numbers',/robots are free/)]}
 ];
}
function supplyHtml(views,builds){
 return supplyItems(views,builds).map(i=>`<section class="supply-item"><h3>${esc(i.title)}${i.n?` <span class="muted">(build ${i.n})</span>`:''}</h3>${list(i.lines)}</section>`).join('');
}
function mapHtml(views){
 const data=mapData(views),rows=[...featureRows(views).map(r=>`<tr><td>${esc(r.name)}</td><td>${esc(r.coords)}</td><td class="muted">${esc(r.source)}</td></tr>`),
  ...views.filter(v=>v.n<=7).map(v=>`<tr><td>${v.n} ${esc(v.name)}</td><td>${v.size.width} × ${v.size.height} tiles from ${esc(pt(v.rect.x0,v.rect.y0))} to ${esc(pt(v.rect.x1,v.rect.y1))}</td><td class="muted">origin read from ${esc(v.origin.source)}</td></tr>`)].join('');
 return `<section class="map" id="map"><h2>Where everything stands</h2><p>World tiles of the save, surface nauvis (x east, y south). Each blueprint is drawn as its footprint placed at the world origin its own files give, numbered with its folder number. The first picture shows the whole map: the chamber block, the soil squares, the towers and the natural jellynut strip. The second is a zoom on the chamber block. The pack line's provider chest is where the map ends: the lab link (build 8) is only chests at the labs and robots that carry the requests, so it is not drawn.</p>
<figure class="map-figure" id="map-full">${mapSvg('full',views,data)}<figcaption>Whole map. The dashed box is the zoom. The strip keeps going south past the edge of this picture.</figcaption></figure>
<figure class="map-figure" id="map-zoom">${mapSvg('zoom',views,data)}<figcaption>Chamber block, zoomed. The boxes overlap on purpose: the blueprints interleave (the nutrients box holds the nutrient chamber and the trunk, and the chambers of the other blueprints stand inside it). A ring or dot where two blueprints meet is the tile where one exit is the next entrance.</figcaption></figure>
<h3>Coordinates on the map</h3>${table(['Feature','World tiles','Source'],rows)}
<p class="muted">Origins are read from each blueprint's own files (ports.json or the manifest), tile (0, 0) being the world tile given. The egg cell is the yard of its manifest (x0, y0 to x1, y1 inclusive), which is why it is not the rough box of the brief.</p></section>`;
}

/** Tiles claimed by both the revision 6 egg cell (yard from its README grid) and the revision 6 pack line (its README layout), read from the two READMEs. */
export async function rev6YardOverlap(root=ROOT){
 const dir=k=>path.join(root,'blueprint-sources',FAMILY,'rev6',k,'README.md'),grid=(text,re,x0)=>{const m=new Map();for(const l of text.split('\n')){const g=l.match(re);if(g)[...g[2]].forEach((c,i)=>{if(c!=='.')m.set(`${x0+i},${+g[1]}`,c)})}return m};
 try{
  const egg=grid(await fs.readFile(dir('06-egg-cell'),'utf8'),/^\s+(\d\d) ([A-Za-z#=!.]{25})$/,170),pack=grid(await fs.readFile(dir('07-pack-line'),'utf8'),/^y(\d\d)  ([A-Za-z#.]{14})$/,179);
  return {tiles:[...pack.keys()].filter(k=>egg.has(k)).map(k=>k.split(',').map(Number)),packTiles:pack.size};
 }catch{return null}
}
export function renderPage(views,nav,builds,overlap=null){
 const partial=views.filter(v=>v.partial),total=views.length,loopTarget=views.find(v=>v.n===6).m.targets['agricultural-science-pack'];
 const toc=views.map(v=>`<li><a href="#${esc(v.key)}">${v.n}. ${esc(v.name)}</a>${v.partial?' (partially native-tested)':''}</li>`).join('');
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#171a1c"><title>${TITLE} · Factorio Command Center</title><link rel="stylesheet" href="../styles.css"><link rel="stylesheet" href="../flight-plans.css"><link rel="stylesheet" href="../todays-flight-builds/today.css"><link rel="stylesheet" href="agri.css"></head><body class="flight-workshop"><a class="skip-link" href="#main">Skip to content</a><aside class="sidebar" id="flight-sidebar" aria-label="Workshop navigation"><a class="flight-brand" href="../index.html"><span>FACTORIO<small>COMMAND CENTER</small></span></a><div class="flight-context">${nav}</div></aside><div class="workspace"><header class="topbar"><button class="icon-button mobile-menu" data-flight-menu aria-controls="flight-sidebar" aria-expanded="false">☰ Workshops</button><a href="../index.html?collection=flight-plans#blueprints">All flight blueprints in the library →</a></header><main id="main" class="today-guide agri-guide"><span class="eyebrow">BUILT ${esc(BUILT.toUpperCase())} · GLEBA ON NAUVIS</span><h1>${TITLE}</h1><p>${total} blueprints that make ${fmt(loopTarget)} agricultural science packs a minute in a closed loop, for Factorio ${esc(views[0].gameVersion)} Space Age (Gleba recipes on the save's surface nauvis). ${total-partial.length} of them are natively tested for exactly the string shown; ${partial.length?`${partial.map(v=>esc(v.name.toLowerCase())).join(' and ')} ${partial.length>1?'are':'is'} only partially native-tested (its card says what did not pass)`:'none is partial'}. Every figure below is read from the blueprint's own files.</p><ul class="toc"><li><a href="#map">The map: where everything stands</a></li><li><a href="#how-it-works">How the loop works</a></li>${toc}<li><a href="#supply">What you need to supply</a></li></ul><p role="status" id="copy-status" aria-live="polite"></p>
${mapHtml(views)}
<section class="how" id="how-it-works"><h2>How the loop works</h2><p>Farm → processing → biflux → nutrients → egg cell → pack line → labs (the labs are not on the map).</p><ol class="steps"><li><strong>Farm.</strong> Agricultural towers grow and harvest yumako and jellynut on their Gleba soil. The yumako farm hands its fruit to processing; the jellynut tower is built into jellynut processing.</li><li><strong>Processing.</strong> Biochambers with productivity modules make yumako mash and seeds from the fruit, and jelly and seeds from the jellynut. The seeds go back to the towers by logistic robots.</li><li><strong>Biflux.</strong> Mash and jelly make bioflux in two chambers: one feeds the nutrient chamber, the other feeds the pack line.</li><li><strong>Nutrients.</strong> One chamber turns bioflux into nutrients and one turbo belt trunk carries them to every chamber of the loop (their fuel) and to the egg cell.</li><li><strong>Egg cell.</strong> Three sealed pentapod lineages in a walled, laser-guarded yard make eggs from nutrients and water, and agricultural science packs from the eggs and bioflux. Eggs exist only here.</li><li><strong>Pack line.</strong> Carries bioflux into the cell and the finished packs out to one passive provider chest.</li><li><strong>Labs.</strong> Requester chests at the labs pull the packs from that chest by the existing logistic robots.</li></ol>
<h3>Hand-offs between the blueprints</h3>${handoffHtml(views)}</section>
${overlap&&overlap.tiles.length?`<section class="how" id="rev6-yard"><h2>Revision 6: egg cell and pack line share yard tiles</h2><p>In the revision 6 files (belt-free, crates and robots) the pack line stands inside the egg cell yard (x 170 to 194, y 74 to 98). Reading the two READMEs, ${overlap.tiles.length} of the ${overlap.packTiles} tiles the pack line claims are also claimed by the egg cell: ${overlap.tiles.map(t=>`(${t[0]}, ${t[1]})`).join(', ')}. Paste the egg cell first and check these tiles before placing the pack line; the two are not yet reconciled.</p></section>`:''}
<section class="builds" id="builds"><h2 class="group-title">The eight blueprints, in build order</h2><p>Build them in this order: each one takes what the ones before it make. The strings below are the published ones; the hash under each is the SHA-256 of that string.</p><div class="today-grid">${views.map(card).join('')}</div></section>
<section class="supply" id="supply"><h2>What you need to supply</h2><p>Everything else is made inside the loop. These are the starts and stocks you bring yourself, quoted from each blueprint's own README and files.</p>${supplyHtml(views,builds)}</section></main></div><script src="../flight-plans.js"></script><script src="../todays-flight-builds/today.js"></script></body></html>`;
}

export async function generate(siteRoot=path.resolve('site'),root=ROOT){
 const catalog=await readJSON(path.join(siteRoot,'data/catalog.json')),names=new Map([...catalog.items,...catalog.fluids].map(i=>[i.id,i.name]));
 const builds=await loadBuilds(root),views=builds.map(b=>describe(b,names));
 checkSave(views);
 const context={};vm.createContext(context);vm.runInContext(await fs.readFile(path.join(siteRoot,'flight-plans.js'),'utf8'),context);
 const out=path.join(siteRoot,ID);await fs.mkdir(out,{recursive:true});
 await fs.writeFile(path.join(out,'agri.css'),CSS);
 await fs.writeFile(path.join(out,'index.html'),renderPage(views,context.FlightPlans.links('../',ID),builds,await rev6YardOverlap(root)));
 return {count:views.length,id:ID};
}
/** The save's features that a blueprint file also states must agree with SAVE, or the map would lie. */
export function checkSave(views){
 const farm=views.find(v=>v.n===1),s=farm.m.soil?.square;
 if(!s||s.x0!==SAVE.yumakoSoil.x0||s.y0!==SAVE.yumakoSoil.y0||s.x1!==SAVE.yumakoSoil.x1||s.y1!==SAVE.yumakoSoil.y1)throw Error('the yumako soil square of the farm manifest differs from the save features');
 const t1=farm.entities.find(e=>e.name==='agricultural-tower'),t2=views.find(v=>v.n===3).m.tower.world;
 if(t1.cx!==SAVE.towers[0].x||t1.cy!==SAVE.towers[0].y)throw Error('tower T1 of the farm ports differs from the save features');
 if(t2.x!==SAVE.towers[1].x||t2.y!==SAVE.towers[1].y)throw Error('tower T2 of the jellynut processing manifest differs from the save features');
}

const CSS=`/* Agricultural science loop: additions to ../todays-flight-builds/today.css (cards, buttons, previews). Written by scripts/agricultural-science-loop.mjs. */
.agri-guide .toc{line-height:1.9;padding-left:20px}.agri-guide h2.group-title{margin:40px 0 4px}.agri-guide h3{margin:26px 0 8px}.agri-guide h4{margin:16px 0 6px}.agri-guide .muted{color:var(--muted,#9aa6a0);font-size:.85rem}
.agri-guide section{margin:28px 0}.agri-guide .steps{line-height:1.7;padding-left:22px}
.table-scroll{overflow-x:auto;max-width:100%}.agri-table{border-collapse:collapse;width:100%;font-size:.9rem}.agri-table th,.agri-table td{border:1px solid var(--border,#465249);padding:6px 10px;text-align:left;vertical-align:top;overflow-wrap:anywhere}.agri-table th{background:#192720}.agri-table td.num{text-align:right;font-variant-numeric:tabular-nums}
.map-figure{margin:20px 0;overflow-x:auto;max-width:100%}.map-figure svg{display:block;width:100%;min-width:640px;height:auto;border:1px solid var(--border,#465249);border-radius:6px}.map-figure figcaption{font-size:.85rem;color:var(--muted,#9aa6a0);margin-top:6px}
.agri-card ul{line-height:1.6}.agri-card h3{font-size:1.1rem}.agri-card details summary{cursor:pointer;margin-top:12px}.agri-guide .today-grid{margin-top:16px}
.native-status{border-left:4px solid #4fd1a5;padding:4px 12px;margin:10px 0}.native-status.partial{border-left-color:#e8b24a;background:#2a2412}.agri-card.partial{border-color:#e8b24a}
.supply-item ul{line-height:1.6}
@media(max-width:600px){.agri-table{font-size:.8rem}.agri-table th,.agri-table td{padding:4px 6px}}
`;

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)console.log(JSON.stringify(await generate()));
