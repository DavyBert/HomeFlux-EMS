'use strict';
const fs=require('fs'),assert=require('assert/strict'),vm=require('vm'),{JSDOM,VirtualConsole}=require('jsdom');
const html=fs.readFileSync('widgets/status/public/visual.html','utf8'),classic=fs.readFileSync('widgets/status/public/index.html','utf8');
const D=require('../lib/widget-device-status');
const outer=new JSDOM('<div></div>'),context=vm.createContext({document:outer.window.document,Date,console});
vm.runInContext([...classic.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n'),context);
const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...x)=>errors.push(x.join(' ')));
const dom=new JSDOM(html,{url:'https://homey.local/visual.html?live=1',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
const w=dom.window;const sent=[];w.postMessage=msg=>sent.push(msg);
let apiCalls=0;w.fetch=()=>{apiCalls++;throw new Error('Details cannot fetch')};
for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g))w.eval(m[1]);
const message=(type,data)=>w.dispatchEvent(new w.MessageEvent('message',{source:w.parent,data:{type,...data}}));
const base=D.project({settings:{hvacCount:4,evCount:4,batteryCount:0},inputs:{gridPowerW:600,pvPowerW:4000},tariff:{label:'Test',className:'cheap'},
 hvacs:Array.from({length:4},(_,i)=>({enabled:true,name:'Zeer lange HVAC-naam '+i+' <script>',permanentControlEnabled:true,permanent:true,automaticControlEnabled:true,roomTemperatureC:18,desiredSetpointC:23,outputSetpointC:23,received:{mode:true},actualMode:i===3?'off':i===2?'fan':'heat',reportedMode:i===3?'off':i===2?'fan':'heat',actualPowerOn:i!==3,outputPowerOn:i!==1,energySource:i===0?'pv':'tariff',powerCommandPending:i===1,desiredPowerOn:i!==1,reason:'Test HVAC'})),
 evs:Array.from({length:4},(_,i)=>({enabled:true,name:'Zeer lange EV-naam '+i+' <script>',connected:i!==3,received:{connected:true},mode:i===2?'emergency':'smart',controlType:'current',actualCurrentFresh:true,actualCurrentA:i<2?10:0,outputAllowed:i!==1,outputCurrentA:i===1?0:10,measuredPowerW:i<2?2300:0,source:i===0?'pv':'tariff',phaseLimited:i===0,soc:50,planningTargetSoc:80,planningTargetTime:'17:00',reason:'Test EV'}))});
let cases=0;
try{
 for(const language of ['nl','en','de','fr','es'])for(const light of [false,true])for(const scale of [50,100,150]){
  const locale=require('../locales/'+language+'.json'),Homey={__:key=>key.split('.').reduce((v,k)=>v?.[k],locale)??key};
  const bundle=language==='nl'?{language,exact:{}}:{...require('../settings/translations/'+language+'.json'),language};
  const data=structuredClone(base);data.deviceDetails=context.widgetDeviceDetails(data,Homey);
  message('homeflux.visual.widgetConfig',{translations:bundle,scale});
  message('homeflux.visual.appearance',{backgroundBrightness:light?90:10,cardBrightness:light?90:10,graphTransparent:light});
  message('homeflux.visual.status',{status:data});
  const doc=w.document,hs=doc.querySelectorAll('.hvac-unit'),es=doc.querySelectorAll('.ev-card');
  assert.equal(hs.length,4);assert.equal(es.length,4);assert(hs[0].classList.contains('pv'));assert(hs[1].classList.contains('pending'));
  assert(es[1].classList.contains('active'),'still charging after STOP');assert(!es[2].classList.contains('active'),'permission is not charging');
  assert(doc.querySelector('#hvacCount').textContent.includes('3'));assert(doc.querySelector('#hvacDetail').hidden);assert(doc.querySelector('#evDetail').hidden);
  const prior=hs[0];message('homeflux.visual.status',{status:structuredClone(data)});assert.strictEqual(doc.querySelector('.hvac-unit'),prior,'unchanged status keeps card node');
  const before=sent.length;hs[1].click();assert(!doc.querySelector('#hvacDetail').hidden);assert(doc.querySelector('#hvacDetail').textContent.includes(locale.widget.status.deviceDetail.pending));
  message('homeflux.visual.status',{status:structuredClone(data)});assert(!doc.querySelector('#hvacDetail').hidden,'selected detail survives refresh');
  doc.querySelector('[data-close="hvac"]').click();assert(doc.querySelector('#hvacDetail').hidden);
  doc.querySelector('[data-ev="0"]').click();assert(!doc.querySelector('#evDetail').hidden);assert(doc.querySelector('#evDetail').textContent.includes(locale.widget.status.deviceDetail.actualPower));
  doc.querySelector('[data-close="ev"]').click();
  assert(!doc.querySelector('#evDetail script'));assert(!doc.querySelector('#hvacGrid script'));assert.equal(apiCalls,0);
  assert(!sent.slice(before).some(e=>/statusRequest|savingsRequest/.test(e.type)),'opening details causes no data requests');cases++;
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({domConfigurations:cases,languages:5,themes:2,scaleConfigurations:3,apiCalls,errors,renderedPixelGeometry:false}));
}finally{dom.window.close();outer.window.close()}
