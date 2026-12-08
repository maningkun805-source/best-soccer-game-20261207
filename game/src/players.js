// Players: team creation, formations, stamina, and the AI that runs every
// player who is not under the user's control.
// The AI's shape: press the ball carrier, hold a formation that slides with
// the ball, forwards make runs, the keeper guards the goal line, and a
// carrier dribbles, picks a pass, or shoots when the goal is close.

import { FORMATION, GOAL_DEPTH, GOAL_HALF, PITCH, PITCH_CX, PITCH_CY, PLAYER_R, TEAMS, TUNING } from './config.js';

let nextId = 1;

export function makePlayer(teamKey, role, fx, fy) {
  const team = TEAMS[teamKey];
  return {
    id: nextId++,
    team: teamKey,
    role,
    homeFx: fx,
    homeFy: fy,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    faceX: team.attackDir,
    faceY: 0,
    stamina: 100,
    sprinting: false,
    kickCooldown: 0,
    number: 0,
  };
}

/** Build a 5-a-side team and place it in its formation. */
export function makeTeam(teamKey) {
  const team = TEAMS[teamKey];
  const players = FORMATION.map((spot, i) => {
    const p = makePlayer(teamKey, spot.role, spot.fx, spot.fy);
    p.number = i + 1;
    return p;
  });
  placeFormation(players, teamKey, PITCH_CX, PITCH_CY);
  return players;
}

/** Put a team in formation, mirrored so each team defends its own goal. */
export function placeFormation(players, teamKey, ballX, ballY) {
  const team = TEAMS[teamKey];
  for (const p of players) {
    const fx = team.attackDir === 1 ? p.homeFx : 1 - p.homeFx;
    p.x = PITCH.x + fx * PITCH.w;
    p.y = PITCH.y + p.homeFy * PITCH.h;
    p.vx = 0;
    p.vy = 0;
    p.faceX = team.attackDir;
    p.faceY = 0;
  }
}

/** Where a player should stand when their team does not have the ball. */
export function formationSpot(p, ballX, ballY) {
  const team = TEAMS[p.team];
  const fx = team.attackDir === 1 ? p.homeFx : 1 - p.homeFx;
  // The shape slides a little toward the ball so the team stays compact.
  const slideX = (ballX - PITCH_CX) * 0.22;
  const slideY = (ballY - PITCH_CY) * 0.18;
  return {
    x: PITCH.x + fx * PITCH.w + slideX * (p.role === 'GK' ? 0.15 : 1),
    y: PITCH.y + p.homeFy * PITCH.h + slideY,
  };
}

export function clampToPitch(p, margin = PLAYER_R + 2) {
  p.x = Math.max(PITCH.x - GOAL_DEPTH + margin, Math.min(PITCH.x + PITCH.w + GOAL_DEPTH - margin, p.x));
  p.y = Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.h - margin, p.y));
}

/** Move a player toward a target at a capped speed; returns the distance. */
export function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) {
    p.vx = 0;
    p.vy = 0;
    return dist;
  }
  const step = Math.min(dist, speed * dt);
  p.vx = (dx / dist) * step / dt;
  p.vy = (dy / dist) * step / dt;
  p.x += (dx / dist) * step;
  p.y += (dy / dist) * step;
  p.faceX = dx / dist;
  p.faceY = dy / dist;
  return dist;
}

/** Speed factor from stamina: tired legs are slower. */
export function speedFactor(p) {
  return p.stamina < 25 ? TUNING.lowStaminaSpeed : 1;
}

export function drainStamina(p, sprinting, dt) {
  p.sprinting = sprinting;
  if (sprinting && p.stamina > 0) {
    p.stamina = Math.max(0, p.stamina - TUNING.sprintDrain * dt);
  } else {
    p.stamina = Math.min(100, p.stamina + TUNING.staminaRegen * dt);
  }
}

/**
 * One AI tick for a player. `world` carries the ball, both teams, and the
 * callbacks the AI uses to act: passTo(player, target), shootAt(player),
 * and tackle info. Returns nothing; movement and decisions happen here.
 */
