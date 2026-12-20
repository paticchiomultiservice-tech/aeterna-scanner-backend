import {DIMENSIONS, PHASES, PHASE_DIMENSIONS, effectivePhaseStatus} from './core-model.mjs';

const viewIds = {identity:'access', inventory:'assets', trust:'people', ai:'ai', legacy:'memory'};

/**
 * Counts refer to Protocol steps, as in the original Passport summary. A
 * declaration concerns only the user's journey, never a service or entitlement.
 * count = steps with a current entry other than todo, including reviews.
 * testedCount = steps with a dated check that is still current.
 * date = the check of the suggested step, including an expired check. A
 * manual request to review a step does not itself constitute a check.
 */
export function dimensions({journey}, now) {
  return DIMENSIONS.map(key => {
    const phases = PHASES.filter(id => PHASE_DIMENSIONS[id] === key);
    const steps = phases.map(id => ({
      id, state: effectivePhaseStatus(journey, id, now), record: journey.phases[id]
    }));
    const count = steps.filter(step => step.state !== 'todo').length;
    const testedCount = steps.filter(step => step.state === 'tested').length;
    const byTime = (a, b) => Date.parse(a.record.updatedAt) - Date.parse(b.record.updatedAt);
    const review = steps.filter(step => step.state === 'review').sort(byTime)[0];
    // Review the oldest due step first, resume a declaration, then start a
    // missing step. A fully checked group reopens the earliest check.
    const target = review ||
      steps.filter(step => step.state === 'declared').sort((a, b) => byTime(b, a))[0] ||
      steps.find(step => step.state === 'todo') ||
      steps.sort(byTime)[0];
    const state = review ? 'review' : testedCount === steps.length ? 'tested' :
      count ? 'declared' : 'empty';
    return {
      id: viewIds[key], count, total: steps.length, testedCount, state, phases,
      phaseId: target.id, date: target.record.status === 'tested' ? target.record.updatedAt : null
    };
  });
}
