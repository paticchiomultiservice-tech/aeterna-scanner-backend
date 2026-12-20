import {primaryAction} from './extra-model.mjs';
import {CORE_COPY} from './core-copy.js';
import {overviewCopy} from './overview-copy.mjs';
import {icon} from './overview.mjs';
import {getReviewUpdates, updatesCopy} from './updates.mjs';

const COPY = {
  it: {
    name: 'Il tuo prossimo passo', suggested: 'Da fare', manual: 'I controlli partono solo quando li avvii tu.', review: 'Da rivedere',
    none: 'Nessuna azione in sospeso', scanner: 'Apri Pulse Scan™',
    emptyReason: 'Hai già segnato come provati tutti i passi del Protocollo. Puoi controllare un messaggio quando vuoi.',
    open: 'Apri la guida', complete: 'Ultima prova che hai confermato', back: 'Torna a Oggi',
    unavailable: 'Il percorso del profilo non è disponibile. Al momento non possiamo verificare i passi in sospeso.'
  },
  en: {
    name: 'Your next step', suggested: 'To do', manual: 'Checks only start when you run them.', review: 'Due for review',
    none: 'No actions pending', scanner: 'Open Pulse Scan™',
    emptyReason: 'You have marked every Protocol step as tested. You can check a message whenever you like.',
    open: 'Open guide', complete: 'Last check you confirmed', back: 'Back to Today',
    unavailable: 'Your profile journey is unavailable. We cannot check your pending steps right now.'
  },
  fr: {
    name: 'Votre prochaine étape', suggested: 'À faire', manual: 'Vous décidez quand lancer un contrôle.', review: 'À revoir',
    none: 'Aucune action en attente', scanner: 'Ouvrir Pulse Scan™',
    emptyReason: 'Vous avez marqué toutes les étapes du Protocole comme testées. Vous pouvez vérifier un message à tout moment.',
    open: 'Ouvrir le guide', complete: 'Dernier contrôle que vous avez confirmé', back: 'Revenir à Aujourd’hui',
    unavailable: 'Le parcours de votre profil est indisponible. Nous ne pouvons pas vérifier les étapes en attente pour le moment.'
  },
  es: {
    name: 'Tu próximo paso', suggested: 'Por hacer', manual: 'Las comprobaciones solo empiezan cuando tú las inicias.', review: 'Pendiente de revisión',
    none: 'Ninguna acción pendiente', scanner: 'Abrir Pulse Scan™',
    emptyReason: 'Has marcado todos los pasos del Protocolo como probados. Puedes comprobar un mensaje cuando quieras.',
    open: 'Abrir la guía', complete: 'Última comprobación que confirmaste', back: 'Volver a Hoy',
    unavailable: 'El recorrido de tu perfil no está disponible. Ahora mismo no podemos comprobar qué pasos tienes pendientes.'
  },
  pt: {
    name: 'O seu próximo passo', suggested: 'A fazer', manual: 'As verificações só começam quando as inicia.', review: 'A rever',
    none: 'Nenhuma ação pendente', scanner: 'Abrir Pulse Scan™',
    emptyReason: 'Marcaste todas as etapas do Protocolo como testadas. Podes verificar uma mensagem quando quiseres.',
    open: 'Abrir o guia', complete: 'Última verificação que confirmaste', back: 'Voltar a Hoje',
    unavailable: 'O percurso do teu perfil está indisponível. De momento não conseguimos verificar as etapas pendentes.'
  }
};

export const pulseCopy = lang => COPY[lang] || COPY.it;
const escape = text => String(text).replace(/[&<>"']/g, char => (
  {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char]
));

export function dailyAction(passport, lang, now) {
  const {journey} = passport;
  const review = getReviewUpdates(journey, lang, now)[0];
  if (review) return {kind: 'review', phaseId: review.phaseId, reason: review.reason};
  if (Object.values(journey.phases).every(phase => phase.status === 'tested')) return {kind: 'empty'};
  const phaseId = primaryAction(passport, now);
  return {kind: 'suggested', phaseId, reason: CORE_COPY[lang].phases[phaseId].intro};
}

