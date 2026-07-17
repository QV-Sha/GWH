(function () {
  window.CONFIG = {
    metersToPixels: 34,
    mphPerMeterSecond: 2.2369362921,
    player: {
      startLength: 3.048,
      maxLength: 6.1,
      startCruise: 3.22,
      maxCruise: 3.65,
      startBurst: 11.4,
      maxBurst: 6.7,
      fullBurstDistance: 110,
      emptyRechargeDelay: 5,
      baseAccelTime: 1.35,
      largeAccelTime: 1.0,
      biteArc: 0.34,
      biteReachMeters: 0.44,
      maxHealth: 5,
      regenSeconds: 7.1,
      growthToMax: 52
    },
    ecosystem: {
      enterChancePerSecond: 0.05,
      leaveChancePerSecond: 0.05,
      targetFish: 20,
      maxFish: 34,
      biggerThanStartChance: 0.35,
      sharkWithinBigChance: 0.05
    },
    orca: {
      enabled: true,
      spawnDelayMin: 5,
      spawnDelayMax: 10,
      spawnChancePerSecond: 1 / 40,
      speedMultiplier: 1.25,
      leaveChancePerSecond: 0.1
    }
  };
})();
