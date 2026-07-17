(function () {
  const { clamp, lerp, angleDelta } = window.Utils;
  const C = window.CONFIG;

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d", { alpha: false });
      this.dpr = 1;
      this.view = "side";
      this.transition = 0;
      this.particles = Array.from({ length: 140 }, () => ({
        x: Math.random() * innerWidth,
        y: Math.random() * innerHeight,
        z: Math.random(),
        r: Math.random() * 1.8 + 0.4
      }));
      this.resize();
      addEventListener("resize", () => this.resize());
    }

    resize() {
      this.dpr = Math.min(devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(innerWidth * this.dpr);
      this.canvas.height = Math.floor(innerHeight * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    draw(game) {
      const ctx = this.ctx;
      const player = game.player;
      const camera = { x: player.x, y: player.y };
      this.drawWater(ctx, game, camera);
      this.drawParticles(ctx, game, camera);
      this.drawCreatures(ctx, game, camera);
      this.drawPlayer(ctx, player, innerWidth / 2, innerHeight / 2, true);
      this.drawBiteArc(ctx, player);
      if (player.dead) this.drawDeath(ctx);
    }

    worldToScreen(entity, camera) {
      if (this.view === "top") {
        return { x: innerWidth / 2 + (entity.x - camera.x), y: innerHeight / 2 + (entity.y - camera.y) * 0.62 };
      }
      return { x: innerWidth / 2 + (entity.x - camera.x), y: innerHeight / 2 + (entity.y - camera.y) };
    }

    drawWater(ctx, game, camera) {
      const depthT = clamp(camera.y / 1800, 0, 1);
      const g = ctx.createLinearGradient(0, 0, 0, innerHeight);
      if (this.view === "side") {
        g.addColorStop(0, `rgb(${Math.round(18 - depthT * 10)}, ${Math.round(103 - depthT * 52)}, ${Math.round(132 - depthT * 76)})`);
        g.addColorStop(0.48, `rgb(${Math.round(4 - depthT * 3)}, ${Math.round(58 - depthT * 34)}, ${Math.round(84 - depthT * 49)})`);
        g.addColorStop(1, `rgb(1, ${Math.round(17 - depthT * 9)}, ${Math.round(30 - depthT * 16)})`);
      } else {
        g.addColorStop(0, "#0d657e");
        g.addColorStop(1, "#043143");
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, innerWidth, innerHeight);

      ctx.save();
      ctx.globalAlpha = this.view === "side" ? 0.2 : 0.3;
      ctx.strokeStyle = "#b9f3ff";
      ctx.lineWidth = 1;
      for (let i = 0; i < 12; i++) {
        const y = ((i * 92 + game.time * 18 - camera.y * 0.025) % (innerHeight + 120)) - 60;
        ctx.beginPath();
        for (let x = -80; x < innerWidth + 90; x += 40) {
          const wave = Math.sin(x * 0.012 + game.time * 0.8 + i) * 8;
          if (x === -80) ctx.moveTo(x, y + wave);
          else ctx.lineTo(x, y + wave);
        }
        ctx.stroke();
      }
      ctx.restore();

      if (this.view === "side") {
        const surfaceY = innerHeight / 2 - camera.y;
        if (surfaceY > -80 && surfaceY < innerHeight + 80) {
          ctx.save();
          ctx.globalAlpha = 0.78;
          ctx.fillStyle = "rgba(232, 252, 255, 0.32)";
          ctx.fillRect(0, surfaceY - 10, innerWidth, 20);
          ctx.restore();
        }
      }
    }

    drawParticles(ctx, game, camera) {
      ctx.save();
      for (const p of this.particles) {
        const drift = game.time * (12 + p.z * 24);
        let x = (p.x - (camera.x * (0.02 + p.z * 0.03)) - drift) % (innerWidth + 40);
        if (x < -20) x += innerWidth + 40;
        let y = (p.y - camera.y * (0.015 + p.z * 0.02) + Math.sin(game.time + p.x) * 6) % (innerHeight + 40);
        if (y < -20) y += innerHeight + 40;
        ctx.globalAlpha = 0.12 + p.z * 0.28;
        ctx.fillStyle = "#e9fbff";
        ctx.beginPath();
        ctx.arc(x, y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawCreatures(ctx, game, camera) {
      const all = [...game.school, ...game.fish, ...game.rivals, ...game.orcas];
      all.sort((a, b) => a.length - b.length);
      for (const creature of all) {
        const p = this.worldToScreen(creature, camera);
        if (p.x < -240 || p.x > innerWidth + 240 || p.y < -180 || p.y > innerHeight + 180) continue;
        if (creature.kind === "orca") this.drawOrca(ctx, creature, p.x, p.y);
        else if (creature.kind === "rival") this.drawShark(ctx, creature, p.x, p.y, false);
        else this.drawFish(ctx, creature, p.x, p.y);
      }
    }

    drawPlayer(ctx, player, x, y) {
      this.drawShark(ctx, player, x, y, true);
    }

    drawShark(ctx, shark, x, y, isPlayer) {
      const px = shark.length * C.metersToPixels * 1.12;
      const bodyW = px * 0.205;
      const mouth = isPlayer ? shark.mouth : 0;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(shark.angle);
      ctx.scale(1, shark.angle > Math.PI / 2 || shark.angle < -Math.PI / 2 ? -1 : 1);

      const speedMS = shark.speedMS || Math.hypot(shark.vx || 0, shark.vy || 0) / C.metersToPixels;
      const power = Math.max(0, Math.min(1, speedMS / 11.4));
      const beat = Math.sin(shark.tailBeat) * bodyW * (0.17 + power * 0.16);
      const bodyFlex = Math.sin(shark.tailBeat - 0.75) * bodyW * (0.035 + power * 0.04);
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 10;
      const body = ctx.createLinearGradient(-px * 0.44, -bodyW, px * 0.44, bodyW);
      body.addColorStop(0, "#516979");
      body.addColorStop(0.38, "#9fb2bd");
      body.addColorStop(0.58, "#d8e2e5");
      body.addColorStop(1, "#4c6573");

      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(px * 0.47, 0);
      ctx.bezierCurveTo(px * 0.24, -bodyW * 1.05, -px * 0.27, -bodyW * 0.95 + bodyFlex, -px * 0.45, beat);
      ctx.bezierCurveTo(-px * 0.2, bodyW * 0.95 + bodyFlex, px * 0.24, bodyW * 0.78, px * 0.47, 0);
      ctx.fill();

      ctx.fillStyle = "rgba(40, 58, 66, 0.92)";
      ctx.beginPath();
      ctx.moveTo(-px * 0.1, -bodyW * 0.76);
      ctx.lineTo(-px * 0.22, -bodyW * 1.62);
      ctx.lineTo(px * 0.06, -bodyW * 0.58);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-px * 0.42, beat);
      ctx.lineTo(-px * 0.62, -bodyW * 0.72 + beat * 0.4);
      ctx.lineTo(-px * 0.53, 0);
      ctx.lineTo(-px * 0.65, bodyW * 0.72 + beat * 0.4);
      ctx.fill();

      ctx.fillStyle = "rgba(230, 238, 239, 0.9)";
      ctx.beginPath();
      ctx.ellipse(px * 0.1, bodyW * 0.28, px * 0.2, bodyW * 0.35, 0.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#061017";
      ctx.beginPath();
      ctx.arc(px * 0.35, -bodyW * 0.26, Math.max(2, bodyW * 0.08), 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(10, 19, 24, 0.82)";
      ctx.lineWidth = Math.max(2, bodyW * 0.08);
      ctx.beginPath();
      ctx.moveTo(px * 0.38, bodyW * 0.14);
      ctx.quadraticCurveTo(px * 0.49, bodyW * (0.17 + mouth * 0.18), px * 0.55, bodyW * (0.02 + mouth * 0.12));
      ctx.stroke();

      if (mouth > 0.08) {
        ctx.fillStyle = "rgba(4, 5, 6, 0.86)";
        ctx.beginPath();
        ctx.ellipse(px * 0.49, bodyW * 0.11, px * 0.12 * mouth, bodyW * 0.22 * mouth, -0.1, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      if (isPlayer && speedMS > 7.2) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(shark.angle);
        ctx.globalAlpha = Math.min(0.36, Math.max(0, (speedMS - 7.2) / 4.2));
        ctx.strokeStyle = "#d8f7ff";
        ctx.lineWidth = 1.5;
        for (let s = 0; s < 9; s += 1) {
          const off = (s - 4) * bodyW * 0.45;
          ctx.beginPath();
          ctx.moveTo(-px * (0.7 + s * 0.045), off);
          ctx.lineTo(-px * (1.2 + s * 0.06), off + Math.sin(performance.now() * 0.008 + s) * 5);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    drawFish(ctx, fish, x, y) {
      const px = fish.length * C.metersToPixels;
      const bodyW = px * 0.25;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(fish.angle);
      const color = fish.kind === "hunter" ? "#7b9baa" : fish.kind === "big" ? "#607784" : "#a7cad4";
      ctx.fillStyle = color;
      ctx.globalAlpha = fish.kind === "school" ? 0.85 : 0.95;
      ctx.beginPath();
      ctx.ellipse(0, 0, px * 0.5, bodyW, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(40, 62, 72, 0.9)";
      ctx.beginPath();
      ctx.moveTo(-px * 0.46, 0);
      ctx.lineTo(-px * 0.68, -bodyW * 0.85);
      ctx.lineTo(-px * 0.62, 0);
      ctx.lineTo(-px * 0.68, bodyW * 0.85);
      ctx.fill();
      ctx.fillStyle = "#07151d";
      ctx.beginPath();
      ctx.arc(px * 0.32, -bodyW * 0.2, Math.max(1.5, bodyW * 0.08), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawOrca(ctx, orca, x, y) {
      const px = orca.length * C.metersToPixels;
      const bodyW = px * 0.22;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(orca.angle);
      ctx.shadowColor = "rgba(0,0,0,0.55)";
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 14;
      ctx.fillStyle = "#10191f";
      ctx.beginPath();
      ctx.ellipse(0, 0, px * 0.52, bodyW, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f2f6f6";
      ctx.beginPath();
      ctx.ellipse(px * 0.12, bodyW * 0.42, px * 0.18, bodyW * 0.32, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f7fbfb";
      ctx.beginPath();
      ctx.ellipse(px * 0.26, -bodyW * 0.28, px * 0.1, bodyW * 0.18, -0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0b1116";
      ctx.beginPath();
      ctx.moveTo(-px * 0.05, -bodyW * 0.85);
      ctx.lineTo(-px * 0.18, -bodyW * 2.0);
      ctx.lineTo(px * 0.1, -bodyW * 0.7);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-px * 0.48, 0);
      ctx.lineTo(-px * 0.68, -bodyW * 0.8);
      ctx.lineTo(-px * 0.6, 0);
      ctx.lineTo(-px * 0.7, bodyW * 0.8);
      ctx.fill();
      ctx.restore();
    }

    drawBiteArc(ctx, player) {
      if (player.mouth < 0.1) return;
      const reach = (player.length + C.player.biteReachMeters) * C.metersToPixels * 0.5;
      ctx.save();
      ctx.translate(innerWidth / 2, innerHeight / 2);
      ctx.rotate(player.angle);
      ctx.globalAlpha = 0.1 + player.mouth * 0.14;
      ctx.fillStyle = "#e8fbff";
      ctx.beginPath();
      ctx.moveTo(player.length * C.metersToPixels * 0.34, 0);
      ctx.arc(player.length * C.metersToPixels * 0.34, 0, reach * 0.36, -C.player.biteArc, C.player.biteArc);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    drawDeath(ctx) {
      ctx.save();
      ctx.fillStyle = "rgba(1, 5, 8, 0.62)";
      ctx.fillRect(0, 0, innerWidth, innerHeight);
      ctx.fillStyle = "#f4fbff";
      ctx.textAlign = "center";
      ctx.font = "700 42px Arial";
      ctx.fillText("Restart", innerWidth / 2, innerHeight / 2 - 10);
      ctx.font = "16px Arial";
      ctx.fillText("Refresh the page to enter the water again", innerWidth / 2, innerHeight / 2 + 28);
      ctx.restore();
    }
  }

  window.Renderer = Renderer;
})();
