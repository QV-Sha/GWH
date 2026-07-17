(function () {
  const { clamp, rand, chancePerSecond, angleTo, angleDelta, dist } = window.Utils;
  const C = window.CONFIG;

  class Game {
    constructor() {
      this.canvas = document.getElementById("game");
      this.input = new window.Input(this.canvas);
      this.renderer = new window.Renderer(this.canvas);
      this.player = new window.Player();
      this.fish = [];
      this.school = [];
      this.rivals = [];
      this.orcas = [];
      this.time = 0;
      this.last = performance.now();
      this.started = false;
      this.orcaEligibleAt = Infinity;
      this.spawnInitial();
      this.bindHud();
      requestAnimationFrame((now) => this.loop(now));
    }

    bindHud() {
      this.speedEl = document.getElementById("speed");
      this.lengthEl = document.getElementById("lengthStat");
      this.healthFill = document.getElementById("healthFill");
      this.energyFill = document.getElementById("energyFill");
      this.stateLine = document.getElementById("stateLine");
      const overlay = document.getElementById("startOverlay");
      const startButton = document.getElementById("startButton");
      if (startButton) {
        startButton.addEventListener("click", () => {
          if (overlay) overlay.classList.add("hidden");
          this.started = true;
        });
      } else {
        this.started = true;
      }
    }

    spawnInitial() {
      for (let i = 0; i < 12; i++) this.school.push(this.spawnCreature("school"));
      for (let i = 0; i < 8; i++) this.fish.push(this.spawnCreature(i === 0 ? "hunter" : "normal"));
      for (let i = 0; i < 2; i++) this.fish.push(this.spawnCreature("big"));
    }

    spawnCreature(kind) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = this.player.x + side * rand(innerWidth * 0.65, innerWidth * 1.1);
      const y = clamp(this.player.y + rand(-460, 460), 70, 1900);
      let length = rand(0.35, 1.6);
      if (kind === "hunter") length = rand(Math.max(1.7, this.player.length * 0.42), Math.max(2.2, this.player.length * 0.82));
      if (kind === "big") length = rand(C.player.startLength + 0.25, 5.7);
      if (kind === "rival") length = rand(this.player.length * 0.9, Math.min(C.player.maxLength, this.player.length * 1.18));
      const angle = side > 0 ? Math.PI + rand(-0.35, 0.35) : rand(-0.35, 0.35);
      return new window.Creature(kind, x, y, length, angle);
    }

    spawnPassingFish() {
      const roll = Math.random();
      let kind = "normal";
      if (roll < C.ecosystem.biggerThanStartChance) kind = Math.random() < C.ecosystem.sharkWithinBigChance ? "rival" : "big";
      else if (roll < 0.52) kind = "hunter";
      const creature = this.spawnCreature(kind);
      if (kind === "rival") this.rivals.push(creature);
      else this.fish.push(creature);
    }

    ensureEcosystem() {
      if (this.school.length < 8) {
        for (let i = this.school.length; i < 12; i++) this.school.push(this.spawnCreature("school"));
      }
      if (!this.fish.some((f) => f.kind === "hunter")) this.fish.push(this.spawnCreature("hunter"));
      if (this.fish.length < C.ecosystem.targetFish) this.spawnPassingFish();
    }

    loop(now) {
      const dt = Math.min(0.033, (now - this.last) / 1000);
      this.last = now;
      if (this.started && !this.player.dead) this.update(dt);
      this.renderer.draw(this);
      this.updateHud();
      requestAnimationFrame((next) => this.loop(next));
    }

    update(dt) {
      this.time += dt;
      const frame = this.input.consumeFrame();
      if (frame.toggleView) this.renderer.view = this.renderer.view === "side" ? "top" : "side";

      this.player.update(dt, frame, this);
      for (const fish of this.school) fish.updateFish(dt, this);
      for (const fish of this.fish) fish.updateFish(dt, this);
      for (const shark of this.rivals) shark.updateFish(dt, this);
      for (const orca of this.orcas) orca.updateFish(dt, this);

      this.school = this.school.filter((f) => !f.leave && dist(f, this.player) < innerWidth * 1.8);
      this.fish = this.fish.filter((f) => !f.leave && dist(f, this.player) < innerWidth * 1.9);
      this.rivals = this.rivals.filter((f) => !f.leave && dist(f, this.player) < innerWidth * 2.1);
      this.orcas = this.orcas.filter((o) => !o.leave && dist(o, this.player) < innerWidth * 2.8);

      if (chancePerSecond(C.ecosystem.enterChancePerSecond, dt) && this.fish.length + this.school.length < C.ecosystem.maxFish) this.spawnPassingFish();
      if (chancePerSecond(C.ecosystem.leaveChancePerSecond, dt) && this.fish.length > 8) this.fish[Math.floor(Math.random() * this.fish.length)].leave = true;
      this.ensureEcosystem();
      this.updateOrcas(dt);
    }

    updateOrcas(dt) {
      if (this.player.length < C.player.maxLength - 0.01) {
        this.orcaEligibleAt = Infinity;
        return;
      }
      if (this.orcaEligibleAt === Infinity) {
        this.orcaEligibleAt = this.time + (Math.random() < 0.5 ? C.orca.spawnDelayMin : C.orca.spawnDelayMax);
      }
      if (this.time > this.orcaEligibleAt && this.orcas.length === 0 && chancePerSecond(C.orca.spawnChancePerSecond, dt)) {
        const side = Math.random() < 0.5 ? -1 : 1;
        this.orcas.push(new window.Orca(this.player.x + side * innerWidth * 1.05, Math.max(60, this.player.y + rand(-220, 160)), side > 0 ? Math.PI : 0));
      }
    }

    resolveBite() {
      const targets = [...this.school, ...this.fish, ...this.rivals, ...this.orcas];
      const mouth = {
        x: this.player.x + Math.cos(this.player.angle) * this.player.length * C.metersToPixels * 0.42,
        y: this.player.y + Math.sin(this.player.angle) * this.player.length * C.metersToPixels * 0.42
      };
      let best = null;
      let bestD = Infinity;
      for (const target of targets) {
        const d = dist(mouth, target);
        const a = angleTo(target.x - this.player.x, target.y - this.player.y);
        const inArc = Math.abs(angleDelta(this.player.angle, a)) < C.player.biteArc + 0.18;
        const reach = target.radius() + this.player.length * C.metersToPixels * C.player.biteReachMeters;
        if (inArc && d < reach && d < bestD) {
          best = target;
          bestD = d;
        }
      }
      if (!best) return;

      const headX = best.x + Math.cos(best.angle) * best.length * C.metersToPixels * 0.34;
      const headY = best.y + Math.sin(best.angle) * best.length * C.metersToPixels * 0.34;
      const tailX = best.x - Math.cos(best.angle) * best.length * C.metersToPixels * 0.42;
      const tailY = best.y - Math.sin(best.angle) * best.length * C.metersToPixels * 0.42;
      const headD = Math.hypot(mouth.x - headX, mouth.y - headY);
      const tailD = Math.hypot(mouth.x - tailX, mouth.y - tailY);
      let damage = 1;
      if (headD < tailD && headD < best.radius() * 0.8) damage = best.length < this.player.length ? 3 : 1.45;
      if (tailD < headD) {
        damage = 0.75;
        best.stun = 1.5;
        best.energy *= 0.35;
      }
      if (best.kind === "big" || best.kind === "rival" || best.kind === "orca") best.state = "angered";
      best.health -= damage;
      if (best.health <= 0 || best.length < this.player.length * 0.55) this.eat(best);
    }

    eat(target) {
      target.leave = true;
      if (target.kind === "orca") return;
      const gain = clamp(target.length / 1.35, 0.35, 2.2);
      this.player.grow(gain);
      this.player.health = Math.min(C.player.maxHealth, this.player.health + 2);
    }

    damagePlayer(amount) {
      this.player.health -= amount;
      if (this.player.health <= 0) this.player.dead = true;
    }

    updateHud() {
      const mph = this.player.speedMS * C.mphPerMeterSecond;
      this.speedEl.textContent = `${mph.toFixed(2)} MPH`;
      if (this.lengthEl) this.lengthEl.textContent = `${this.player.length.toFixed(2)} M`;
      this.healthFill.style.width = `${clamp(this.player.health / C.player.maxHealth, 0, 1) * 100}%`;
      this.energyFill.style.width = `${this.player.energy * 100}%`;
      const view = this.renderer.view === "side" ? "SIDE VIEW" : "SCOUT VIEW";
      this.stateLine.textContent = `${view} - ${this.player.length.toFixed(2)}M GREAT WHITE`;
    }
  }

  window.addEventListener("load", () => {
    try {
      new Game();
    } catch (error) {
      document.body.innerHTML = `<pre style="color:#fff;background:#03131d;padding:24px;white-space:pre-wrap;font:16px Arial">${error.stack || error.message || error}</pre>`;
      throw error;
    }
  });
})();
