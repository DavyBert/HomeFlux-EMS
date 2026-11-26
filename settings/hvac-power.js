/* Grouped manual electrical watts. UI events only; no timer or server polling. */
(function(root){'use strict';
const INFO="Automatische vermogensmetingen voor HVAC worden uitgeschakeld. Geef voor elk HVAC-apparaat het nominale elektrische vermogen voor verwarmen en koelen op. Deze instellingen bevinden zich onderaan bij het betreffende HVAC-apparaat, onder 'Aanvullend en geavanceerd'. HomeFlux gebruikt deze waarden voor de vermogensplanning en coördinatie van de HVAC-apparaten.";
const stem=i=>'hvac'+(i===1?'':i),valid=v=>v!==''&&Number.isInteger(Number(v))&&Number(v)>=1&&Number(v)<=20000;
function init({document:doc,translate:t}){
 const q=id=>doc.getElementById(id),panel=q('panel-hvac');
 for(let i=1;i<=10;i++){
  const group=doc.createElement('div');group.id=stem(i)+'NominalPowerGroup';group.className='setting-cluster hidden';
  for(const [mode,label] of [['heat','Nominaal elektrisch vermogen verwarmen (W)'],['cool','Nominaal elektrisch vermogen koelen (W)']]){
   const row=doc.createElement('div');row.className='homey-form-group';const title=doc.createElement('label'),input=doc.createElement('input');
   input.id=stem(i)+'Nominal'+mode+'W';input.type='number';input.min='1';input.max='20000';input.step='1';input.className='homey-form-input';title.htmlFor=input.id;title.className='homey-form-label';title.textContent=t(label);row.append(title,input);group.append(row);
  }
  const note=doc.createElement('p');note.className='muted';note.textContent=t('Vul het elektrische opgenomen vermogen in, niet het thermische verwarmings- of koelvermogen.');group.append(note);
  const state=doc.createElement('div');state.id=stem(i)+'NominalPowerStatus';state.className='statusline';state.setAttribute('role','status');group.append(state);
  q('hvacInstancePanel'+i).prepend(group);
 }
 function read(){return {version:1,manual:q('hvacManualNominalEnabled').checked,units:Array.from({length:10},(_,i)=>Object.fromEntries(['heat','cool'].map(mode=>{const raw=q(stem(i+1)+'Nominal'+mode+'W').value.trim();return [mode+'W',valid(raw)?Number(raw):null];})))};}
 function validate(){if(!q('hvacManualNominalEnabled').checked)return null;for(let i=1;i<=Number(q('hvacCount').value);i++)for(const mode of ['heat','cool']){const field=q(stem(i)+'Nominal'+mode+'W');if(field.validity?.badInput||field.value.trim()!==''&&!valid(field.value))return {field,message:t('HVAC {0}: nominaal elektrisch vermogen moet een geheel getal van 1 tot 20000 W zijn.').replace('{0}',String(i))};}return null;}
 function refresh(){const manual=q('hvacManualNominalEnabled').checked,missing=[];q('hvacManualNominalInfo').classList.toggle('hidden',!manual);q('hvacManualNominalInfo').textContent=t(INFO);
  for(let i=1;i<=10;i++){
   q(stem(i)+'NominalPowerGroup').classList.toggle('hidden',!manual);
   const shared=q(stem(i)+'SharedPowerEnabled')?.checked,root=Number(q(stem(i)+'SharedPowerWith')?.value)||0;
   const incomplete=['heat','cool'].some(mode=>!valid(q(stem(i)+'Nominal'+mode+'W').value));
   const node=q(stem(i)+'NominalPowerStatus');node.textContent=shared?t('Vermogen van gedeelde HVAC {0} wordt gebruikt.').replace('{0}',String(root)):incomplete?t('Nominale HVAC-vermogens nog niet volledig ingevuld'):t('Handmatig nominaal HVAC-vermogen');
   if(manual&&!shared&&incomplete&&i<=Number(q('hvacCount').value)&&q(stem(i)+'Enabled')?.checked)missing.push('HVAC '+i);
   for(const b of q('hvacInstancePanel'+i).querySelectorAll('[data-hvac-learn],[data-hvac-review]')){
    if(manual){b.dataset.hvacPowerDisabled='1';b.disabled=true;}else if(b.dataset.hvacPowerDisabled){delete b.dataset.hvacPowerDisabled;b.disabled=Boolean(shared||q(stem(i)+'Enabled')?.checked===false||q(stem(i)+'AutomaticControlEnabled')?.checked===false);}
   }
  }
  q('hvacManualNominalStatus').textContent=missing.length?t('Nominale HVAC-vermogens nog niet volledig ingevuld')+': '+missing.join(', '):'';
 }
 function load(raw){q('hvacManualNominalEnabled').checked=raw?.manual===true;for(let i=1;i<=10;i++)for(const mode of ['heat','cool']){const v=raw?.units?.[i-1]?.[mode+'W'];q(stem(i)+'Nominal'+mode+'W').value=v!==null&&v!==undefined?String(v):'';}refresh();}
 // These listeners exist only while the settings page is open. Backend event
 // registrations, device listeners and the regular settings refresh stay intact.
 panel.addEventListener('change',refresh);panel.addEventListener('input',event=>{if(/Nominal|hvacManual/.test(event.target.id))refresh();});
 return {read,validate,refresh,load};
}
root.HomeFluxHvacPower={init};
})(typeof globalThis!=='undefined'?globalThis:this);
