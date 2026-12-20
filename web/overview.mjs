import {guideTitle} from './guide.mjs';
import {overviewCopy} from './overview-copy.mjs';
import {CORE_COPY} from './core-copy.js';
import {effectivePhaseStatus} from './core-model.mjs';
import {dimensions} from './dimensions.mjs';

const h = value => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths = {
  today:'M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
  passport:'M5 3h12a2 2 0 0 1 2 2v16H5z M8 17h8 M8 10a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M8 10h8 M12 6q-3 4 0 8 3-4 0-8',
  simulator:'M9 5H6a2 2 0 0 0-2 2v13a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V7a2 2 0 0 0-2-2h-3 M9 3h6v4H9z M8 14l3 3 5-6',
  care:'M3 20v-1a6 6 0 0 1 12 0v1 M5.5 7.5a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0 M16 4a3.5 3.5 0 0 1 0 7m1 3q4 1 4 6',
  scanner:'M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3M3 16v3q0 2 2 2h3m8 0h3q2 0 2-2v-3M3 12h18 M8 8h8 M8 16h6',
  updates:'M4 17q2-3 2-8a6 6 0 0 1 12 0q0 5 2 8H4 M10 20q2 3 4 0',
  more:'M4 12h.2M12 12h.2M20 12h.2',
  cloud:'M7 18H6a4 4 0 0 1-.7-7.94A7 7 0 0 1 19 9a4.5 4.5 0 0 1 0 9h-1 M9 15l2 2 4-5',
  local:'M3 4h18v13H3z M9 21h6m-3 0v-4',
  calendar:'M5 5h14q2 0 2 2v13H3V7q0-2 2-2 M8 3v4m8-4v4M3 10h18',
  arrow:'M4 12h16m-7-7 7 7-7 7',
  next:'m9 6 6 6-6 6',
  wave:'M1 12h5l4-9 4 18 4-9h5',
  access:'M5 11h14v10H5zM8 11V7a4 4 0 1 1 8 0v4m-4 4v2',
  assets:'M3 6q0-2 2-2h5l3 3h6q2 0 2 2v10H3z M3 10h18',
  ai:'M4 6h7M15 6h5M4 12h2M10 12h10M4 18h10M18 18h2 M11 4h4v4h-4z M6 10h4v4H6z M14 16h4v4h-4z',
  memory:'M12 21S2 15 2 8.5a5 5 0 0 1 10-1 5 5 0 0 1 10 1C22 15 12 21 12 21Z',
  feather:'M3 21 15 9M6 18v-5l9-10a4.25 4.25 0 0 1 6 6l-4 4h-4l2 2-3 3Z',
  tested:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0m5 0 3 3 5-6',
  review:'M4 10a8.3 8.3 0 1 1 1 7 M4 4v6h6 M12 8v5l3 1',
  declared:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 3v18',
  empty:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0'
};

export const icon = key => `<svg class="ov-icon" aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${key==='more'?3.5:1.75}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key==='people'?'care':key]}"/></svg>`;
const main = ['today','passport','simulator','care','scanner'];
const problems = ['error','conflict','unsupported','invalid_transition'];

// The indicator refers to the journey only. A local Capsule or a download
// cannot establish that the server has acknowledged a profile change.
function statusMark(locale, profile, dirty, fromFile) {
  const c=overviewCopy(locale);
  const state=profile.state;
  const remote=state==='saved' && profile.enabled && !profile.pending;
  const bad=problems.includes(state);
  const symbol=remote?'cloud':bad?'review':state==='loading'?'declared':'local';
  const label=bad?(state==='error' && profile.enabled?c.issue:c.unavailable):
    remote?(profile.restored?c.restored:c.saved):
    state==='loading'?c.loading:profile.pending?c.saving:dirty?c.changed:fromFile?c.file:c.local;
  const time=remote && profile.savedAt && Number.isFinite(Date.parse(profile.savedAt))
    ? `<time datetime="${h(profile.savedAt)}">${h(new Intl.DateTimeFormat(locale,{day:'numeric',month:'short'}).format(new Date(profile.savedAt)))}</time>` : '';
  return `<button type="button" class="ov-save" data-save-state="${h(state)}" data-target="work-advanced" id="ov-save" title="${h(c.settings)}">${icon(symbol)}<span>${h(label)}${time?' · '+time:''}</span></button>`;
}

export function navigation({locale, names, view, profile, dirty, fromFile}) {
  const c=overviewCopy(locale);
  const nav=(id, text, withIcon=true)=>`<button type="button" id="tab-${id}" class="core-button" data-nav="${id}" aria-current="${view===id?'page':'false'}">${withIcon?icon(id):''}<span>${h(text)}</span></button>`;
  const other=['plan','protocol','ai'];
  return `<nav class="core-nav" aria-label="Pulse 365™">
    <div class="ov-tabs">${main.map((id,i)=>nav(id,c.nav[i])).join('')}</div>
    ${statusMark(locale,profile,dirty,fromFile)}
    ${nav('updates',names.updates)}
    <details class="core-more-nav" id="core-more-nav">
      <summary id="ov-more">${icon('more')}<span>${h(c.more)}</span></summary>
      <div class="core-more-links"><button type="button" class="core-button" id="guide-trigger" aria-haspopup="dialog">${h(guideTitle(locale))}</button>${other.map(id=>nav(id,names[id],false)).join('')}</div>
    </details>
  </nav>`;
}

