import {createWorkPanel} from './work-ui.mjs';
import {WORK_COPY} from './work-copy.js';
import {createCapsuleFolder} from './capsule-folder.mjs';
import {createBrowserCapsuleDeviceStore} from './capsule-device.mjs';
import {plainGuide} from './plain-guide.js';
import {createRecoveryTools} from './recovery-tools.mjs';
import {openGuide} from './guide.mjs';
import {createCapsulePanel} from './capsule-panel.js';
import {createFlowMotion} from './flow-motion.js';
import {navigation, pageTitle, summary, memoryQuestion, passportOverview} from './overview.mjs';
import {overviewCopy} from './overview-copy.mjs';
import {dailyAction, renderDailyPulse, pulseCopy, confirmation} from './daily-pulse.mjs';
import {renderUpdates, updatesCopy} from './updates.mjs';
import {createProfileSync} from './profile-sync.mjs';
import {PROFILE_COPY} from './profile-copy.js';
import {renderServices,bindServices} from './commercial-panel.js';
import {createPhonePanel,phoneAccountLabel} from './phone-panel.js';
import {phoneCopy} from './phone-copy.js';
import {invalidateImportedContinuity,evaluatePhone} from './phone-model.mjs';
import {GOALS,CLIENTS,PHASES,DIMENSIONS,STATES,PREFERENCES as LEGACY_PREFERENCES,PHASE_DIMENSIONS,setGoal,setClient,recordPhase,setPreference,effectivePhaseStatus,simulate} from './core-model.mjs';
import {blankPassport,validatePassport,upgradePassport,withContinuity,PHONE_SCHEMA,withJourney,withCare,saveRecord,removeRecord,exportPassport,primaryAction,dependencyWarnings,SERVICES,ACCESS,RECOVERY,AGENTS,PURPOSES,DELEGATION_STATES} from './extra-model.mjs';
import {resumeBlock,importDocument,MAX_DOCUMENT_BYTES} from './document-format.mjs';
import {CORE_COPY,SOURCES} from './core-copy.js';
import {EXTRA_COPY} from './extra-copy.js';
import {LEARNING_COPY,WORKSHEET_COPY} from './learning-copy.js';
import {createCarePanel} from './care-panel.js';
import {SERVICE_CATALOG,ACCOUNT_PLANS} from './service-catalog.js';