function lastCheck(journey) {
  const recent = journey.diary.slice().reverse().find(entry => entry.status === 'tested' &&
    journey.phases[entry.phase].status === 'tested' && journey.phases[entry.phase].updatedAt === entry.time);
  if (recent) return recent;
  // The diary is bounded. An older declaration can still be the current state of a phase.
  const checked = Object.entries(journey.phases)
    .filter(([, record]) => record.status === 'tested')
    .sort(([, first], [, second]) => Date.parse(second.updatedAt) - Date.parse(first.updatedAt));
  if (checked.length === 0) return null;
  const [phase, record] = checked[0];
  return {phase, time:record.updatedAt};
}

export function confirmation(phaseId, recordedAt, lang) {
  const phase = CORE_COPY[lang].phases[phaseId];
  const date = new Intl.DateTimeFormat(lang, {dateStyle: 'long'}).format(new Date(recordedAt));
  return `<div class="daily-result"><strong>${escape(pulseCopy(lang).complete)}</strong>
    <span>${escape(phase.title)} · <time datetime="${escape(recordedAt)}">${escape(date)}</time></span></div>`;
}

export function renderDailyPulse(passport, lang, now, statusMessage = '') {
  const copy = pulseCopy(lang);
  const action = statusMessage ? {kind: 'unknown'} : dailyAction(passport, lang, now);
  const check = !statusMessage && lastCheck(passport.journey);

  const c = overviewCopy(lang);
  const phase = action.phaseId && CORE_COPY[lang].phases[action.phaseId];
  const recovery = action.phaseId === 'recovery';
  const review = action.kind === 'review';
  const inProgress = phase && passport.journey.phases[action.phaseId].status === 'declared' &&
    passport.journey.phases[action.phaseId].updatedAt;
  const first = phase && Object.values(passport.journey.phases).every(step=>!step.updatedAt);
  const button = (label, attr) => `<button type="button" class="core-button core-primary" id="daily-action" ${attr}>${escape(label)} ${icon('arrow')}</button>`;
  const label = inProgress ? c.resume : recovery ? c.recover : first ? c.start : review ? updatesCopy(lang).open : copy.open;
  const task = phase ? `
      <h4>${escape(recovery ? c.recovery : phase.title)}</h4>
      <p class="daily-reason">${escape(recovery ? c.reason : action.reason)}</p>
      ${button(label, `data-open="${escape(action.phaseId)}"`)}` :
    action.kind === 'empty' ? `<h4>${escape(copy.none)}</h4><p class="daily-reason">${escape(copy.emptyReason)}</p>
      ${button(c.check, 'data-nav="scanner"')}` :
      `<p class="daily-reason" role="status">${escape(statusMessage)}</p>`;
  return `<section id="daily-pulse" class="ov-daily" data-state="${action.kind}" aria-labelledby="pulse-heading">
    <article class="ov-hero ov-card">
      <div class="ov-landscape" aria-hidden="true"></div>
      <div class="ov-task">
        <h3 id="pulse-heading">${icon('wave')}<span>${escape(copy.name)}</span></h3>
        ${phase?`<p class="ov-kind">${escape(copy[action.kind])}</p>`:''}
        ${task}
        <p class="pulse-manual">${escape(copy.manual)}</p>
      </div>
    </article>
    ${action.kind!=='empty'?`<button type="button" class="ov-card ov-shortcut" id="daily-scanner" data-nav="scanner">
      <span class="ov-icon-wrap">${icon('scanner')}</span><span><small>Pulse Scan™</small>${escape(c.check)}</span>${icon('next')}</button>`:''}
    ${check ? confirmation(check.phase,check.time,lang) : ''}
  </section>`;
}
