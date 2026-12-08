// Drawing the pitch, the crowd, the players and the ball on the canvas.
// All art is drawn from code: mown stripes, marked lines and boxes, two
// goals with nets, a crowd of dots around the stands that jumps when a
// goal goes in, kits with numbers, and a ball whose shadow stays on the
// grass while the ball itself rises on a shot.

import { BALL_R, GOAL_DEPTH, GOAL_HALF, PITCH, PITCH_CX, PITCH_CY, PLAYER_R, TEAMS, VIEW_W } from './config.js';

// A fixed crowd: each fan has a seat, a shirt colour and a jump phase.
const CROWD = [];
{
  const colours = ['#f5d76e', '#e67e22', '#ecf0f1', '#e74c3c', '#3498db', '#9b59b6', '#1abc9c'];
  let seed = 20261208;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 260; i++) {
    const top = rand() < 0.5;
    CROWD.push({
      x: PITCH.x - 20 + rand() * (PITCH.w + 40),
      y: top ? 8 + rand() * 52 : PITCH.y + PITCH.h + 8 + rand() * 26,
      colour: colours[Math.floor(rand() * colours.length)],
      phase: rand() * Math.PI * 2,
      size: 3 + rand() * 3.5,
    });
  }
}

export function drawCrowd(ctx, excitement, time) {
  for (const fan of CROWD) {
    const jump = excitement * Math.abs(Math.sin(time * 9 + fan.phase)) * 7;
    ctx.fillStyle = fan.colour;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump, fan.size, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stand boards.
  ctx.fillStyle = '#274b2d';
  ctx.fillRect(0, 0, VIEW_W, 6);
}

export function drawPitch(ctx) {
  // Grass with mown stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3c';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  // Outer boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH_CX, PITCH.y);
  ctx.lineTo(PITCH_CX, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 3, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 118), PITCH_CY - 132, 118, 264);
    ctx.strokeRect(Math.min(x0, x0 + dir * 52), PITCH_CY - 74, 52, 148);
    // Penalty spot and arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 84, PITCH_CY, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + dir * 84, PITCH_CY, 62, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    // Corner arcs.
    const cy = side === 0 ? PITCH.y : PITCH.y + PITCH.h;
    ctx.beginPath();
    ctx.arc(x0, cy, 12, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.w;
    const y0 = PITCH_CY - GOAL_HALF;
    // Net: pale mesh behind the mouth.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0, y0, GOAL_DEPTH, GOAL_HALF * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x0, y0 + (i * GOAL_HALF * 2) / 4);
      ctx.lineTo(x0 + GOAL_DEPTH, y0 + (i * GOAL_HALF * 2) / 4);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + GOAL_DEPTH, y0);
    ctx.lineTo(x0 + GOAL_DEPTH, y0 + GOAL_HALF * 2);
    ctx.lineTo(x0, y0 + GOAL_HALF * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x0, y0, 4, 0, Math.PI * 2);
    ctx.arc(x0, y0 + GOAL_HALF * 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPlayer(ctx, p, isControlled) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_R * 0.8, PLAYER_R * 0.9, PLAYER_R * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (isControlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: shirt circle, head, kit number.
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = team.skin;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 3, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 6);
  // Sprint puff when tired legs are working hard.
  if (p.sprinting && p.stamina < 40) {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('…', p.x, p.y - PLAYER_R - 8);
  }
}

export function drawBall(ctx, ball) {
  // Shadow on the grass, shrinking as the ball climbs.
  const shadowScale = Math.max(0.45, 1 - ball.z / 260);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_R * 0.7, BALL_R * shadowScale, BALL_R * 0.45 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted by z so a shot visibly rises.
  const bx = ball.x;
  const by = ball.y - ball.z;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(bx, by, BALL_R, 0, Math.PI * 2);
  ctx.stroke();
  // Pentagons that spin with the ball so it reads at speed.
  ctx.fillStyle = '#222222';
  const a = ball.spin;
  for (let i = 0; i < 3; i++) {
    const ang = a + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(ang) * 4.5, by + Math.sin(ang) * 4.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(bx, by, 2.4, 0, Math.PI * 2);
  ctx.fill();
}