const SUPPORT='mailto:info@aeternadigitallegacy.com';
const PREFERENCES={helper:LEGACY_PREFERENCES.helper,agent:LEGACY_PREFERENCES.agent};
const VIEWS=['today','updates','plan','protocol','passport','care','ai','simulator','scanner'];
const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function createWorkspace({root,getLocale=()=> 'it',onViewChange=()=>{},profileRequest=null,deviceRequest=null}={}){
  if(!root)throw Error('Missing journey root');
  const flowMotion=createFlowMotion(root);
  let memorySkipped=false,fromFile=false;
  let disclosureView=null,capsuleDeviceStore=null,capsuleDeviceState='idle',capsuleDeviceJob=null,capsuleFolder=null,workFolderReady=true;
  let account=null,p=null,view='today',activePhase=null,scenario='phone',locale='it',feedback='',serial=0,baseline='',exportRequested='',editingInventory=null,editingAgent=null,hasCopy=false;
  const urls=new Set(),now=()=>new Date(Math.max(Date.now(),Date.parse(p?.updatedAt||'')||0)).toISOString();

  function phoneEntry(){const copy=phoneCopy(lang());return `<section class="core-card"><h4>${h(copy.title)}</h4><p>${h(copy.intro)}</p>${btn(copy.entry,'data-phone-open')}</section>`;}
  function worksheets(ids){
    const copy=WORKSHEET_COPY[lang()],title=ids.length===1?copy[ids[0]].title:copy.title;
    return `<details id="worksheets-${ids[0]}" class="core-card core-worksheets"><summary>${h(title)}</summary>${ids.map(id=>{
      const item=copy[id];
      return `<section>${ids.length>1?`<h4>${h(item.title)}</h4>`:''}<ol class="core-exercise">${item.steps.map(step=>`<li>${h(step)}</li>`).join('')}</ol>${btn(copy.download,`data-worksheet="${id}" aria-label="${h(copy.download+' · '+item.title)}"`)}</section>`;
    }).join('')}<p class="core-small">${h(copy.private)}</p></details>`;
  }
  function downloadWorksheet(id){
    if(!['renewals','memories','callback'].includes(id))return;
    const copy=WORKSHEET_COPY[lang()],item=copy[id];
    const body=['AETERNA Digital Legacy',item.title,'',...item.steps.map((step,index)=>`${index+1}. ${step}`),'',copy.private,'',...item.fields.map(field=>`${field}\n________________________________________`),''].join('\n');
    download(`AETERNA-${id}-${lang()}.txt`,body,'text/plain;charset=utf-8');
  }
  let services=null,profileState={state:'local',enabled:false,pending:false};
  const localCapabilities=()=>({state:'ready',ok:true,passport_schemas:['aeterna.passport.v3',PHONE_SCHEMA],phone_loss:true,transition_guard:'aeterna.phone-loss.v1',localOnly:true});
  let phoneCapabilities=profileRequest?{state:'idle'}:localCapabilities(),capabilityJob=null;
  const profileText=()=>PROFILE_COPY[lang()];
  const sync=profileRequest?createProfileSync({request:profileRequest,capabilities:ensurePhoneCapabilities,onRemote:value=>{if(!account)return;fromFile=false;p=value;baseline=fingerprint();exportRequested='';hasCopy=false;editingInventory=null;editingAgent=null;carePanel.reset();phonePanel.reset();},onStatus:value=>{profileState=value;if(value.state==='saved'&&p)baseline=fingerprint();if(account)render({keepFocus:true});}}):null;
  function queueSave(){if(sync&&p)sync.changed(p);}
  const lang=()=>Object.hasOwn(CORE_COPY,locale)&&Object.hasOwn(EXTRA_COPY,locale)?locale:'it';
  const C=()=>({...CORE_COPY[lang()],nav:{today:CORE_COPY[lang()].ui.today,plan:CORE_COPY[lang()].ui.plan,protocol:CORE_COPY[lang()].ui.protocol,passport:CORE_COPY[lang()].ui.passport,simulator:CORE_COPY[lang()].ui.simulator,scanner:CORE_COPY[lang()].ui.scanner}}),X=()=>EXTRA_COPY[lang()];
  const ui=k=>{const v=C().ui[k];if(typeof v!=='string')throw Error('Missing CORE key '+k);return v;};
  const L=()=>{const copy=LEARNING_COPY[lang()];return {...copy,glossary:Object.fromEntries(Object.entries(copy.glossary).map(([key,value])=>[copy.terms[key],value]))};};
  const x=k=>{const v=k==='downloadThenLeave'?L().ui.downloadAndStay:X().ui[k];if(typeof v!=='string')throw Error('Missing extension key '+k);return v;};
  const text=v=>typeof v==='string'?v:v?.title||(v?.name?v.name+(v.help?' — '+v.help:''):'');
  const j=()=>p.journey,title=id=>C().phases[id].title;
  const stateLabel=s=>C().ui.states[s],status=id=>effectivePhaseStatus(j(),id,now());
  const date=v=>v?new Intl.DateTimeFormat(lang(),{dateStyle:'medium',timeStyle:'short'}).format(new Date(v)):ui('notSet');
  const btn=(label,attrs='',primary=false)=>`<button type="button" class="core-button${primary&&view!=='today'&&view!=='passport'?' core-primary':''}" ${attrs}>${h(label)}</button>`;
  const select=(id,label,choices,value,labels,attrs='')=>{
    if(id==='core-client')label=L().ui.context;
    if(id==='core-phase-status'&&activePhase){value=status(activePhase);label=L().ui.stateQuestion;}
    const forms=L().forms;
    const fieldNames={'inv-service':forms.inventory.serviceLabel,'inv-access':forms.inventory.accessLabel,'inv-recovery':forms.inventory.recoveryLabel};
    if(fieldNames[id])label=fieldNames[id];
    const general={'inv-service':forms.inventory.serviceHelp,'inv-access':forms.inventory.accessHelp,'inv-recovery':forms.inventory.recoveryHelp,'ai-agent':forms.ai.agentHelp,'ai-purpose':forms.ai.purposeHelp,'ai-state':forms.ai.stateHelp,'core-phase-status':forms.protocol.stateHelp};
    const selected=id==='core-phase-status'?L().states[value]:id==='inv-access'?L().access[value]:id==='inv-recovery'?L().recovery[value]:id==='ai-state'?L().delegationStates[value]:id==='ai-agent'?L().ui.aiMeaning:'';
    const help=[general[id],selected].filter(Boolean).join(' ');
    const due=id==='core-phase-status'&&activePhase&&status(activePhase)!==j().phases[activePhase].status?L().ui.reviewDue:'';
    return `<label for="${id}">${h(label)}</label><select id="${id}" ${attrs}${help||due?` aria-describedby="${id}-help"`:''}>${choices.map(k=>`<option value="${h(k)}" ${k===value?'selected':''}>${h(labels?.[k]||k)}</option>`).join('')}</select>${help||due?`<p id="${id}-help" class="core-small core-option-help">${h(help)} ${h(due)}</p>`:''}`;
  };
  const fingerprint=()=>p?JSON.stringify(validatePassport(p)):'';
  const dirty=()=>Boolean(p&&fingerprint()!==baseline);
  const carePanel=createCarePanel({getPassport:()=>p,updateCare:fn=>change(()=>withCare(p,fn(p.care),now())),getLanguage:lang,now,download:(...args)=>download(...args),rerender:()=>render({keepFocus:true})});
  const phonePanel=createPhonePanel({getPassport:()=>p,getLanguage:lang,now,updateContinuity:value=>change(()=>withContinuity(p,value,now())),rerender:()=>render({keepFocus:true}),onOpenInventory:()=>navigate('passport'),onOpenGuide:id=>{activePhase=id;view='protocol';render({focus:true});},onExport:()=>exportFile('html'),getProfileState:()=>profileState,getCapabilities:()=>phoneCapabilities,canDeclare:()=>Boolean(p?.schema===PHONE_SCHEMA&&(profileState.enabled?sync?.isAcknowledged(p):!['loading','error','conflict','unsupported','invalid_transition'].includes(profileState.state))),onStart:startPhone});
  const recovery=createRecoveryTools();
  
  const capsulePanel=createCapsulePanel({getPassport:()=>p,getLanguage:lang,now,rerender:()=>render({keepFocus:true}),getDeviceStore:()=>capsuleDeviceStore,getDeviceAvailability:()=>capsuleDeviceState,getFolder:()=>capsuleFolder});
  const workPanel=createWorkPanel({getFolder:()=>capsuleFolder,getLanguage:lang,rerender:()=>render({keepFocus:true}),download,
    isPreparing:()=>!workFolderReady||capsuleDeviceState==='loading'||profileState.state==='loading',
    getSnapshot:()=>({passport:validatePassport(p),passportKey:fingerprint(),capsule:capsulePanel.captureWork(),passportHtml:printable().replace('</body>',carePanel.printable()+'</body>'),at:now()}),
    acceptSaved:value=>{const passportCurrent=fingerprint()===value.passportKey;if(passportCurrent){baseline=value.passportKey;hasCopy=true;exportRequested='';}const capsuleCurrent=capsulePanel.acceptWorkSave(value.capsule);return passportCurrent&&capsuleCurrent;},
    shouldConfirm:value=>dirty()||capsulePanel.hasUnsavedChanges()||Boolean(value.passport&&profileState.enabled),
    restoreSnapshot:value=>{
      if(value.passport){fromFile=true;const loaded=p.schema===PHONE_SCHEMA&&value.passport.schema!==PHONE_SCHEMA?upgradePassport(value.passport):value.passport;p=loaded;baseline=fingerprint();exportRequested='';editingInventory=null;editingAgent=null;hasCopy=true;carePanel.reset();phonePanel.reset();}
      if(value.capsule)capsulePanel.restoreWork(value.capsule);
      view='passport';feedback='';if(value.passport)queueSave();
    }
  });
  function prepareCapsuleFolder(scope){
    const version=serial;capsuleFolder=createCapsuleFolder({scope});workFolderReady=!capsuleFolder;
    if(capsuleFolder)void capsuleFolder.ready().catch(()=>{}).finally(()=>{if(version===serial&&account){workFolderReady=true;render({keepFocus:true});}});
  }
  function ensureCapsuleDevice(){
    if(capsuleDeviceState!=='idle'||!account)return;
    if(!deviceRequest){capsuleDeviceState='unavailable';return;}
    const version=serial;capsuleDeviceState='loading';
    capsuleDeviceJob=Promise.resolve().then(()=>deviceRequest()).then(result=>{
      if(version!==serial||!account)return;
      if(result?.ok!==true||typeof result.scope!=='string'||! /^[a-f0-9]{64}$/.test(result.scope))throw Error('INVALID_DEVICE_SCOPE');
      prepareCapsuleFolder(result.scope);capsuleDeviceStore=createBrowserCapsuleDeviceStore(result.scope);capsuleDeviceState=capsuleDeviceStore?'ready':'unavailable';
    }).catch(()=>{if(version===serial)capsuleDeviceState='unavailable';}).finally(()=>{if(version===serial&&account){capsuleDeviceJob=null;render({keepFocus:true});}});
  }
  async function ensurePhoneCapabilities(){
    if(!profileRequest)return localCapabilities();
    if(phoneCapabilities.state==='ready')return phoneCapabilities;
    if(capabilityJob)return capabilityJob;
    const version=serial;phoneCapabilities={state:'loading'};if(account)render({keepFocus:true});
    const job=(async()=>{try{const data=await profileRequest('/api/workspace/capabilities');if(version!==serial)return null;const keys=['ok','passport_schemas','phone_loss','transition_guard'];if(!data||Object.keys(data).length!==keys.length||Object.keys(data).some(key=>!keys.includes(key))||data.ok!==true||!Array.isArray(data.passport_schemas)||!data.passport_schemas.every(value=>['aeterna.passport.v3',PHONE_SCHEMA].includes(value))||typeof data.phone_loss!=='boolean'||!(data.transition_guard===null||data.transition_guard==='aeterna.phone-loss.v1'))throw Error('INVALID_CAPABILITIES');phoneCapabilities={...data,state:'ready'};return phoneCapabilities;}catch{if(version===serial)phoneCapabilities={state:'error'};return null;}finally{if(version===serial){capabilityJob=null;if(account)render({keepFocus:true});}}})();capabilityJob=job;return job;
  }
  async function startPhone(){const version=serial;if(sync){const capability=await ensurePhoneCapabilities();if(version!==serial||!account)return false;if(capability?.phone_loss!==true||!capability.passport_schemas.includes(PHONE_SCHEMA)||capability.transition_guard!=='aeterna.phone-loss.v1'){feedback=phoneCopy(lang()).notAvailable;render({keepFocus:true});return false;}}return change(()=>upgradePassport(p));}
  function openPhone(){scenario='phone';navigate('simulator');}
  async function enableProfile(){const version=serial;if(p?.schema===PHONE_SCHEMA){const capability=await ensurePhoneCapabilities();if(version!==serial||!account)return false;if(capability?.phone_loss!==true||!capability.passport_schemas.includes(PHONE_SCHEMA)){feedback=phoneCopy(lang()).notAvailable;render({keepFocus:true});return false;}if(p.continuity.checks.some(row=>['declared_success','declared_failure'].includes(row.status))){p=validatePassport({...p,updatedAt:now(),continuity:invalidateImportedContinuity(p.continuity)});phonePanel.reset();queueSave();feedback=phoneCopy(lang()).localProofReview;render({keepFocus:true});}}return sync?.enable();}
  const heading=(key,lead)=>`<div class="core-section-heading"><p class="core-eyebrow">AETERNA CORE · PULSE365</p><h3 id="core-view-title" tabindex="-1">${h(key)}</h3><p>${h(lead||'')}</p></div>`+plainGuide(view,lang());
  const sources=ids=>(ids||[]).filter(id=>SOURCES[id]).map(id=>`<a href="${h(SOURCES[id].url)}" target="_blank" rel="noopener noreferrer">${h(SOURCES[id].title)} ↗</a>`).join('');
  function profileBar(){if(!sync)return '';const copy=profileText();return `<aside class="core-card core-profile"><h4>${h(copy.title)}</h4><p>${h(copy.intro)}</p><p id="core-profile-status" role="status" aria-live="polite"><strong>${h(copy[profileState.state]||copy.error)}</strong></p><div class="core-actions">${!profileState.enabled&&profileState.revision!==null&&!['conflict','loading','unsupported','invalid_transition'].includes(profileState.state)?btn(copy.enable,'data-profile-enable',true):''}${profileState.state==='error'&&profileState.enabled?btn(copy.retry,'data-profile-retry',true):''}${['conflict','error','unsupported','invalid_transition'].includes(profileState.state)?btn(copy.reload,'data-profile-reload'):''}</div></aside>`;}
  function backupBar(){
    const unsaved=dirty();
    const localStatus=unsaved?x('notAutoSaved'):hasCopy?L().ui.copyReady:L().ui.initial;
    const status=profileState.enabled?(profileText()[profileState.state]||profileText().error):localStatus;
    const help=profileState.enabled||(hasCopy&&!unsaved)?x('readableHelp'):x('backupOffer');
    return workPanel.render()+`<details id="work-advanced" class="core-card work-tools"><summary>${h(WORK_COPY[lang()].advanced)}</summary><div class="core-actions">${btn(WORK_COPY[lang()].download,'data-work-download')}</div>`+profileBar()+`<aside class="core-backup ${unsaved?'core-backup-dirty':''}" aria-label="${h(profileState.enabled?x('readable'):x('backupOffer'))}"><div><strong>${h(status)}</strong><p>${h(exportRequested?x('backupDownloadStarted'):help)}</p></div><div class="core-actions">${btn(x('readable'),'data-export="html"',true)}${exportRequested?btn(x('confirmBackup'),'data-confirm-backup'):''}<label class="core-button core-file-label" for="core-import">${h(x('importDocument'))}<input id="core-import" type="file" accept=".html,.json,text/html,application/json"></label></div></aside></details>`;
  }
  function profileMessage(){
    if(profileState.state==='loading')return profileText().loading;
    if(['conflict','unsupported','invalid_transition'].includes(profileState.state)||(!profileState.enabled&&profileState.state==='error'))return pulseCopy(lang()).unavailable;
    return '';
  }
  function renderToday(){
    const stamp=now(),locale=lang(),message=profileMessage();
    const question=!message&&!memorySkipped&&status('memory')!=='tested'&&dailyAction(p,locale,stamp).phaseId!=='memory';
    return pageTitle(locale,new Date().toISOString())+
      `<div class="ov-home">${renderDailyPulse(p,locale,stamp,message)}${summary(p,locale,stamp,message,ui('plan'))}</div>`+
      (question?memoryQuestion(locale):'')+backupBar()+phoneEntry()+`<details class="core-card core-secondary"><summary>${h(x('moreGoals'))}</summary><div class="core-goals">${GOALS.map(id=>`<label class="core-choice"><input id="goal-${id}" type="checkbox" data-goal="${id}" ${j().goals.includes(id)?'checked':''}><span>${h(text(C().goals[id]))}</span></label>`).join('')}</div>${select('core-client',ui('clientTitle'),CLIENTS,j().clientType,C().clients)}<p>${h(ui('scopeNote'))}</p></details><section class="core-card"><h4>${h(x('changeTitle'))}</h4><p>${h(x('changeIntro'))}</p><div class="core-actions">${['Device','Email','Helper','AI'].map(k=>btn(x('changed'+k),`data-changed="${k.toLowerCase()}"`)).join('')}</div></section>`;
  }
  function renderPlan(){const key=ACCOUNT_PLANS[account.plan],plan=key?SERVICE_CATALOG[lang()]?.plans[key]:null;return heading(ui('plan'),x('planLead'))+renderServices(services,lang())+`<div class="core-grid"><section class="core-card"><p class="core-eyebrow">${h(account.level||account.plan)}</p><h4>${h(plan?.name||'Pulse365 · '+account.level)}</h4>${plan?`<p>${h(plan.description)}</p><ul>${plan.services.map(s=>`<li>${h(s)}</li>`).join('')}</ul><p>${h(plan.duration||'')}</p>`:`<p>${h(ui(account.plan==='pulse365_command'?'legacyCommand':'unknownPlan'))}</p>`}<p class="core-note">${h(ui('serviceMode'))}</p></section><section class="core-card"><h4>${h(x('assistanceTitle'))}</h4><p>${h(x('assistanceIntro'))}</p><p>${h(profileText().scope)}</p><a class="core-button core-primary" href="${SUPPORT}">${h(x('requestAssistance'))}</a><p class="core-small">${h(x('deliveryNote'))}</p></section></div>`;}
  function renderProtocol(){if(!activePhase)return heading(ui('protocol'),ui('protocolIntro'))+`<p class="core-note">${h(ui('selfReported'))}</p><div class="core-protocol-list">${PHASES.map(id=>`<article class="core-card"><span class="core-eyebrow">${String(PHASES.indexOf(id)+1).padStart(2,'0')}</span><h4>${h(title(id))}</h4><p>${h(C().phases[id].intro)}</p><p>${h(stateLabel(status(id)))}</p>${btn(ui('openGuide'),`data-open="${id}"`)}</article>`).join('')}</div>`;const id=activePhase,phase=C().phases[id],record=j().phases[id];return heading(phase.title,phase.intro)+`<article class="core-guide"><h4>${h(ui('stepsTitle'))}</h4><ol class="core-guide-steps">${phase.steps.map((s,i)=>`<li><span>${i+1}</span><p>${h(s)}</p></li>`).join('')}</ol><div class="core-grid"><div class="core-card"><h4>${h(x('guideResult'))}</h4><p>${h(phase.proof)}</p></div><div class="core-card"><h4>${h(ui('avoidTitle'))}</h4><p>${h(phase.avoid)}</p></div></div>${select('core-phase-status',ui('stateLabel'),STATES,record.status,C().ui.states,`data-phase="${id}"`)}${status(id)==='tested'?confirmation(id,record.updatedAt,lang())+btn(pulseCopy(lang()).back,'data-nav="today"'):''}<p>${h(ui('selfReported'))}</p><p class="core-small">${h(ui('dateLabel'))}: ${h(date(record.updatedAt))}</p><div class="core-sources">${sources(phase.sourceIds)}</div><div class="core-actions">${btn(ui('passport'),'data-nav="passport"',true)}${btn(ui('protocol'),'data-list')}</div></article>`;}
  function inventoryForm(){const row=p.inventory.find(r=>r.id===editingInventory)||{service:'email',access:'unknown',recovery:'unknown'};return `<form id="inventory-form" class="core-card core-editor"><h4>${h(editingInventory?x('edit'):x('addRecord'))}</h4><p class="plain-form-example">${h(L().forms.inventory.startExample)}</p><div class="core-field-grid">${select('inv-service',x('serviceLabel'),SERVICES,row.service,X().services)}${select('inv-access',x('accessLabel'),ACCESS,row.access,X().access)}${select('inv-recovery',x('recoveryLabel'),RECOVERY,row.recovery,X().recovery)}</div><label class="core-check"><input id="inv-tested" type="checkbox" aria-describedby="inv-tested-help" ${row.testedAt?'checked':''}>${h(L().forms.inventory.testedLabel)}</label><p id="inv-tested-help" class="plain-field-help">${h(L().forms.inventory.testedHelp)}</p><p class="core-small">${h(L().forms.inventory.saveHelp)}</p><button type="submit" class="core-button">${h(x('saveItem'))}</button></form>`;}
  function renderPassport(){
    ensureCapsuleDevice();
    const stamp=now(),message=profileMessage();
    return passportOverview(p,lang(),stamp,message?null:dailyAction(p,lang(),stamp),message)+
      capsulePanel.render()+recovery.renderMap(lang())+phoneEntry()+plainGuide('passport',lang())+`<details id="passport-file-tools" class="core-card core-passport-purpose work-tools"><summary>${h(WORK_COPY[lang()].advanced)}</summary><p>${h(x('passportFuture'))}</p><p>${h(x('readableHelp'))}</p><p class="core-note">${h(x('noSecrets'))}</p><div class="core-actions">${btn(x('readable'),'data-export="html"',true)}${btn(ui('exportJson'),'data-export="json"')}${btn(ui('downloadIcs'),'data-export="calendar"')}</div><p class="core-small">${h(ui('exportWarning'))}</p></details><section class="core-card"><h4>${h(x('inventoryTitle'))}</h4><p>${h(x('inventoryIntro'))}</p>${p.schema===PHONE_SCHEMA?`<p class="core-small">${h(phoneCopy(lang()).legacyProofNote)}</p>`:''}${p.inventory.length?`<div class="core-records">${p.inventory.map(row=>`<article class="core-record"><div><h5>${h(X().services[row.service])}</h5><p>${h(X().access[row.access])} · ${h(X().recovery[row.recovery])}</p><small>${h(date(row.testedAt))} · ${h(x('declaredOnly'))}</small></div><div class="core-actions">${btn(x('edit'),`data-edit-inventory="${row.id}"`)}${btn(x('remove'),`data-remove-inventory="${row.id}"`)}</div></article>`).join('')}</div>`:`<p>${h(x('emptyInventory'))}</p>`}</section>${inventoryForm()}<section class="core-card"><h4>${h(ui('preferencesTitle'))}</h4>${Object.entries(PREFERENCES).map(([key,values])=>select('pref-'+key,ui(key),values,j().preferences[key],C().ui.preferenceValues,`data-preference="${key}"`)).join('')}<p>${h(ui('passportIntro'))}</p></section><section class="core-card"><h4 id="ov-diary">${h(ui('diaryTitle'))}</h4>${j().diary.length?`<ol class="core-diary">${j().diary.slice().reverse().map(e=>`<li>${h(title(e.phase))} · ${h(stateLabel(e.status))}<time>${h(date(e.time))}</time></li>`).join('')}</ol>`:`<p>${h(ui('emptyDiary'))}</p>`}${btn(ui('clearJourney'),'data-clear')}</section>`;}
  function agentForm(){const row=p.delegations.find(r=>r.id===editingAgent)||{agent:'chatgpt',purpose:'personal',read:false,draft:false,externalAction:false,confirmation:true,until:'',state:'planned'};return `<form id="agent-form" class="core-card core-editor"><h4>${h(editingAgent?x('edit'):x('addAgent'))}</h4><div class="core-field-grid">${select('ai-agent',x('agentLabel'),AGENTS,row.agent,Object.fromEntries(AGENTS.map(v=>[v,v==='other'?X().services.other:({chatgpt:'ChatGPT',copilot:'Microsoft Copilot',gemini:'Google Gemini',claude:'Claude'}[v])])))}${select('ai-purpose',x('purposeLabel'),PURPOSES,row.purpose,X().purposes)}${select('ai-state',x('stateLabel'),DELEGATION_STATES,row.state,X().delegationStates)}</div>${['read','draft','externalAction'].map(k=>`<label class="core-check"><input id="ai-${k}" type="checkbox" aria-describedby="ai-${k}-help" ${row[k]?'checked':''}>${h(x(k==='externalAction'?'actionLabel':k+'Label'))}</label><p id="ai-${k}-help" class="plain-field-help">${h(L().forms.ai[k==='externalAction'?'actionHelp':k+'Help'])}</p>`).join('')}<p class="core-note">${h(x('confirmationLabel'))} ${h(L().forms.ai.confirmationHelp)}</p><label for="ai-until">${h(x('untilLabel'))}</label><input id="ai-until" type="date" aria-describedby="ai-until-help" value="${h(row.until)}"><p id="ai-until-help" class="plain-field-help">${h(L().forms.ai.untilHelp)}</p><p class="core-small">${h(x('aiBoundary'))}</p><button type="submit" class="core-button core-primary">${h(x('saveItem'))}</button></form>`;}
  function renderAI(){return heading(x('aiTitle'),x('aiIntro'))+`<p class="core-note">${h(x('aiBoundary'))}</p><div class="core-records">${p.delegations.map(row=>`<article class="core-card core-record"><div><h4>${h(row.agent==='other'?X().services.other:row.agent)}</h4><p>${h(X().purposes[row.purpose])} · ${h(X().delegationStates[row.state])}</p><p>${h(x('confirmationLabel'))}</p><p>${h(x('untilLabel'))}: ${h(row.until||ui('notSet'))}</p></div><div class="core-actions">${btn(x('edit'),`data-edit-agent="${row.id}"`)}${btn(x('remove'),`data-remove-agent="${row.id}"`)}</div></article>`).join('')}</div>${agentForm()}<section class="core-card"><h4>${h(x('withdrawOnly'))}</h4><ol>${C().phases.permissions.steps.map(s=>`<li>${h(s)}</li>`).join('')}</ol></section>`;}
  function renderSimulator(){if(scenario==='phone')return heading(ui('simulator'),x('simulatorLead'))+`<div class="core-scenario-choice">${['phone','cloud','helper'].map(k=>btn(text(C().scenarios[k]),`data-scenario="${k}" ${k===scenario?'aria-pressed="true"':''}`)).join('')}</div>`+phonePanel.render();const result=simulate(j(),scenario,now()),warnings=dependencyWarnings(p,scenario);return heading(ui('simulator'),x('simulatorLead'))+`<div class="core-scenario-choice">${['phone','cloud','helper'].map(k=>btn(text(C().scenarios[k]),`data-scenario="${k}" ${k===scenario?'aria-pressed="true"':''}`)).join('')}</div><article class="core-card"><h4>${h(text(C().scenarios[scenario]))}</h4><ol class="core-exercise"><li>${h(x('scenarioStep1'))}</li><li>${h(x('scenarioStep2'))}</li><li>${h(x('scenarioStep3'))}</li></ol><p class="core-note">${h(x('needHuman'))}</p><h4>${h(L().ui.warningTitle)}</h4>${p.inventory.length?`<ul>${warnings.map(row=>`<li>${h(X().services[row.service])}: ${h(L().warnings[row.recovery])}</li>`).join('')}</ul><p>${h(warnings.length?ui('selfReported'):L().ui.noWarnings)}</p>`:`<p>${h(x('noMap'))}</p>`}<h4>${h(ui('simulationOpen'))}</h4><ul>${result.open.map(id=>`<li>${h(title(id))}: ${h(stateLabel(status(id)))}</li>`).join('')}</ul><div class="core-actions">${btn(x('inventoryTitle'),'data-nav="passport"',true)}${result.next.slice(0,1).map(id=>btn(title(id),`data-open="${id}"`)).join('')}</div></article>`;}
  function renderScanner(){return heading('Pulse Scan™',x('scannerIntro'))+`<p class="core-note">${h(ui('noAi'))}</p>`;}
  function render({focus=false,keepFocus=false}={}){if(!account||!p){root.replaceChildren();return;}ensureCapsuleDevice();const openDetails=disclosureView===view?[...root.querySelectorAll('details[open]')].map(el=>el.id).filter(Boolean):[];const focused=keepFocus&&root.contains(document.activeElement)?document.activeElement.id:null;root.className='core-workspace';root.dataset.page=view;const pages={today:renderToday,updates:()=>renderUpdates(j(),lang(),now(),{statusMessage:profileMessage()}),plan:renderPlan,protocol:renderProtocol,passport:()=>renderPassport()+worksheets(['renewals','memories']),care:()=>carePanel.render().replace('</div><section class="core-card">','</div>'+plainGuide('care',lang())+'<section class="core-card">'),ai:renderAI,simulator:()=>recovery.renderPhone(lang())+renderSimulator()+worksheets(['callback']),scanner:renderScanner};const names={...C().nav,care:carePanel.title(),ai:x('aiTitle'),updates:updatesCopy(lang()).title,scanner:'Pulse Scan™'};root.innerHTML=`<section aria-labelledby="core-title"><header class="core-header"><div><p class="core-eyebrow">AETERNA DIGITAL LEGACY</p><h2 id="core-title">${h(ui('title'))}</h2><p>${h(ui('subtitle'))}</p></div><span class="core-local-label">${h(ui('loadedDeclaration'))}</span></header>${navigation({locale:lang(),names,view,profile:profileState,dirty:dirty(),fromFile})}<p id="core-feedback" role="status" class="core-feedback" aria-live="polite">${h(feedback)}</p><div class="core-view">${pages[view]()}</div>${view==='today'?'':backupBar()}<details class="core-card"><summary>${h(L().ui.glossary)}</summary><dl>${Object.entries(L().glossary).map(([term,definition])=>`<dt>${h(term)}</dt><dd>${h(definition)}</dd>`).join('')}</dl></details><p class="core-session-note">${h(sync?profileText().intro:ui('privacyNotice'))}</p></section>`;bind();for(const id of openDetails){const details=id&&document.getElementById(id);if(details&&root.contains(details))details.open=true;}disclosureView=view;
    const announcement=document.getElementById('profile-announcement');
    const label=root.querySelector('[data-save-state]')?.textContent;
    if(announcement && label && label!==announcement.textContent)announcement.textContent=label;
    onViewChange(view);flowMotion.afterRender({view,step:view==='protocol'?activePhase:view==='simulator'?scenario:null});if(focus){
      const target=view==='scanner'&&document.getElementById('scanner-title')||root.querySelector('#core-view-title');
      target?.focus({preventScroll:true});
      if(view==='today'||view==='passport') window.scrollTo({top:0,behavior:'instant'});
      else target?.scrollIntoView?.({block:'nearest'});
    }else if(focused)document.getElementById(focused)?.focus({preventScroll:true});}
  function change(callback){try{p=callback();feedback=profileState.enabled?'':overviewCopy(lang()).changed;queueSave();render({keepFocus:true});return true;}catch(error){feedback=error?.message==='INVENTORY_IN_CONTINUITY'?phoneCopy(lang()).inventoryReferenced:L().ui.invalidChoice;render({keepFocus:true});return false;}}
  function navigate(next){if(!VIEWS.includes(next))return;view=next;feedback='';if(next==='protocol')activePhase=null;render({focus:true});if(next==='simulator'&&scenario==='phone'&&sync)void ensurePhoneCapabilities();}
  function updateJourney(callback){change(()=>withJourney(p,callback(j()),now()));}
  function download(name,body,type){const url=URL.createObjectURL(new Blob([body],{type}));urls.add(url);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>{URL.revokeObjectURL(url);urls.delete(url);},15000);}
  function printable(){const exportedAt=now(),json=exportPassport(p,exportedAt),next=primaryAction(p,exportedAt),phone=p.schema===PHONE_SCHEMA&&p.continuity.targetInventoryIds.length?evaluatePhone(p,exportedAt):null;const guides=PHASES.map(id=>{const phase=C().phases[id];return `<section><h3>${h(phase.title)}</h3><p>${h(stateLabel(status(id)))} · ${h(date(j().phases[id].updatedAt))} · ${phase.minutes} ${h(x('minutes'))}</p><p>${h(phase.intro)}</p><ol>${phase.steps.map(s=>`<li>${h(s)}</li>`).join('')}</ol><p><strong>${h(x('guideResult'))}</strong> ${h(phase.proof)}</p><p><strong>${h(ui('avoidTitle'))}</strong> ${h(phase.avoid)}</p><p>${sources(phase.sourceIds)}</p></section>`;}).join('');return `<!doctype html><html lang="${lang()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>AETERNA · Continuity Passport</title><style>body{font:16px/1.7 system-ui;max-width:850px;margin:30px auto;padding:24px;color:#222}h1,h2,h3{color:#715411}section{border-top:1px solid #ccc;margin-top:24px;padding-top:14px}li,p{overflow-wrap:anywhere}small{color:#555}h2,h3{break-after:avoid}@media print{body{margin:0;padding:0}a{color:#333}}</style></head><body><h1>AETERNA · Continuity Passport</h1><p>${h(date(now()))}</p><p>${h(x('passportLead'))}</p><p>${h(x('passportFuture'))}</p><p><strong>${h(ui('exportWarning'))}</strong></p><p>${h(x('readableHelp'))}</p><h2>${h(x('nextTitle'))}</h2><p>${phone?`${h(phoneCopy(lang()).actions[phone.action.code])}: ${h(phoneCopy(lang()).reasons[phone.action.reason])}${phone.action.inventoryId?' · '+h(phoneAccountLabel(p,phone.action.inventoryId,lang())):''}`:`${h(title(next))}: ${h(C().phases[next].proof)}`}</p><h2>${h(ui('goalsTitle'))}</h2><ul>${j().goals.map(g=>`<li>${h(text(C().goals[g]))}</li>`).join('')}</ul><h2>${h(x('inventoryTitle'))}</h2>${p.inventory.map(row=>`<section><h3>${h(X().services[row.service])}</h3><p>${h(X().access[row.access])} · ${h(X().recovery[row.recovery])}</p><p>${h(x('declaredOnly'))} · ${h(date(row.testedAt))}</p></section>`).join('')||`<p>${h(x('emptyInventory'))}</p>`}${p.schema===PHONE_SCHEMA?phonePanel.printable({exportedAt}):''}<h2>${h(x('aiTitle'))}</h2><p>${h(x('aiBoundary'))}</p>${p.delegations.map(row=>`<section><h3>${h(row.agent)}</h3><p>${h(X().purposes[row.purpose])} · ${h(X().delegationStates[row.state])}</p><ul>${['read','draft','externalAction'].filter(k=>row[k]).map(k=>`<li>${h(x(k==='externalAction'?'actionLabel':k+'Label'))}</li>`).join('')}</ul><p>${h(x('confirmationLabel'))}</p><p>${h(x('untilLabel'))}: ${h(row.until||ui('notSet'))}</p></section>`).join('')}<h2>${h(ui('protocol'))}</h2><p>${h(ui('selfReported'))}</p>${guides}<h2>${h(ui('preferencesTitle'))}</h2><ul>${Object.entries(j().preferences).map(([k,v])=>`<li>${h(ui(k))}: ${h(C().ui.preferenceValues[v])}</li>`).join('')}</ul><h2>${h(ui('diaryTitle'))}</h2><ul>${j().diary.map(e=>`<li>${h(title(e.phase))} · ${h(stateLabel(e.status))} · ${h(date(e.time))}</li>`).join('')}</ul><h2>${h(x('sourceNote'))}</h2><p>${h(x('declaredOnly'))}</p><p>${h(x('noSecrets'))}</p><p>______________________________</p><small>AETERNA CORE · ${h(p.schema)} · ${h(ui('noAi'))}</small>${resumeBlock(json)}</body></html>`;}

  function calendar(){const interval=p.care.review.cadenceDays,review=new Date(Date.now()+interval*86400000).toISOString().slice(0,10).replaceAll('-',''),end=new Date(Date.now()+(interval+1)*86400000).toISOString().slice(0,10).replaceAll('-','');const txt=v=>v.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//AETERNA//CORE//'+lang().toUpperCase(),'BEGIN:VEVENT','UID:'+crypto.randomUUID()+'@aeternadigitallegacy.com','DTSTAMP:'+now().replace(/[-:]/g,'').replace(/\.\d{3}/,''),'DTSTART;VALUE=DATE:'+review,'DTEND;VALUE=DATE:'+end,'SUMMARY:'+txt(ui('icsTitle')),'DESCRIPTION:'+txt(ui('icsDescription')),'END:VEVENT','END:VCALENDAR',''].join('\r\n');}
  function exportFile(type){if(type==='calendar'){download('AETERNA-riesame.ics',calendar(),'text/calendar;charset=utf-8');return;}const snapshot=fingerprint();if(type==='html')download('AETERNA-Passaporto.html',printable().replace('</body>',carePanel.printable()+'</body>'),'text/html;charset=utf-8');else download('AETERNA-copia-ripresa.json',exportPassport(p,now()),'application/json;charset=utf-8');exportRequested=snapshot;feedback=x('backupDownloadStarted');render();}
  function saveInventoryForm(submit=false){
    if(!editingInventory&&p.inventory.length>=12){feedback=x('limitReached');render();return;}
    const stamp=now(),old=p.inventory.find(r=>r.id===editingInventory),itemId=editingInventory||'item_'+crypto.randomUUID();
    const row={id:itemId,service:root.querySelector('#inv-service').value,access:root.querySelector('#inv-access').value,recovery:root.querySelector('#inv-recovery').value,testedAt:root.querySelector('#inv-tested').checked?(old?.testedAt||stamp):null};
    editingInventory=submit?null:itemId;
    // saveRecord clears the old proof when any of the three choices changes.
    // Rendering the saved record also clears the checkbox before a new test.
    change(()=>saveRecord(p,'inventory',row,stamp));
  }
  function bind(){
    const more=root.querySelector('#core-more-nav');
    root.querySelector('#guide-trigger').onclick=()=>{
      more.open=false;
      more.querySelector('summary').focus();
      openGuide(lang(),navigate);
    };
    more.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&more.open){
        more.open=false;
        more.querySelector('summary').focus();
      }
    });
    more.addEventListener('focusout',event=>{
      if(event.relatedTarget&&!more.contains(event.relatedTarget))more.open=false;
    });
    root.querySelector('#memory-skip')?.addEventListener('click',()=>{
      memorySkipped=true;
      render();
      (root.querySelector('[data-work-save]:not(:disabled)')||root.querySelector('#core-view-title'))?.focus();
    });
    root.querySelectorAll('[data-target]').forEach(button=>button.onclick=()=>{
      const el=root.querySelector('#'+button.dataset.target);
      if(!el)return;
      if(el.tagName==='DETAILS')el.open=true;
      const focus=el.tagName==='DETAILS'?el.querySelector('summary'):el;
      if(focus===el)focus.tabIndex=-1;
      focus.focus({preventScroll:true});
      el.scrollIntoView({block:'start'});
    });
    root.querySelectorAll('[data-nav]').forEach(el=>el.onclick=()=>navigate(el.dataset.nav));root.querySelectorAll('[data-open]').forEach(el=>el.onclick=()=>{activePhase=el.dataset.open;view='protocol';render({focus:true});});root.querySelector('[data-list]')?.addEventListener('click',()=>navigate('protocol'));root.querySelectorAll('[data-goal]').forEach(el=>el.onchange=()=>updateJourney(state=>setGoal(state,el.dataset.goal,el.checked,now())));root.querySelector('#core-client')?.addEventListener('change',e=>updateJourney(state=>setClient(state,e.target.value,now())));root.querySelector('#core-phase-status')?.addEventListener('change',e=>updateJourney(state=>recordPhase(state,e.target.dataset.phase,e.target.value,now())));root.querySelectorAll('[data-preference]').forEach(el=>el.onchange=()=>updateJourney(state=>setPreference(state,el.dataset.preference,el.value,now())));root.querySelectorAll('[data-export]').forEach(el=>el.onclick=()=>exportFile(el.dataset.export));root.querySelector('[data-confirm-backup]')?.addEventListener('click',()=>{baseline=exportRequested;exportRequested='';hasCopy=true;feedback=dirty()?(profileState.enabled?'':x('notAutoSaved')):L().ui.copyReady;render();});root.querySelectorAll('[data-scenario]').forEach(el=>el.onclick=()=>{scenario=el.dataset.scenario;render({focus:true});});
    root.querySelectorAll('[data-worksheet]').forEach(button=>button.onclick=()=>downloadWorksheet(button.dataset.worksheet));
    carePanel.bind(root);
    phonePanel.bind(root);
    capsulePanel.bind(root);
    recovery.bind(root,lang());
    
    workPanel.bind(root);
    root.querySelectorAll('[data-phone-open]').forEach(el=>el.onclick=openPhone);
    bindServices(root,id=>{activePhase=id;view='protocol';render({focus:true});});
    root.querySelector('[data-profile-enable]')?.addEventListener('click',()=>void enableProfile());
    root.querySelector('[data-profile-retry]')?.addEventListener('click',()=>void sync?.flush());
    root.querySelector('[data-profile-reload]')?.addEventListener('click',()=>{if(confirm(profileText().reloadWarning))void sync?.start(p,{replace:true});});
    root.querySelectorAll('[data-edit-inventory]').forEach(el=>el.onclick=()=>{editingInventory=el.dataset.editInventory;render();root.querySelector('#inv-service')?.focus();});root.querySelectorAll('[data-remove-inventory]').forEach(el=>el.onclick=()=>{if(confirm(x('remove')+'?'))change(()=>removeRecord(p,'inventory',el.dataset.removeInventory,now()));});
    root.querySelector('#inventory-form')?.addEventListener('submit',e=>{e.preventDefault();saveInventoryForm(true);});
    root.querySelectorAll('[data-edit-agent]').forEach(el=>el.onclick=()=>{editingAgent=el.dataset.editAgent;render();root.querySelector('#ai-agent')?.focus();});root.querySelectorAll('[data-remove-agent]').forEach(el=>el.onclick=()=>{if(confirm(x('withdrawOnly')+' '+x('remove')+'?'))change(()=>removeRecord(p,'delegations',el.dataset.removeAgent,now()));});root.querySelector('#agent-form')?.addEventListener('submit',e=>{e.preventDefault();const row={id:editingAgent||'item_'+crypto.randomUUID(),agent:root.querySelector('#ai-agent').value,purpose:root.querySelector('#ai-purpose').value,read:root.querySelector('#ai-read').checked,draft:root.querySelector('#ai-draft').checked,externalAction:root.querySelector('#ai-externalAction').checked,confirmation:true,until:root.querySelector('#ai-until').value,state:root.querySelector('#ai-state').value};editingAgent=null;change(()=>saveRecord(p,'delegations',row,now()));});
    // Preserve changed category fields in this page's RAM immediately, before
    // navigation or logout. This is NOT disk/profile autosave or provider access.
    root.querySelector('#inventory-form')?.addEventListener('change',()=>saveInventoryForm());
    root.querySelector('#agent-form')?.addEventListener('change',()=>{if(!editingAgent&&p.delegations.length>=8){feedback=x('limitReached');render();return;}editingAgent=editingAgent||'item_'+crypto.randomUUID();const row={id:editingAgent,agent:root.querySelector('#ai-agent').value,purpose:root.querySelector('#ai-purpose').value,read:root.querySelector('#ai-read').checked,draft:root.querySelector('#ai-draft').checked,externalAction:root.querySelector('#ai-externalAction').checked,confirmation:true,until:root.querySelector('#ai-until').value,state:root.querySelector('#ai-state').value};change(()=>saveRecord(p,'delegations',row,now()));});
    root.querySelectorAll('[data-changed]').forEach(el=>el.onclick=()=>{const map={device:['access','recovery','backup'],email:['access','recovery'],helper:['people','legacy'],ai:['permissions']};updateJourney(state=>map[el.dataset.changed].reduce((value,id)=>recordPhase(value,id,'review',now()),state));});
    root.querySelector('[data-clear]')?.addEventListener('click',()=>{if(confirm(sync?profileText().clear:ui('clearConfirm'))){p=p.schema===PHONE_SCHEMA?upgradePassport(blankPassport(now())):blankPassport(now());editingInventory=null;editingAgent=null;exportRequested='';hasCopy=false;memorySkipped=false;fromFile=false;carePanel.reset();phonePanel.reset();capsulePanel.reset();recovery.reset();feedback=ui('clearDone');queueSave();render();}});
    root.querySelector('#core-import')?.addEventListener('change',async e=>{const file=e.target.files?.[0],version=serial;e.target.value='';if(!file)return;try{if(file.size>MAX_DOCUMENT_BYTES)throw Error('Size');let loaded=importDocument(await file.text());if(p.schema===PHONE_SCHEMA&&loaded.schema!==PHONE_SCHEMA)loaded=upgradePassport(loaded);if(version!==serial||!account)return;if((dirty()||p.schema===PHONE_SCHEMA)&&!confirm(ui('importWarning')))return;fromFile=true;p=loaded;baseline=fingerprint();exportRequested='';editingInventory=null;editingAgent=null;hasCopy=true;carePanel.reset();phonePanel.reset();feedback=ui('importOk');queueSave();render({focus:true});}catch{if(version!==serial||!account)return;feedback=ui('importError');render();}});
  }
  const beforeUnload=e=>{if(dirty()||profileState.pending||capsulePanel.hasUnsavedChanges()){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',beforeUnload);
  async function confirmLeave(){if(sync&&profileState.enabled)await sync.flush();if(!dirty()&&!profileState.pending&&!capsulePanel.hasUnsavedChanges())return true;return new Promise(resolve=>{const dialog=document.createElement('dialog');dialog.className='core-leave';dialog.innerHTML=`<h2>${h(x('leaveTitle'))}</h2><p>${h(profileState.pending?profileText().error:x('leaveText'))}</p><div class="core-actions">${btn(x('downloadThenLeave'),'data-leave="download"',true)}${btn(x('stay'),'data-leave="stay"')}${btn(x('leaveWithout'),'data-leave="leave"')}</div>`;document.body.append(dialog);const finish=v=>{dialog.close();dialog.remove();resolve(v);};dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false);});dialog.querySelectorAll('[data-leave]').forEach(el=>el.onclick=()=>{if(el.dataset.leave==='download'){finish(false);void workPanel.save();}else finish(el.dataset.leave==='leave');});dialog.showModal();});}
  return Object.freeze({setAccount(value){memorySkipped=false;fromFile=false;flowMotion.reset();capsulePanel.reset();recovery.reset();workPanel.reset();workFolderReady=true;capsuleDeviceStore=null;capsuleDeviceState='idle';capsuleDeviceJob=null;capsuleFolder=null;if(!value||typeof value.plan!=='string'||typeof value.unlimited!=='boolean')throw Error('Invalid account');serial++;account={plan:value.plan,level:typeof value.level==='string'?value.level:''};locale=getLocale();p=blankPassport(now());baseline=fingerprint();exportRequested='';view='today';activePhase=null;editingAgent=null;editingInventory=null;hasCopy=false;carePanel.reset();feedback='';services=null;profileState={state:sync?'loading':'local',enabled:false,pending:false};phoneCapabilities=sync?{state:'idle'}:localCapabilities();capabilityJob=null;phonePanel.reset();if(sync)void sync.start(p);else render();},refreshAccount(value){if(account&&typeof value?.plan==='string'&&typeof value.unlimited==='boolean'){const changedPlan=account.plan!==value.plan;account={plan:value.plan,level:typeof value.level==='string'?value.level:account.level};if(changedPlan)render();}},setServices(value){if(account){services=value;if(view==='plan')render({keepFocus:true});}},setLocale(value){locale=value;if(account)render();},confirmLeave,hasUnsavedChanges:()=>dirty()||capsulePanel.hasUnsavedChanges(),clear(){document.getElementById('quick-guide')?.close();flowMotion.reset();capsulePanel.reset();recovery.reset();workPanel.reset();workFolderReady=true;capsuleDeviceStore=null;capsuleDeviceState='idle';capsuleDeviceJob=null;capsuleFolder=null;serial++;sync?.clear();phonePanel.reset();phoneCapabilities=sync?{state:'idle'}:localCapabilities();capabilityJob=null;services=null;profileState={state:'local',enabled:false,pending:false};p=null;account=null;baseline='';exportRequested='';hasCopy=false;carePanel.reset();for(const url of urls)URL.revokeObjectURL(url);urls.clear();root.replaceChildren();document.getElementById('profile-announcement')?.replaceChildren();onViewChange('none');}});
}
