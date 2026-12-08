// The scoreboard, the match clock and the big banners: kick-off, GOAL!,
// half-time notes and full time. Drawn on the canvas so the screenshots
// always show the score, the clock and the state of the match.

import { MATCH_SECONDS, PITCH_CY, TEAMS, VIEW_W } from './config.js';

/** Game minutes shown on the clock: 0' to 90' across the real match length. */
export function clockText(matchTime, matchSeconds) {
  // The +1e-6 keeps 63.0 from flooring to 62 on binary rounding.
  const minutes = Math.min(90, Math.floor((matchTime / matchSeconds) * 90 + 1e-6));
  return `${minutes}'`;
}

export function drawScoreboard(ctx, state) {
  const barH = 56;
  const barY = 12;
  // Bar.
  ctx.fillStyle = 'rgba(10, 18, 12, 0.92)';
  roundRect(ctx, 180, barY, VIEW_W - 360, barH, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, 180, barY, VIEW_W - 360, barH, 10);
  ctx.stroke();

  // Team chips.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawTeamChip(ctx, TEAMS.home, 265, barY + barH / 2, 'left');
  drawTeamChip(ctx, TEAMS.away, VIEW_W - 265, barY + barH / 2, 'right');

  // Score in the middle.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${state.score.home} - ${state.score.away}`, VIEW_W / 2, barY + barH / 2 - 8);
  // Clock under the score.
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  const clock = state.phase === 'fulltime' ? 'FT 90\'' : clockText(state.matchTime, state.matchSeconds);
  ctx.fillText(clock, VIEW_W / 2, barY + barH - 14);

  // Stamina bar of the controlled player, bottom-left.
  if (state.controlled) {
    const p = state.controlled;
    const x = 48;
    const y = 578;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(10,18,12,0.85)';
    roundRect(ctx, x - 8, y - 18, 190, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(`#${p.number} ${TEAMS[p.team].short}  STAMINA`, x, y - 5);
    ctx.fillStyle = '#333333';
    ctx.fillRect(x + 118, y - 11, 56, 9);
    ctx.fillStyle = p.stamina < 25 ? '#e23b3b' : '#37c24a';
    ctx.fillRect(x + 118, y - 11, 56 * (p.stamina / 100), 9);
  }

  // Controls hint, bottom-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '12px sans-serif';
  ctx.fillText('WASD move · Shift sprint · X pass · Space shoot · Click pass · M mute', VIEW_W - 48, 572);
}

function drawTeamChip(ctx, team, x, y, side) {
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(x, y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const labelX = side === 'left' ? x + 24 : x - 24;
  const align = side === 'left' ? 'left' : 'right';
  ctx.textAlign = align;
  ctx.fillText(team.short, labelX, y);
  ctx.textAlign = 'center';
}

export function drawBanner(ctx, lines, subline) {
  // Dark veil over the pitch.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, VIEW_W, 600);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let y = 240;
  for (const line of lines) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 12;
    ctx.fillText(line, VIEW_W / 2, y);
    ctx.shadowBlur = 0;
    y += 64;
  }
  if (subline) {
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(subline, VIEW_W / 2, y + 8);
  }
}

export function drawTitle(ctx, time) {
  ctx.fillStyle = 'rgba(6, 20, 10, 0.82)';
  ctx.fillRect(0, 0, VIEW_W, 600);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText('COMET CUP', VIEW_W / 2, 170);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('SOCCER', VIEW_W / 2, 222);
  ctx.fillStyle = '#e23b3b';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Crimson Comets  vs  Azure Arrows', VIEW_W / 2, 268);
  ctx.fillStyle = '#ffffff';
  ctx.font = '17px sans-serif';
  ctx.fillText('5-a-side · 90 minutes in 2 real minutes · first to the final whistle wins', VIEW_W / 2, 306);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#cfe8d4';
  ctx.fillText('Move  WASD / Arrows      Sprint  Shift      Pass  X or Click', VIEW_W / 2, 348);
  ctx.fillText('Shoot  Space (aims at the goal)      Mute  M      Restart  R', VIEW_W / 2, 374);
  const blink = Math.sin(time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Press ENTER or click to kick off', VIEW_W / 2, 436);
  }
  ctx.fillStyle = '#9fb8a6';
  ctx.font = '13px sans-serif';
  ctx.fillText('Pass to build the move — chasing the ball all game will tire your legs out.', VIEW_W / 2, 486);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