const stateTag = (row,c) => `<span class="ov-state" data-stage="${row.state}">${icon(row.state)}${h(c.state[row.state])}</span>`;
function seal(rows) {
  return `<span class="ov-seal" aria-hidden="true"><svg viewBox="0 0 100 100" fill="none">
    <circle cx="50" cy="50" r="39" stroke="currentColor" opacity=".22"/>
    ${rows.map(({state},i)=>`<circle cx="50" cy="50" r="46" pathLength="100" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-dasharray="17 83" transform="rotate(${-90+72*i} 50 50)" data-stage="${state}"/>`).join('')}
  </svg></span>`;
}

export function pageTitle(locale, now) {
  const day = new Intl.DateTimeFormat(locale,{weekday:'long',day:'numeric',month:'long'}).format(new Date(now));
  return `<div class="ov-title"><h3 id="core-view-title" tabindex="-1">${h(overviewCopy(locale).nav[0])}</h3>
    <p>${icon('calendar')}${h(day)}</p></div>`;
}

export function summary(passport, locale, now, message, planLabel='') {
  const c=overviewCopy(locale);
  const rows=message?[]:dimensions(passport,now);
  return `<section class="ov-card ov-summary" aria-labelledby="ov-summary-title">
    <div class="ov-seal-head">${rows.length?seal(rows):''}
      <div><h4 id="ov-summary-title">${h(c.summary)}</h4><p>${h(message||c.short)}</p></div></div>
    ${rows.length?`<ul role="list">${rows.map((row,i)=>`<li><span>${h(c.areas[i])}</span>${stateTag(row,c)}</li>`).join('')}</ul>`:''}
    ${planLabel?`<button class="ov-link ae-plan-link" type="button" data-nav="plan">${h(planLabel)} ${icon('arrow')}</button>`:''}
    <button class="ov-link" type="button" data-nav="passport">${h(c.nav[1])} ${icon('arrow')}</button>
  </section>`;
}

export function memoryQuestion(locale) {
  const c=overviewCopy(locale);
  return `<section class="ov-memory ov-card" aria-labelledby="ov-question"><span class="ov-icon-wrap">${icon('feather')}</span>
    <div><p>${h(CORE_COPY[locale].phases.memory.title)} · ${h(c.optional)}</p><h4 id="ov-question">${h(c.prompt)}</h4></div>
    <div class="ov-options"><button type="button" id="memory-open" class="ov-link" data-open="memory">${h(c.think)} ${icon('arrow')}</button>
    <button type="button" class="ov-skip" id="memory-skip">${h(c.skip)}</button></div></section>`;
}

export function passportOverview(passport,locale,now,action,message) {
  const c=overviewCopy(locale), core=CORE_COPY[locale];
  const rows=message?[]:dimensions(passport,now);
  const phase=action?.phaseId;
  const reminder={
    it:'Rivedi chi ti aiuta. Chi subentra deve fare la propria prova. Il diario conserva i passi precedenti.',
    en:'Review who helps you. A new helper needs their own test. Earlier steps stay in the log.',
    fr:'Vérifiez qui vous aide. Le remplaçant doit faire son propre essai. Les étapes passées restent dans le journal.',
    es:'Revisa quién te ayuda. El sustituto debe hacer su propia prueba. Los pasos anteriores siguen en el diario.',
    pt:'Reveja quem ajuda. O substituto tem de fazer o seu próprio teste. Os passos anteriores ficam no diário.'
  };
  const date = value => `<time datetime="${h(value)}">${h(new Intl.DateTimeFormat(locale,{dateStyle:'medium'}).format(new Date(value)))}</time>`;
  const list=rows.map((row,i)=>{
    const stepLinks=row.phases.map(id=>{
      const record=passport.journey.phases[id], state=effectivePhaseStatus(passport.journey,id,now);
      return `<button type="button" id="step-${id}" class="ov-step" data-open="${id}"><span>${h(core.phases[id].title)}
        <small>${h(core.ui.states[state])}${record.status==='tested'?' · '+h(state==='review'?c.expired:c.on)+' '+date(record.updatedAt):''}</small></span>${icon('next')}</button>`;
    }).join('');
    return `<li><details id="dimension-${row.id}"><summary>
      <span class="ov-icon-wrap">${icon(row.id)}</span>
      <span class="ov-area-title">${h(c.areas[i])}<small>${h(c.explain[i])}</small></span>
      <span class="ov-progress">${stateTag(row,c)}<small>${h(c.steps)} · ${row.testedCount}/${row.total}</small></span>
      ${icon('next')}</summary>
      <div class="ov-steps">${stepLinks}</div></details></li>`;
  }).join('');
  return `<div class="ov-title"><h3 id="core-view-title" tabindex="-1">${h(c.nav[1])}</h3><button type="button" class="ov-link" data-target="capsule-title">${h(c.capsule)} ${icon('arrow')}</button></div>
  <div class="ov-passport">
    <section class="ov-pass-intro ov-card">${rows.length?seal(rows):''}<h4>${h(c.summary)}</h4><p>${h(message||c.scope)}</p>
      ${!message&&passport.journey.phases.people.status==='review'?`<p class="ae-role-note">${h(reminder[locale])}</p>`:''}
      ${!message&&phase&&passport.journey.diary.length?`<button type="button" class="ov-link" data-target="ov-diary">${h(c.history)} ${icon('arrow')}</button>`:''}
      ${message?'':phase?`<p class="ov-next">${h(core.phases[phase].title)}</p>
      <button type="button" class="core-button core-primary" data-continue data-open="${phase}">${h(phase==='recovery'?c.recover:core.ui.openGuide)} ${icon('arrow')}</button>`:
      `<button type="button" class="core-button core-primary" data-continue data-target="ov-diary">${h(c.history)} ${icon('arrow')}</button>`}
    </section>
    ${list?`<ul class="ov-areas ov-card" role="list">${list}</ul>`:''}
  </div>`;
}
