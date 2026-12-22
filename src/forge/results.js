// All highlights come from settled gates and the final engine event. A
// dismissed retry or a page restore must never generate a second reward.
export function resultFacts(run) {
  const rows = run.completedEncounters;
  const last = rows.at(-1);
  const event = run.encounter?.engineState?.lastAction;
  const cleared = rows.filter((row) => row.passed);
  const total = cleared.reduce((sum, row) => sum + row.finalScore, 0);
  const target = cleared.reduce((sum, row) => sum + row.target, 0);
  const margin = total - target;
  const tier = !cleared.length ? 0 : margin >= target * 0.5 ? 3 : margin >= target * 0.25 ? 2 : 1;
  const clean = cleared.filter((row) => row.snaps === 0).length;
  const best = cleared.reduce(
    (top, row) => (!top || row.finalScore > top.finalScore ? row : top),
    null,
  );
  const gap = last && !last.passed ? Math.max(0, last.target - last.finalScore) : 0;
  const unit = last?.coin!=null ? ' points' : ' gold';
  let moment = '';
  const fmt = (n) => n.toLocaleString('en-US');
  if (last && !last.passed) {
    moment =
      event?.snap && !event.shielded && event.lostPayout > 0
        ? 'The last SNAP cost you ' + fmt(event.lostPayout) + ' in potential' + unit + '.'
        : 'Gate ' + rows.length + ' ended ' + fmt(gap) + ' short of the target.';
  } else if (last && event?.type === 'bank' && event.points > 0) {
    moment =
      'Final BANK earned ' +
      fmt(event.points) +
      unit +
      (event.multiplier > 1 ? ' at ×' + fmt(event.multiplier) : '') +
      '.';
  } else if (best) {
    moment =
      'Gate ' +
      (rows.indexOf(best) + 1) +
      ' was your strongest at ' +
      fmt(best.finalScore) +
      unit + '.';
  }
  return {
    tier,
    margin,
    clean,
    gap,
    moment,
    cleared: cleared.length,
    fees: cleared.reduce((sum, row) => sum + (row.summonFee || 0), 0),
  };
}
