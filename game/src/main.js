// Comet Cup Soccer: the game controller. Owns the match state machine
// (title -> play -> goal -> play ... -> fulltime), the player's controls,
// passing and shooting, tackles, kick-offs, and the deterministic demo
// states used for screenshots (?shot=start|play|goal|end) and auto-play
// (?autoplay=1, ?quick=1 for a short match while play-testing).

import { Ball } from './ball.js';
import { SoundFX } from './audio.js';
import { Input } from './input.js';
import {
  GOAL_HALF, MATCH_SECONDS, PITCH, PITCH_CX, PITCH_CY, PLAYER_R, QUICK_MATCH_SECONDS,
  TEAMS, TUNING, VIEW_H, VIEW_W,
} from './config.js';
import { drawBall, drawCrowd, drawGoals, drawPitch, drawPlayer } from './pitch.js';
import { bestPassTarget, clampToPitch, drainStamina, makeTeam, moveToward, nearestPlayer, placeFormation, speedFactor, updateAI } from './players.js';
import { drawBanner, drawScoreboard, drawTitle } from './scoreboard.js';

const params = new URLSearchParams(window.location.search);

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    this.input = new Input(this.canvas);
    this.sfx = new SoundFX();
    this.ball = new Ball();
    this.home = makeTeam('home');
    this.away = makeTeam('away');
    this.phase = 'title'; // title | play | goal | fulltime
    this.score = { home: 0, away: 0 };
    this.matchTime = 0;
    this.matchSeconds = params.has('quick') ? QUICK_MATCH_SECONDS : MATCH_SECONDS;
    this.autoplay = params.has('autoplay');
    this.goalTimer = 0;
    this.lastGoalScorer = null;
    this.excitement = 0;
    this.time = 0;
    this.goals = []; // { team, minute } for the record
    this.tackleTimers = new Map();
    this.controlled = this.home[3];
    this.frozen = false; // screenshot presets freeze the simulation
    this.kickoffTeam = 'home';
    this.applyShotPreset();
    if (this.autoplay && this.phase === 'title') this.startMatch();
    // A timer drives the loop rather than requestAnimationFrame: a headless
    // tab throttles rAF to a crawl, while a timer keeps the match running
    // at full speed there and in a normal desktop browser alike.
    this.last = performance.now();
    setInterval(() => this.frame(performance.now()), 16);
  }

  // ---- match flow ----

  startMatch() {
    this.sfx.ensure();
    this.sfx.click();
    this.phase = 'play';
    this.kickoff('home');
    this.sfx.whistle(1);
  }

  kickoff(team) {
    this.kickoffTeam = team;
    placeFormation(this.home, 'home', PITCH_CX, PITCH_CY);
    placeFormation(this.away, 'away', PITCH_CX, PITCH_CY);
    this.ball.reset();
    // The kick-off team's nearest forward takes the ball at the centre spot.
    const takers = team === 'home' ? this.home : this.away;
    const taker = takers[3];
    taker.x = PITCH_CX - TEAMS[team].attackDir * 26;
    taker.y = PITCH_CY;
    this.ball.owner = taker;
    this.ball.carry(taker);
    this.controlled = team === 'home' ? taker : this.home[3];
    this.tackleTimers.clear();
  }

  onGoal(scoringTeam) {
    this.score[scoringTeam] += 1;
    this.goals.push({ team: scoringTeam, minute: Math.min(90, Math.floor((this.matchTime / this.matchSeconds) * 90)) });
    this.lastGoalScorer = scoringTeam;
    this.phase = 'goal';
    this.goalTimer = TUNING.goalCelebrateSeconds;
    this.excitement = 1;
    this.sfx.cheer();
    this.sfx.whistle(1);
  }

  endMatch() {
    this.phase = 'fulltime';
    this.ball.owner = null;
    this.sfx.whistle(2);
  }

  restart() {
    this.score = { home: 0, away: 0 };
    this.matchTime = 0;
    this.goals = [];
    this.excitement = 0;
    this.phase = 'play';
    this.kickoff('home');
    this.sfx.whistle(1);
  }

  // ---- player actions ----

  passFrom(p, targetPoint) {
    let target = null;
    if (targetPoint) {
      // Pass to the mate nearest the clicked spot.
      const mates = (p.team === 'home' ? this.home : this.away).filter((m) => m !== p && m.role !== 'GK');
      let best = Infinity;
      for (const m of mates) {
        const d = Math.hypot(m.x - targetPoint.x, m.y - targetPoint.y);
        if (d < best) {
          best = d;
          target = m;
        }
      }
      if (best > 420) target = null;
    }
    if (!target) {
      const goalX = TEAMS[p.team].attackDir === 1 ? PITCH.x + PITCH.w : PITCH.x;
      target = bestPassTarget(p, p.team === 'home' ? this.home : this.away, goalX);
    }
    if (!target) return false;
    const dx = target.x - this.ball.x;
    const dy = target.y - this.ball.y;
    const dist = Math.hypot(dx, dy) || 1;
    // Lead the target a little so the pass travels to where they run to.
    const lead = 0.18;
    const tx = target.x + target.vx * lead;
    const ty = target.y + target.vy * lead;
    const tdx = tx - this.ball.x;
    const tdy = ty - this.ball.y;
    const tdist = Math.hypot(tdx, tdy) || 1;
    const speed = Math.min(TUNING.passSpeed, 240 + dist * 0.55);
    this.ball.kick((tdx / tdist) * speed, (tdy / tdist) * speed, 46, p);
    p.kickCooldown = TUNING.passCooldown;
    this.sfx.pass();
    return true;
  }

  shootFrom(p) {
    const goalX = TEAMS[p.team].attackDir === 1 ? PITCH.x + PITCH.w : PITCH.x;
    // Aim at the far post from where the shooter stands.
    const aimY = PITCH_CY + (p.y < PITCH_CY ? 30 : -30) + (Math.random() - 0.5) * 18;
    const dx = goalX - this.ball.x;
    const dy = aimY - this.ball.y;
    const dist = Math.hypot(dx, dy) || 1;
    this.ball.kick((dx / dist) * TUNING.shootSpeed, (dy / dist) * TUNING.shootSpeed, TUNING.shootLift, p);
    p.kickCooldown = TUNING.passCooldown;
    this.sfx.kick(1);
  }

  /** Who should the user control right now? The owner, or nearest to the ball. */
  refreshControlled() {
    if (this.ball.owner && this.ball.owner.team === 'home' && this.ball.owner.role !== 'GK') {
      this.controlled = this.ball.owner;
      return;
    }
    const outfield = this.home.filter((p) => p.role !== 'GK');
    const near = nearestPlayer(outfield, this.ball.x, this.ball.y);
    if (near) this.controlled = near.player;
  }

  // ---- update ----

  update(dt) {
    this.time += dt;
    this.excitement = Math.max(0, this.excitement - dt * 0.22);

    if (this.phase === 'title') {
      if (this.input.pressed('Enter') || this.input.takeClick()) this.startMatch();
      return;
    }
    if (this.phase === 'fulltime') {
      if (this.input.pressed('KeyR') || this.input.pressed('Enter')) this.restart();
      return;
    }
    if (this.phase === 'goal') {
      this.goalTimer -= dt;
      this.ball.update(dt);
      if (this.goalTimer <= 0) {
        this.phase = 'play';
        this.kickoff(this.lastGoalScorer === 'home' ? 'away' : 'home');
      }
      return;
    }

    // --- phase 'play' ---
    this.matchTime += dt;
    if (this.matchTime >= this.matchSeconds) {
      this.matchTime = this.matchSeconds;
      this.endMatch();
      return;
    }

    const world = {
      ball: this.ball,
      home: this.home,
      away: this.away,
      actions: {
        passTo: (p, t) => this.passFrom(p, { x: t.x, y: t.y }),
        shootAt: (p) => this.shootFrom(p),
      },
    };

    // The user's player: keyboard movement, sprint, pass and shoot.
    const ctrl = this.controlled;
    const click = this.input.takeClick();
    if (!this.autoplay && ctrl) {
      const mv = this.input.moveVector();
      const sprinting = this.input.sprinting && ctrl.stamina > 1 && (mv.x !== 0 || mv.y !== 0);
      const speed = (sprinting ? TUNING.sprintSpeed : TUNING.walkSpeed)
        * speedFactor(ctrl)
        * (this.ball.owner === ctrl ? TUNING.dribbleSpeed : 1);
      if (mv.x !== 0 || mv.y !== 0) {
        ctrl.x += mv.x * speed * dt;
        ctrl.y += mv.y * speed * dt;
        ctrl.faceX = mv.x;
        ctrl.faceY = mv.y;
      }
      clampToPitch(ctrl);
      drainStamina(ctrl, sprinting, dt);
      if (this.ball.owner === ctrl) {
        if (this.input.pressed('KeyX') || this.input.pressed('KeyK')) this.passFrom(ctrl, null);
        if (click) this.passFrom(ctrl, click);
        if (this.input.pressed('Space')) this.shootFrom(ctrl);
      }
    }

    // Everyone else runs on AI; in autoplay the user's player does too.
    for (const p of [...this.home, ...this.away]) {
      if (p === this.controlled && !this.autoplay) continue;
      if (p.kickCooldown > 0) p.kickCooldown -= dt;
      updateAI(p, world, dt);
      clampToPitch(p);
    }

    // Ball pickup: a free, slow enough ball is trapped by the nearest player.
    if (!this.ball.owner && this.ball.speed < 380) {
      for (const p of [...this.home, ...this.away]) {
        if (this.ball.noPickup === p) continue;
        if (Math.hypot(p.x - this.ball.x, p.y - this.ball.y) < TUNING.pickupRange + 4) {
          this.ball.owner = p;
          this.ball.carry(p);
          if (p.team === 'home') this.refreshControlled();
          break;
        }
      }
    }

    // Goalkeeper save: a fast ball into the keeper's reach is parried away
    // upfield instead of flying in — shots to the corners still beat them.
    if (!this.ball.owner && this.ball.speed > 380) {
      for (const gk of [...this.home, ...this.away].filter((p) => p.role === 'GK')) {
        if (Math.hypot(gk.x - this.ball.x, gk.y - this.ball.y) < 20) {
          const upfield = gk.team === 'home' ? 1 : -1;
          this.ball.vx = upfield * Math.abs(this.ball.vx) * 0.35 + (Math.random() - 0.5) * 120;
          this.ball.vy = (Math.random() - 0.5) * 260;
          this.ball.vz = 130;
          this.ball.noPickup = gk;
          this.ball.noPickupTimer = 0.3;
          this.sfx.kick(0.7);
          break;
        }
      }
    }

    // Tackle: a defender pressed against the carrier wins the ball.
    const carrier = this.ball.owner;
    if (carrier) {
      const foes = carrier.team === 'home' ? this.away : this.home;
      for (const foe of foes) {
        const d = Math.hypot(foe.x - carrier.x, foe.y - carrier.y);
        if (d < 19) {
          const key = foe.id;
          const held = (this.tackleTimers.get(key) || 0) + dt;
          this.tackleTimers.set(key, held);
          if (held > 0.6) {
            this.ball.owner = foe;
            this.ball.carry(foe);
            foe.kickCooldown = TUNING.passCooldown;
            this.tackleTimers.clear();
            if (foe.team === 'home') this.refreshControlled();
            this.sfx.kick(0.5);
            break;
          }
        } else {
          this.tackleTimers.delete(foe.id);
        }
      }
    }

    // Keep players from stacking on top of each other.
    const all = [...this.home, ...this.away];
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i];
        const b = all[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < PLAYER_R * 2) {
          const push = ((PLAYER_R * 2 - d) / 2) * 0.5;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }

    this.ball.update(dt);
    const scorer = this.ball.crossedGoalLine();
    if (scorer) this.onGoal(scorer);
    if (this.input.pressed('KeyM')) {
      this.sfx.muted = !this.sfx.muted;
    }
  }

  // ---- render ----

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#1d5c2a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawCrowd(ctx, this.excitement, this.time);
    drawPitch(ctx);
    drawGoals(ctx);
    const order = [...this.home, ...this.away].sort((a, b) => a.y - b.y);
    for (const p of order) drawPlayer(ctx, p, p === this.controlled && this.phase === 'play');
    drawBall(ctx, this.ball);
    drawScoreboard(ctx, {
      score: this.score,
      matchTime: this.matchTime,
      matchSeconds: this.matchSeconds,
      phase: this.phase,
      controlled: this.phase === 'play' ? this.controlled : null,
    });
    if (this.phase === 'title') drawTitle(ctx, this.time);
    if (this.phase === 'goal') {
      drawBanner(ctx, ['GOAL!'], `${TEAMS[this.lastGoalScorer].name} score — ${this.score.home} : ${this.score.away}`);
    }
    if (this.phase === 'fulltime') {
      const winner = this.score.home === this.score.away
        ? 'Honours even — a draw!'
        : `${TEAMS[this.score.home > this.score.away ? 'home' : 'away'].name} win it!`;
      drawBanner(ctx, ['FULL TIME', `${this.score.home} — ${this.score.away}`], `${winner}  Press R to play again.`);
    }
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.frozen) this.update(dt);
    this.render();
    this.input.endFrame();
  }

  // ---- deterministic states for screenshots ----

  applyShotPreset() {
    const shot = params.get('shot');
    if (!shot) return;
    this.frozen = true;
    this.phase = 'play';
    placeFormation(this.home, 'home', PITCH_CX, PITCH_CY);
    placeFormation(this.away, 'away', PITCH_CX, PITCH_CY);
    if (shot === 'start') {
      this.phase = 'title';
      this.ball.reset();
      return;
    }
    if (shot === 'play') {
      // 63', Comets lead 1-0, a pass arcing into the box.
      this.score = { home: 1, away: 0 };
      this.matchTime = 84; // 84/120 * 90 = 63'
      this.ball.owner = null;
      this.ball.x = 640;
      this.ball.y = 300;
      this.ball.z = 26;
      this.ball.vx = 120;
      this.ball.vy = -30;
      this.ball.vz = 40;
      const fwd = this.home[4];
      fwd.x = 690;
      fwd.y = 330;
      this.controlled = fwd;
      const defender = this.away[1];
      defender.x = 660;
      defender.y = 260;
      const gk = this.away[0];
      gk.x = PITCH.x + PITCH.w - 20;
      gk.y = PITCH_CY + 18;
      return;
    }
    if (shot === 'goal') {
      // 78', Comets just made it 2-1, crowd on its feet.
      this.score = { home: 2, away: 1 };
      this.matchTime = 104; // 78'
      this.phase = 'goal';
      this.lastGoalScorer = 'home';
      this.excitement = 1;
      this.ball.x = PITCH.x + PITCH.w + 6;
      this.ball.y = PITCH_CY - 12;
      this.ball.z = 0;
      this.ball.owner = null;
      const scorer = this.home[3];
      scorer.x = PITCH.x + PITCH.w - 120;
      scorer.y = PITCH_CY - 40;
      this.controlled = scorer;
      return;
    }
    if (shot === 'end') {
      // Full time: Comets win 2-1.
      this.score = { home: 2, away: 1 };
      this.matchTime = this.matchSeconds;
      this.phase = 'fulltime';
      this.ball.owner = null;
      this.ball.x = PITCH_CX + 60;
      this.ball.y = PITCH_CY + 40;
      return;
    }
  }
}

const game = new Game();

// Small read-only hook for play-testing from the console / CDP:
// snapshot() reports the match; debug places the ball and shoots through
// the same code paths the keyboard uses.
window.__match = {
  snapshot() {
    return {
      phase: game.phase,
      score: { ...game.score },
      matchTime: Math.round(game.matchTime * 10) / 10,
      goals: game.goals.map((g) => ({ ...g })),
      ball: { x: Math.round(game.ball.x), y: Math.round(game.ball.y), z: Math.round(game.ball.z), vx: Math.round(game.ball.vx), vy: Math.round(game.ball.vy), vz: Math.round(game.ball.vz), owner: game.ball.owner ? game.ball.owner.team + '#' + game.ball.owner.number : null },
      controlled: game.controlled ? game.controlled.team + '#' + game.controlled.number : null,
    };
  },
  debug: {
    start() { game.startMatch(); },
    placeBall(x, y, team) {
      const takers = team === 'home' ? game.home : game.away;
      const taker = takers[3];
      taker.x = x;
      taker.y = y;
      game.ball.owner = taker;
      game.ball.carry(taker);
      game.controlled = taker;
    },
    shootNow() {
      if (game.ball.owner) game.shootFrom(game.ball.owner);
    },
  },
};
