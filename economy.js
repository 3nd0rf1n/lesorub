(() => {
  const maxSafePrice = Number.MAX_SAFE_INTEGER;
  const upgrades = {
    axe: {
      field: 'axeLevel',
      name: 'Загартована сокира',
      description: 'Збільшує кількість деревини за кожне зрубане дерево на 25%.',
      basePrice: 100,
      priceMultiplier: 2,
      effectPerLevel: 0.25,
      maxLevel: 5
    },
    workforce: {
      field: 'workforceLevel',
      name: 'Навчання працівників',
      description: 'Збільшує виробництво кожного працівника на 20%.',
      basePrice: 250,
      priceMultiplier: 2,
      effectPerLevel: 0.2,
      maxLevel: 5
    }
  };

  function getWorkerPrice(workerCount) {
    const count = Number(workerCount);
    const workers = Number.isFinite(count) && count >= 0 ? Math.floor(count) : 0;
    const price = Math.ceil(10 * Math.pow(1.15, workers));
    return Number.isSafeInteger(price) ? price : maxSafePrice;
  }

  function getUpgradePrice(upgradeId, level) {
    const upgrade = upgrades[upgradeId];
    if (!upgrade || !Number.isSafeInteger(level) || level < 0 || level >= upgrade.maxLevel) return null;
    const price = Math.ceil(upgrade.basePrice * Math.pow(upgrade.priceMultiplier, level));
    return Number.isSafeInteger(price) ? price : maxSafePrice;
  }

  function normalizeUpgrades(value) {
    const result = {};
    Object.keys(upgrades).forEach(id => {
      const field = upgrades[id].field;
      const level = Number(value && value[field]);
      result[field] = Number.isSafeInteger(level)
        ? Math.max(0, Math.min(level, upgrades[id].maxLevel))
        : 0;
    });
    return result;
  }

  function getClickMultiplier(value) {
    const normalized = normalizeUpgrades(value);
    return 1 + normalized.axeLevel * upgrades.axe.effectPerLevel;
  }

  function getProductionMultiplier(value) {
    const normalized = normalizeUpgrades(value);
    return 1 + normalized.workforceLevel * upgrades.workforce.effectPerLevel;
  }

  window.lesorubEconomy = Object.freeze({
    upgrades: Object.freeze(upgrades),
    getWorkerPrice,
    getUpgradePrice,
    normalizeUpgrades,
    getClickMultiplier,
    getProductionMultiplier
  });
})();
