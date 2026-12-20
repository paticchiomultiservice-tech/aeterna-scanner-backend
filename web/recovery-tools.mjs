// Standalone, volatile questions. Never upgrade or write the customer's passport.
import {blankPassport,upgradePassport} from './extra-model.mjs';
import {compileContinuity} from './continuity-compiler.mjs';
import {words} from './recovery-copy.mjs';

const channels={phone:'device',email:'cloud',person:'person',device:'device'};
const categories=['business','cloud','other'];
const resource=name=>'resource_channel-'+name;
const paths={phone:['phone'],mailPhone:['phone','email'],mail:['email'],person:['person'],second:['phone','device'],device:['device']};
export function routes(answers,changed=''){
  const p=upgradePassport(blankPassport(new Date().toISOString()));
  const c=p.continuity;
  c.primaryPhoneId=resource('phone');
  for(const [name,kind] of Object.entries(channels))c.resources.push({
    id:resource(name),kind,inventoryId:null,readiness:'declared_ready',mode:'independent',methodsComplete:true
  });
  const selected=categories.filter(k=>Object.hasOwn(paths,answers[k]));
  if(!selected.length)return [];
  for(const service of selected){
    const id='item_service-'+service, targetId='resource_service-'+service;
    p.inventory.push({id,service,access:'unknown',recovery:'unknown',testedAt:null});
    c.targetInventoryIds.push(id);
    c.resources.push({id:targetId,kind:'account',inventoryId:id,readiness:'declared_ready',mode:'methods',methodsComplete:true});
    const needs=paths[answers[service]];
    // An email accessible only on this phone requires both. An independent device is an OR.
    const options=answers[service]==='second'?needs.map(x=>[x]):[needs];
    options.forEach((via,i)=>c.methods.push({id:'method_recover-'+service+'-'+i,targetId,purpose:'recovery',
      readiness:'declared_ready',requires:via.map(resource)}));
  }
  const targets=selected.filter(k=>!changed||paths[answers[k]].includes(changed));
  if(!targets.length)return [];
  return compileContinuity(p,{targetInventoryIds:targets.map(k=>'item_service-'+k),excludedResourceIds:[c.primaryPhoneId]})
    .results.map(row=>({category:row.inventoryId.slice('item_service-'.length),state:row.status}));
}

// AETERNA-Mappa, updated 11/12 reference, evaluate(). Same predicates and order.
// Codes instead of sentences let all five locales share this single engine.
export function evaluate(it){
  const reasons=[];
  if(!it.where||it.where==='boh')reasons.push('where');
  if(it.bak==='no')reasons.push('none');
  else if(it.bak==='mai')reasons.push('unopened');
  else if(it.bak!=='si')reasons.push('check');
  if(it.find!=='si'&&it.find!=='na')reasons.push('help');
  const blocked=reasons.length>0;
  if(!it.prot||it.prot==='nessuno')reasons.push('who');
  if(it.need!=='oggi'&&it.need!=='poi')reasons.push('when');
  if(Number(it.life)>=3&&['cloud','mess','boh'].includes(it.where))reasons.push('years');
  return {status:it.need==='oggi'&&blocked?'urgent':reasons.length?'plan':'ok',reasons};
}

const fields={kind:['files','photo','order'],where:['local','cloud','mess','boh'],bak:['no','mai','si','boh'],
  find:['si','no','na'],prot:['self','provider','nessuno'],need:['oggi','poi','boh'],life:['1','3','30']};
