// Presentation only: never mutates a game action or the engine.
// Share a millisecond clock between the needle and the bell. A reset can
// traverse the centre too, so only reward a real, earned SWING tier.
export function crossingCue(action) {
  if (!action?.swung || !action.swingTierGained || action.snap || action.zeroBreak ||
      action.resetFour || !['steer', 'flip'].includes(action.type) ||
      !(action.from * action.to < 0)) return null;
  const fraction = Math.abs(action.from / (action.to - action.from));
  const at = 105 + 90 * fraction;
  const power = Math.min(1, Math.log2(Math.max(2, action.multiplier || 2) / 2) / 3);
  return { at, impact: at + 215, power };
}

// Severity: jackpot > crossing > FLIP streak. Pot cracks only on actual loss.
export function multiplierFeedbackForAction(action){
  if(!action||(action.type!=='flip'&&action.type!=='steer')||
     action.snap||action.zeroBreak||action.resetFour)return null;
  if(action.type==='flip'&&action.jackpotTierGained===true)
    return {kind:'jackpot',factor:action.jackpotFactor,gain:action.gain||0};
  if(action.swingTierGained===true)
    return {kind:'swing',factor:action.multiplier||1,gain:action.gain};
  if(action.type==='flip'&&action.flipTierGained===true)
    return {kind:'flip',factor:action.flipFactor,gain:0};
  return null;
}
export function potCrackForAction(action){
  if(!action||(action.type!=='flip'&&action.type!=='steer')||
     !action.snap||action.shielded||!Number.isFinite(action.lost)||
     action.lost<=0)return null;
  return {potPointsLost:action.lost,pointsLost:Math.max(0,action.lostPayout||0)};
}
