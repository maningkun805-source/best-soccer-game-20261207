// The football: ground physics, lifted shots that arc and fall, dribbling,
// passes that travel, and goal detection. A ball has a height z: a shot
// rises (vz) and falls under gravity, so its shadow stays on the grass
// while the ball itself climbs — that is the shot's arc.

import { BALL_R, GOAL_DEPTH, GOAL_HALF, PITCH, PITCH_CX, PITCH_CY, TUNING } from './config.js';

export class Ball {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = PITCH_CX;
    this.y = PITCH_CY;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.owner = null; // the player dribbling it, or null while it travels
    this.noPickup = null; // player who just kicked it, briefly locked out
    this.noPickupTimer = 0;
    this.spin = 0;
  }

  /** Kick the ball free toward (vx, vy) with an optional lift vz. */
  kick(vx, vy, vz, kicker) {
    this.owner = null;
    this.vx = vx;
    this.vy = vy;
    this.vz = vz;
    this.noPickup = kicker;
    this.noPickupTimer = TUNING.passCooldown;
  }

  /** Stick the ball to a dribbling player, just ahead of their facing. */
  carry(player) {
    this.owner = player;
    this.x = player.x + player.faceX * (BALL_R + 12);
    this.y = player.y + player.faceY * (BALL_R + 12);
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
  }

  update(dt) {
    if (this.noPickupTimer > 0) {
      this.noPickupTimer -= dt;
      if (this.noPickupTimer <= 0) this.noPickup = null;
    }
    if (this.owner) {
      this.carry(this.owner);
      return;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Height: rise, then gravity pulls the ball back to the grass.
    if (this.z > 0 || this.vz !== 0) {
      this.z += this.vz * dt;
      this.vz -= TUNING.gravity * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = Math.abs(this.vz) > 140 ? -this.vz * 0.42 : 0;
      }
    }
    const drag = Math.exp(-(this.z > 0 ? TUNING.ballAirDrag : TUNING.ballFriction) * dt);
    this.vx *= drag;
    this.vy *= drag;
    if (Math.hypot(this.vx, this.vy) < 4) {
      this.vx = 0;
      this.vy = 0;
    }
    this.spin += Math.hypot(this.vx, this.vy) * dt * 0.02;

    // Side walls: the ball stays in play, bouncing off the touchlines.
    if (this.y < PITCH.y + BALL_R) {
      this.y = PITCH.y + BALL_R;
      this.vy = Math.abs(this.vy) * 0.55;
    }
    if (this.y > PITCH.y + PITCH.h - BALL_R) {
      this.y = PITCH.y + PITCH.h - BALL_R;
      this.vy = -Math.abs(this.vy) * 0.55;
    }
    // Goal lines: inside the mouth the ball can cross into the net;
    // anywhere else it bounces back into play.
    const inMouth = Math.abs(this.y - PITCH_CY) < GOAL_HALF;
    if (this.x < PITCH.x + BALL_R && !inMouth) {
      this.x = PITCH.x + BALL_R;
      this.vx = Math.abs(this.vx) * 0.55;
    }
    if (this.x > PITCH.x + PITCH.w - BALL_R && !inMouth) {
      this.x = PITCH.x + PITCH.w - BALL_R;
      this.vx = -Math.abs(this.vx) * 0.55;
    }
  }

  /**
   * Which team just scored, if the ball has crossed into a goal.
   * The away team attacks the left goal and the home team the right one,
   * so a ball in the left net is an away goal and vice versa.
   */
  crossedGoalLine() {
    if (Math.abs(this.y - PITCH_CY) >= GOAL_HALF) return null;
    if (this.x < PITCH.x - GOAL_DEPTH) return 'away';
    if (this.x > PITCH.x + PITCH.w + GOAL_DEPTH) return 'home';
    return null;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }
}