export function updateAI(p, world, dt) {
  const { ball, home, away, actions } = world;
  const team = TEAMS[p.team];
  const mates = p.team === 'home' ? home : away;
  const foes = p.team === 'home' ? away : home;
  const goalX = team.attackDir === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const ownGoalX = team.attackDir === 1 ? PITCH.x : PITCH.x + PITCH.w;

  if (p.kickCooldown > 0) p.kickCooldown -= dt;

  const speed = TUNING.walkSpeed * speedFactor(p);
  const hasBall = ball.owner === p;

  // --- Goalkeeper: shuffle along the line, tracking the ball. ---
  if (p.role === 'GK') {
    const gx = ownGoalX + (team.attackDir === 1 ? -14 : 14);
    const gy = PITCH_CY + (ball.y - PITCH_CY) * 0.3;
    // Rush out a little when the ball is very close.
    const distToBall = Math.hypot(ball.x - p.x, ball.y - p.y);
    const rush = distToBall < 130 ? 0.35 : 0;
    moveToward(p, gx + (team.attackDir === 1 ? 1 : -1) * rush * 60, gy, speed * 0.9, dt);
    drainStamina(p, false, dt);
    return;
  }

  // --- Ball carrier: dribble upfield, pass to a better-placed mate, shoot close in. ---
  if (hasBall) {
    const distToGoal = Math.hypot(goalX - p.x, PITCH_CY - p.y);
    const nearestFoe = nearestPlayer(foes, p.x, p.y);
    const foeClose = nearestFoe && nearestFoe.dist < 46;
    if (distToGoal < 200 && p.kickCooldown <= 0) {
      actions.shootAt(p);
      return;
    }
    if (foeClose && p.kickCooldown <= 0) {
      const target = bestPassTarget(p, mates, goalX);
      if (target) {
        actions.passTo(p, target);
        return;
      }
    }
    // Dribble toward the goal, steering around the nearest defender.
    let tx = goalX;
    let ty = PITCH_CY + (p.y - PITCH_CY) * 0.4;
    if (nearestFoe && nearestFoe.dist < 70) {
      ty += (p.y < nearestFoe.player.y ? -1 : 1) * 55;
    }
    moveToward(p, tx, ty, speed * TUNING.dribbleSpeed, dt);
    drainStamina(p, false, dt);
    return;
  }

  // --- Loose ball: the closest outfield player of each team chases it. ---
  const carrier = ball.owner;
  if (!carrier) {
    const chasers = mates.filter((m) => m.role !== 'GK');
    const closest = nearestPlayer(chasers, ball.x, ball.y);
    if (closest && closest.player === p) {
      moveToward(p, ball.x, ball.y, speed, dt);
      drainStamina(p, false, dt);
      return;
    }
    const spot = formationSpot(p, ball.x, ball.y);
    moveToward(p, spot.x, spot.y, speed * 0.9, dt);
    drainStamina(p, false, dt);
    return;
  }

  // --- Defending: the closest outfield player presses the carrier. ---
  if (carrier.team !== p.team) {
    const closest = nearestPlayer(mates.filter((m) => m.role !== 'GK'), carrier.x, carrier.y);
    if (closest && closest.player === p) {
      const sprint = Math.hypot(carrier.x - p.x, carrier.y - p.y) > 120 && p.stamina > 30;
      moveToward(p, carrier.x, carrier.y, (sprint ? TUNING.sprintSpeed : speed) * speedFactor(p), dt);
      drainStamina(p, sprint, dt);
      return;
    }
  }

  // --- Attacking without the ball: forwards make runs, others hold shape. ---
  if (carrier && carrier.team === p.team) {
    if (p.role === 'FW') {
      const runX = PITCH_CX + team.attackDir * PITCH.w * 0.32;
      const runY = p.homeFy < 0.5 ? PITCH.y + PITCH.h * 0.22 : PITCH.y + PITCH.h * 0.78;
      moveToward(p, runX, runY, speed * 0.95, dt);
      drainStamina(p, false, dt);
      return;
    }
  }

  // --- Default: hold the formation spot. ---
  const spot = formationSpot(p, ball.x, ball.y);
  moveToward(p, spot.x, spot.y, speed * 0.9, dt);
  drainStamina(p, false, dt);
}

export function nearestPlayer(players, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const pl of players) {
    const d = Math.hypot(pl.x - x, pl.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = pl;
    }
  }
  return best ? { player: best, dist: bestDist } : null;
}

/** Pick the mate most upfield and most in line with the goal. */
export function bestPassTarget(passer, mates, goalX) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === passer || m.role === 'GK') continue;
    const dx = m.x - passer.x;
    const dy = m.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30 || dist > 520) continue;
    const upfield = (m.x - passer.x) * Math.sign(goalX - passer.x);
    const score = upfield * 1.4 - dist * 0.35 + (m.role === 'FW' ? 40 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}
