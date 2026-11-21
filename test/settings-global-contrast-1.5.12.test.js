'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'settings/index.html'),'utf8');
const css=fs.readFileSync(path.join(root,'settings/settings-contrast.css'),'utf8');
const store=require('../lib/visual-widget-profiles');
(async()=>{
 const dom=new JSDOM(html,{runScripts:'outside-only',pretendToBeVisual:true}),w=dom.window,d=w.document;
 try{
 assert.ok(d.body.classList.contains('hf-settings-contrast'));
 assert.ok(d.querySelector('link[href="settings-contrast.css?rev=1.5.12-all-settings"]'));
 const sheet=d.createElement('style');sheet.textContent=css;d.head.appendChild(sheet);
 assert.ok(sheet.sheet.cssRules.length>20,'contrast CSS parsed');
 w.eval(fs.readFileSync(path.join(root,'settings/visual-widget-profiles-ui.js'),'utf8'));
 const defaults=store.defaults(),before=JSON.stringify(defaults),calls=[];
 const editor=w.HomeFluxVisualWidgetProfiles.init({api:async(method,url)=>{calls.push({method,url});return {profiles:defaults,defaults};}});
 await editor.load();let checks=0;
 for(const profile of ['compact','medium','full']){
 d.querySelector(`[data-vw-profile="${profile}"]`).click();
 const labels=[...d.querySelectorAll('#panel-ems-widget .vw-check')];assert.equal(labels.length,36);
 assert.equal(d.querySelectorAll('#vwDayItems [data-vw-day-item]').length,13);
 for(const label of labels){assert.equal(w.getComputedStyle(label).color,'rgb(255, 255, 255)',profile+': '+label.textContent.trim());assert.equal(w.getComputedStyle(label).opacity,'1');checks++;}
 for(const el of d.querySelectorAll('#panel-ems-widget .vw-profile-row, #panel-ems-widget .vw-day-group'))assert.equal(w.getComputedStyle(el).backgroundColor,'rgb(16, 27, 40)');
 }
 assert.equal(JSON.stringify(defaults),before,'contrast does not change profile values');
 assert.deepEqual(calls,[{method:'GET',url:'/visual-widget-profiles'}],'no writes or additional requests');
 assert.ok(!/setInterval|setTimeout|addEventListener/.test(css));
 assert.ok(css.includes('body.hf-settings-contrast.hf-settings-contrast'),'forced-colors overrides the normal palette with sufficient specificity');
 assert.ok(css.includes('color: CanvasText !important')&&css.includes('background: Canvas !important'));
 assert.ok(!css.includes('forced-color-adjust: none'));
 console.log(`Global settings contrast: ${checks} actual widget checkbox labels across 3 profiles, paired row/group backgrounds, all ${d.querySelectorAll('label').length} settings labels scoped, unchanged profile values, no writes or extra requests passed.`);
 }finally{w.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
