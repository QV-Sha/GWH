(function () {
  const { clamp, lerp, invLerp, rand, chancePerSecond, angleTo, angleDelta, dist } = window.Utils;
  const C = window.CONFIG;

  class Creature {
    constructor(kind, x, y, length, angle) {
      this.kind = kind;
      this.x = x;
      this.y = y;
      this.vx = Math.cos(angle) * rand(0.4, 1.2);
      this.vy = Math.sin(angle) * rand(0.4, 1.2);
      this.angle = angle;
      this.length = length;
      this.health = Math.max(1, length * 0.8);
      this.maxHealth = this.health;
      this.energy = rand(0.55, 1);
      this.baseCruise = this.pickCruiseSpeed();
      this.state = "roam";
      this.stun = 0;
      this.leave = false;
      this.target = null;
      this.tailBeat = rand(0, Math.PI * 2);
      this.biteCooldown = 0;
    }

    radius() {
      return this.length * C.metersToPixels * 0.35;
    }

    updateFish(dt, game) {
      this.tailBeat += dt * (4 + this.energy * 4);
      this.stun = Math.max(0, this.stun - dt);
      this.biteCooldown = Math.max(0, this.biteCooldown - dt);

      const player = game.player;
      const d = dist(this, player);
      let desired = this.angle;
      let targetSpeed = this.cruiseSpeed();

      if (this.kind === "school") {
        desired += Math.sin(game.time * 2 + this.tailBeat) * 0.7;
      }

      if (this.kind === "hunter" && game.school.length) {
        const prey = game.school.reduce((best, fish) => (dist(this, fish) < dist(this, best) ? fish : best), game.school[0]);
        desired = angleTo(prey.x - this.x, prey.y - this.y);
        targetSpeed *= 1.2;
        if (dist(this, prey) < this.radius() + prey.radius() * 0.8) prey.leave = true;
      }

      if (this.kind !== "big" && this.kind !== "rival" && d < 420) {
        const seesPlayer = this.canSeePlayer(player);
        if (seesPlayer) {
          desired = angleTo(this.x - player.x, this.y - player.y);
          targetSpeed *= 1.65;
          this.energy = Math.max(0, this.energy - dt * 0.12);
        }
      }

      if ((this.kind === "big" || this.kind === "rival") && this.state === "angered") {
        desired = angleTo(player.x - this.x, player.y - this.y);
        targetSpeed = Math.min(player.maxBurstSpeed() * 0.96, this.cruiseSpeed() * 1.75);
        if (d < this.radius() + player.radius() * 0.95 && this.biteCooldown <= 0) {
          game.damagePlayer(this.length > player.length * 1.7 ? 1.7 : 1);
          this.biteCooldown = 1.1;
        }
      }

      if (this.stun > 0) targetSpeed *= 0.2;
      if (this.energy < 0.18) targetSpeed *= lerp(0.42, 1, this.energy / 0.18);
      if (!this.isThreatened(player)) this.energy = Math.min(1, this.energy + dt * 0.045);

      this.angle += angleDelta(this.angle, desired) * clamp(dt * 2.8, 0, 1);
      const speed = Math.hypot(this.vx, this.vy);
      const nextSpeed = lerp(speed, targetSpeed, clamp(dt * 1.7, 0, 1));
      this.vx = Math.cos(this.angle) * nextSpeed;
      this.vy = Math.sin(this.angle) * nextSpeed;
      this.x += this.vx * C.metersToPixels * dt;
      this.y += this.vy * C.metersToPixels * dt;

      if (chancePerSecond(C.ecosystem.leaveChancePerSecond, dt) && Math.abs(this.x - player.x) > innerWidth * 0.55) {
        this.leave = true;
      }
    }

    pickCruiseSpeed() {
      if (this.kind === "school") return rand(0.75, 1.55);
      if (this.kind === "hunter") return rand(1.65, 2.6);
      if (this.kind === "rival") return rand(2.4, 3.25);
      if (this.kind === "big") return rand(1.6, 3.0);
      return rand(1.25, 2.4);
    }

    cruiseSpeed() {
      return this.baseCruise;
    }

    canSeePlayer(player) {
      const belowAngle = Math.abs(angleDelta(Math.PI / 2, angleTo(player.x - this.x, player.y - this.y)));
      if (belowAngle < Math.PI / 6) {
        const edge = invLerp(0, Math.PI / 6, belowAngle);
        const missChance = lerp(0.96, 0.15, edge);
        return Math.random() > missChance;
      }
      return true;
    }

    isThreatened(player) {
      return dist(this, player) < 460;
    }
  }

  class Player {
    constructor() {
      this.x = 0;
      this.y = 260;
      this.vx = 0;
      this.vy = 0;
      this.angle = 0;
      this.length = C.player.startLength;
      this.health = C.player.maxHealth;
      this.energy = 1;
      this.burstUsedMeters = 0;
      this.emptyDelay = 0;
      this.mouth = 0;
      this.speedMS = 0;
      this.tailBeat = 0;
      this.wasBursting = false;
      this.burstKickTimer = 0;
      this.eaten = 0;
      this.regenTimer = 0;
      this.dead = false;
    }

    radius() {
      return this.length * C.metersToPixels * 0.35;
    }

    growthT() {
      return clamp(this.eaten / C.player.growthToMax, 0, 1);
    }

    cruiseSpeed() {
      return lerp(C.player.startCruise, C.player.maxCruise, this.growthT());
    }

    maxBurstSpeed() {
      return lerp(C.player.startBurst, C.player.maxBurst, this.growthT());
    }

    accelTime() {
      return lerp(C.player.baseAccelTime, C.player.largeAccelTime, this.growthT());
    }

    update(dt, frame, game) {
      const dx = frame.mouse.x - innerWidth / 2;
      const dy = frame.mouse.y - innerHeight / 2;
      if (Math.hypot(dx, dy) > 12) this.angle = angleTo(dx, dy);

      const wantsBurst = frame.rightDown && this.energy > 0.02;
      const targetSpeed = wantsBurst ? this.maxBurstSpeed() : this.cruiseSpeed();
      const accel = (this.maxBurstSpeed() / this.accelTime()) * dt;
      const speed = Math.hypot(this.vx, this.vy) / C.metersToPixels;
      let nextSpeed = speed;

      if (wantsBurst) {
        if (!this.wasBursting) {
          this.burstKickTimer = 0.22;
          nextSpeed = Math.max(speed, Math.min(targetSpeed, this.cruiseSpeed() + 2.7));
        }
        const kick = this.burstKickTimer > 0 ? 1.9 : 1;
        nextSpeed = Math.min(targetSpeed, nextSpeed + accel * kick);
        this.burstKickTimer = Math.max(0, this.burstKickTimer - dt);
        const spentMeters = nextSpeed * dt;
        this.burstUsedMeters += spentMeters;
        this.energy = clamp(1 - this.burstUsedMeters / C.player.fullBurstDistance, 0, 1);
        if (this.energy <= 0.001) this.emptyDelay = C.player.emptyRechargeDelay;
      } else {
        const decel = (this.maxBurstSpeed() / C.player.baseAccelTime) * dt;
        nextSpeed = Math.max(this.cruiseSpeed(), speed - decel * 0.42);
        if (speed > this.cruiseSpeed() + 0.1) nextSpeed = Math.max(this.cruiseSpeed(), speed - decel * 0.26);
        this.recharge(dt);
      }
      this.wasBursting = wantsBurst;

      const desiredVx = Math.cos(this.angle) * nextSpeed * C.metersToPixels;
      const desiredVy = Math.sin(this.angle) * nextSpeed * C.metersToPixels;
      const velocityFollow = wantsBurst ? 30 : 6.4;
      this.vx = lerp(this.vx, desiredVx, clamp(dt * velocityFollow, 0, 1));
      this.vy = lerp(this.vy, desiredVy, clamp(dt * velocityFollow, 0, 1));
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.y = clamp(this.y, 36, 2100);
      this.speedMS = Math.hypot(this.vx, this.vy) / C.metersToPixels;

      this.mouth = lerp(this.mouth, frame.leftDown ? 1 : 0, clamp(dt * 12, 0, 1));
      if (frame.leftReleased) game.resolveBite();

      this.regenTimer += dt;
      if (this.regenTimer >= C.player.regenSeconds) {
        this.regenTimer = 0;
        this.health = Math.min(C.player.maxHealth, this.health + 1);
      }
      this.tailBeat += dt * (4.4 + this.speedMS * 0.95 + (wantsBurst ? 5.5 : 0));
    }

    recharge(dt) {
      if (this.energy >= 1) {
        this.burstUsedMeters = 0;
        return;
      }
      if (this.emptyDelay > 0) {
        this.emptyDelay -= dt;
        return;
      }
      const usedRatio = this.burstUsedMeters / C.player.fullBurstDistance;
      const rate = lerp(0.42, 0.18, clamp(usedRatio, 0, 1));
      this.energy = clamp(this.energy + rate * dt, 0, 1);
      this.burstUsedMeters = (1 - this.energy) * C.player.fullBurstDistance;
    }

    grow(amount) {
      this.eaten += amount;
      this.length = lerp(C.player.startLength, C.player.maxLength, this.growthT());
    }
  }

  class Orca extends Creature {
    constructor(x, y, angle) {
      super("orca", x, y, 9.8, angle);
      this.locked = false;
      this.surfaceTimer = rand(0, 3);
    }

    updateFish(dt, game) {
      const player = game.player;
      const d = dist(this, player);
      if (d < 900 && player.y < 1200) this.locked = true;
      if (player.y > 1550 && player.speedMS > player.cruiseSpeed() * 0.9) this.locked = false;
      if (!this.locked && chancePerSecond(C.orca.leaveChancePerSecond, dt)) this.leave = true;

      const desired = this.locked ? angleTo(player.x - this.x, player.y - this.y) : this.angle + Math.sin(game.time * 0.4) * 0.2;
      this.angle += angleDelta(this.angle, desired) * clamp(dt * 0.85, 0, 1);
      const target = player.maxBurstSpeed() * C.orca.speedMultiplier;
      const speed = Math.hypot(this.vx, this.vy) / C.metersToPixels;
      const nextSpeed = lerp(speed, target, clamp(dt * 0.32, 0, 1));
      this.vx = Math.cos(this.angle) * nextSpeed * C.metersToPixels;
      this.vy = Math.sin(this.angle) * nextSpeed * C.metersToPixels;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.surfaceTimer += dt;
      if (d < this.radius() + player.radius() && this.locked && this.biteCooldown <= 0) {
        game.damagePlayer(2.2);
        this.biteCooldown = 1.8;
      }
      this.biteCooldown = Math.max(0, this.biteCooldown - dt);
      this.tailBeat += dt * 4;
    }
  }

  window.Creature = Creature;
  window.Player = Player;
  window.Orca = Orca;
})();
