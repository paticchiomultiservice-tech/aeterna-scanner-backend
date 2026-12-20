import {PHASES, REVIEW_DAYS, effectivePhaseStatus} from './core-model.mjs';
import {CORE_COPY} from './core-copy.js';

const COPY = {
  it: {
    title: 'Aggiornamenti', todo: 'Da fare', news: 'Novità',
    noTodo: 'Nessun passo del Protocollo da rivedere.', noNews: 'Nessuna novità pubblicata.',
    source: 'Il tuo Protocollo', sourceLabel: 'Fonte', markedAt: 'Segnato da rivedere il',
    testedAt: 'Ultima prova registrata il', marked: 'Hai segnato questo passo come da rivedere.',
    due: `Sono passati almeno ${REVIEW_DAYS} giorni dalla prova che hai registrato. Ripeti il controllo e aggiorna lo stato.`,
    open: 'Apri il passo'
  },
  en: {
    title: 'Updates', todo: 'To do', news: 'News',
    noTodo: 'No Protocol steps are due for review.', noNews: 'No news published.',
    source: 'Your Protocol', sourceLabel: 'Source', markedAt: 'Marked for review on',
    testedAt: 'Last recorded check', marked: 'You marked this step for review.',
    due: `At least ${REVIEW_DAYS} days have passed since your recorded check. Repeat the check and update its status.`,
    open: 'Open step'
  },
  fr: {
    title: 'Actualités', todo: 'À faire', news: 'Nouveautés',
    noTodo: 'Aucune étape du Protocole à revoir.', noNews: 'Aucune nouveauté publiée.',
    source: 'Votre Protocole', sourceLabel: 'Source', markedAt: 'Étape marquée à revoir le',
    testedAt: 'Dernier contrôle consigné le', marked: 'Vous avez marqué cette étape comme étant à revoir.',
    due: `Votre dernier contrôle remonte à au moins ${REVIEW_DAYS} jours. Refaites-le et mettez à jour son statut.`,
    open: 'Ouvrir l’étape'
  },
  es: {
    title: 'Actualizaciones', todo: 'Por hacer', news: 'Novedades',
    noTodo: 'No hay pasos del Protocolo pendientes de revisión.', noNews: 'No hay novedades publicadas.',
    source: 'Tu Protocolo', sourceLabel: 'Fuente', markedAt: 'Marcado para revisión el',
    testedAt: 'Última comprobación registrada el', marked: 'Marcaste este paso para revisarlo.',
    due: `Han pasado al menos ${REVIEW_DAYS} días desde la comprobación que registraste. Repítela y actualiza su estado.`,
    open: 'Abrir el paso'
  },
  pt: {
    title: 'Atualizações', todo: 'A fazer', news: 'Novidades',
    noTodo: 'Nenhuma etapa do Protocolo a rever.', noNews: 'Nenhuma novidade publicada.',
    source: 'O teu Protocolo', sourceLabel: 'Fonte', markedAt: 'Marcada para revisão em',
    testedAt: 'Última verificação registada em', marked: 'Marcaste esta etapa para revisão.',
    due: `Já passaram pelo menos ${REVIEW_DAYS} dias desde a verificação que registaste. Repete a verificação e atualiza o estado.`,
    open: 'Abrir a etapa'
  }
};

const language = locale => Object.hasOwn(COPY, locale) ? locale : 'it';
export const updatesCopy = locale => COPY[language(locale)];

// Each notice comes from a dated declaration in the current journey.
// Article links in the Protocol and commercial order states are separate sources.
export function getReviewUpdates(journey, locale, nowISO) {
  const lang = language(locale);
  const copy = COPY[lang];
  const records = [];
  for (const phaseId of PHASES) {
    const phase = journey.phases[phaseId];
    if (!phase.updatedAt || effectivePhaseStatus(journey, phaseId, nowISO) !== 'review') continue;
    const manual = phase.status === 'review';
    records.push({
      phaseId, title: CORE_COPY[lang].phases[phaseId].title, reason: manual ? copy.marked : copy.due,
      source: copy.source, actionLabel: copy.open, recordedAt: phase.updatedAt,
      dateLabel: manual ? copy.markedAt : copy.testedAt
    });
  }
  // Oldest declaration first. Equal timestamps keep the Protocol's phase order.
  return records.sort((first, second) => Date.parse(first.recordedAt) - Date.parse(second.recordedAt));
}

const escape = text => String(text).replace(/[&<>"']/g, char => (
  {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char]
));

export function renderUpdates(journey, locale, nowISO, {statusMessage = ''} = {}) {
  const lang = language(locale);
  const copy = COPY[lang];
  const updates = statusMessage ? [] : getReviewUpdates(journey, lang, nowISO);
  const format = new Intl.DateTimeFormat(lang, {dateStyle: 'long'});
  const tasks = updates.map(update => `<article class="core-record"><div>
    <h5>${escape(update.title)}</h5>
    <p>${escape(update.reason)}</p>
    <p class="core-small">${escape(update.dateLabel)} <time datetime="${escape(update.recordedAt)}">${escape(format.format(Date.parse(update.recordedAt)))}</time> · ${escape(copy.sourceLabel)}: ${escape(update.source)}</p>
    <button type="button" class="core-button" data-open="${escape(update.phaseId)}" aria-label="${escape(update.actionLabel + ' · ' + update.title)}">${escape(update.actionLabel)}</button>
  </div></article>`).join('');
  const news = `<p>${escape(copy.noNews)}</p>`;
  return `<div class="core-section-heading"><h3 id="core-view-title" tabindex="-1">${escape(copy.title)}</h3></div>
    <section class="core-card" aria-labelledby="updates-todo"><h4 id="updates-todo">${escape(copy.todo)}</h4>${tasks || `<p>${escape(statusMessage || copy.noTodo)}</p>`}</section>
    <section class="core-card" aria-labelledby="updates-news"><h4 id="updates-news">${escape(copy.news)}</h4>${news}</section>`;
}