function download(name,text){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  a.download=name+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
export function createRecoveryTools(){
  let answers={},changed='',items=[],draft={};
  const reset=()=>{answers={};changed='';items=[];draft={};};
  function render(lang,phone){
    const w=words(lang);
    const select=(key,values,current,first=w.skip)=>`<label>${w[key]}<select name="${key}"><option value="">${first}</option>${values.map(v=>`<option value="${v}" ${current===v?'selected':''}>${w[v]}</option>`).join('')}</select></label>`;
    const button=(action,label,primary=false)=>`<button type="button" class="${primary?'strong':''}" data-rec="${action}">${label}</button>`;
    const results=phone?routes(answers,changed):[];
    const rows=items.map(x=>({...x,...evaluate(x)})).sort((a,b)=>['urgent','plan','ok'].indexOf(a.status)-['urgent','plan','ok'].indexOf(b.status));
    const content=phone?`<div class="rec-fields">${categories.map(k=>select(k,Object.keys(paths),answers[k])).join('')}</div>
      ${Object.keys(answers).length?`<div class="rec-filter">${select('changed',['phone','email','person'],changed,w.all)}</div>
      <div role="status"><strong>${w.count} · ${results.length}</strong>${results.map(r=>`<article data-route="${r.state}"><b>${w[r.category]} · ${r.state==='declared_route'?w.route:w.blocked}</b><p>${w[answers[r.category]]}. ${r.state==='declared_route'?w.try:w.fix}</p></article>`).join('')}</div>
      <div class="rec-actions">${results.length?button('card',w.card,true):''}${button('clear',w.clear)}</div>`:''}`:
      `<div class="rec-fields">${Object.entries(fields).map(([k,v])=>select(k,v,draft[k],w.choose)).join('')}</div>
      <div class="rec-actions">${button('add',w.add,true)}${button('clear',w.clear)}</div>
      <p role="status" data-rec-note></p>
      ${rows.map((r,i)=>`<article data-map-state="${r.status}"><b>${i+1}. ${w[r.kind]} · ${w[r.status]}</b>
      <p>${w[r.need]} · ${w[r.life]} · ${w[r.where]}</p>${r.reasons.map(k=>`<p>${w['reason_'+k]}</p>`).join('')}</article>`).join('')}
      ${rows.length?`<p>${w.plain}</p>${button('txt',w.txt)}`:''}`;
    return `<section class="rec-tool" id="${phone?'phone-test':'local-map'}">
      <small>${w[phone?'free':'passport']}</small><h3>${w[phone?'title':'map']}</h3>
      <p>${w[phone?'ask':'intro']}</p>${content}</section>`;
  }
  function bind(root,lang){
    const w=words(lang);
    for(const phone of [true,false]){
      const el=root.querySelector(phone?'#phone-test':'#local-map');
      if(!el)continue;
      const paint=focus=>{
        const template=document.createElement('template');template.innerHTML=render(lang,phone);
        el.replaceChildren(...template.content.firstElementChild.childNodes);
        if(focus)el.querySelector(focus)?.focus({preventScroll:true});
      };
      el.onchange=event=>{
        const {name,value}=event.target;
        if(!phone){if(Object.hasOwn(fields,name))draft[name]=value;return;}
        if(name==='changed')changed=value;
        else if(categories.includes(name)){
          if(Object.hasOwn(paths,value))answers[name]=value;else delete answers[name];
          changed='';
        }else return;
        paint('select[name="'+name+'"]');
      };
      el.onclick=event=>{
        const action=event.target.closest('button[data-rec]')?.dataset.rec;
        if(!action)return;
        if(action==='card'){
          const group=routes(answers,changed);
          download('AETERNA', [w.title,w.count+' · '+group.length,...group.map((x,i)=>(i+1)+'. '+(x.state==='declared_route'?w.try:w.fix))].join('\n'));
          return;
        }
        if(action==='txt'){
          if(confirm(w.plain))download('AETERNA',w.map+'\n'+[...el.querySelectorAll('article')].map(a=>a.innerText).join('\n\n'));
          return;
        }
        if(action==='clear'){
          if(phone){answers={};changed='';}else{items=[];draft={};}
        }
        else if(action==='add'){
          const missing=Object.keys(fields).find(k=>!fields[k].includes(draft[k]));
          if(missing){el.querySelector('[data-rec-note]').textContent=w.choose+' · '+w[missing];el.querySelector('[name="'+missing+'"]').focus();return;}
          items.push(draft);draft={};
        }
        paint('[data-rec="'+action+'"]');
        if(!phone&&action!=='clear')el.querySelector('article')?.scrollIntoView({block:'nearest'});
      };
    }
  }
  return {renderPhone:lang=>render(lang,true),renderMap:lang=>render(lang,false),bind,reset};
}
