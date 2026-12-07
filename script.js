const firebaseConfig = {
  apiKey: "AIzaSyAOqsclFbwauR4XyadH1TNJys149Mx7tHI",
  authDomain: "lesorub-e022b.firebaseapp.com",
  databaseURL: "https://lesorub-e022b-default-rtdb.firebaseio.com",
  projectId: "lesorub-e022b",
  storageBucket: "lesorub-e022b.appspot.com",
  messagingSenderId: "634001284128",
  appId: "1:634001284128:web:3002d6d0bc1338ff1c7045"
};

firebase.initializeApp(firebaseConfig);
const database = firebase.database();

let currentUserId = null;
let authGeneration = 0;
let gameReady = false;
let lastCloudUpdatedAt = 0;
let clickCount = 0;
let clicksRequired = getRandomClicks();
let wood = readNumber('wood', 0);
let workers = readNumber('workers', 0);
let prestigeBonus = readNumber('prestigeBonus', 0);
let playedTime = readNumber('playedTime', 0);
let unlockedAchievements = readAchievements();
let lastVisit = readNumber('lastVisit', Date.now());
let saveQueue = Promise.resolve();

const prestigeDisplay = document.getElementById('prestigeDisplay');
const woodEl = document.getElementById('wood');
const workersEl = document.getElementById('workers');
const woodPerSecondEl = document.getElementById('woodPerSecond');
const chopBtn = document.getElementById('chopBtn');
const buyWorkerBtn = document.getElementById('buyWorker');
const resetGameBtn = document.getElementById('resetGame');
const achievementsModal = document.getElementById('achievementsModal');
const closeAchievements = document.getElementById('closeAchievements');
const music = document.getElementById('bg-music');
const musicButton = document.getElementById('toggle-music');

const achievements = [
  { id: 'firstClick', name: 'Первый удар', condition: () => wood >= 1 },
  { id: 'tenWood', name: '10 дерева!', condition: () => wood >= 10 },
  { id: 'firstWorker', name: 'Первый рабочий', condition: () => workers >= 1 },
  { id: 'prestige1', name: 'Первый престиж', condition: () => prestigeBonus >= 1 },
  { id: 'wood100', name: '100 дерева', condition: () => wood >= 100 },
  { id: 'wood500', name: '500 дерева', condition: () => wood >= 500 },
  { id: 'wood1k', name: '1000 дерева', condition: () => wood >= 1000 },
  { id: 'wood10k', name: '10 000 дерева', condition: () => wood >= 10000 },
  { id: 'wood100k', name: '100 000 дерева', condition: () => wood >= 100000 },
  { id: 'worker5', name: '5 рабочих', condition: () => workers >= 5 },
  { id: 'worker10', name: '10 рабочих', condition: () => workers >= 10 },
  { id: 'worker50', name: '50 рабочих', condition: () => workers >= 50 },
  { id: 'worker100', name: '100 рабочих', condition: () => workers >= 100 },
  { id: 'worker500', name: '500 рабочих', condition: () => workers >= 500 },
  { id: 'prestige5', name: '5 престижей', condition: () => prestigeBonus >= 5 },
  { id: 'prestige10', name: '10 престижей', condition: () => prestigeBonus >= 10 },
  { id: 'prestige50', name: '50 престижей', condition: () => prestigeBonus >= 50 },
  { id: 'prestige100', name: '100 престижей', condition: () => prestigeBonus >= 100 },
  { id: 'woodPerSecond10', name: '10 дерева в сек', condition: () => workers * (1 + prestigeBonus) >= 10 },
  { id: 'woodPerSecond100', name: '100 дерева в сек', condition: () => workers * (1 + prestigeBonus) >= 100 },
  { id: 'woodPerSecond500', name: '500 дерева в сек', condition: () => workers * (1 + prestigeBonus) >= 500 },
  { id: 'clickNothing', name: 'Ничего не произошло', condition: () => wood === 0 && workers === 0 && prestigeBonus === 0 },
  { id: 'overkill', name: 'Больше чем нужно', condition: () => wood >= 1000000 },
  { id: 'lazy', name: 'Пусть другие работают', condition: () => workers >= 100 && wood === 0 }
];

window.gameStats = {
  workersHired: 0,
  timePlayed: 0,
  treesCut: 0,
  coinsCollected: 0
};

function readNumber(key, fallback) {
  const savedValue = localStorage.getItem(key);
  if (savedValue === null || savedValue.trim() === '') return fallback;
  const value = Number(savedValue);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

function readAchievements() {
  try {
    const saved = JSON.parse(localStorage.getItem('achievements') || '[]');
    return Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : [];
  } catch (error) {
    console.error('Не удалось прочитать локальные достижения:', error);
    return [];
  }
}

function getRandomClicks() {
  return Math.floor(Math.random() * 5) + 3;
}

function getRandomWoodReward() {
  return Math.floor(Math.random() * 11) + 5;
}

function getProgressData(updatedAt) {
  return {
    wood,
    workers,
    prestigeBonus,
    playedTime,
    unlockedAchievements,
    nickname: localStorage.getItem('nickname') || '',
    lastVisit,
    updatedAt
  };
}

function storeLocalProgress() {
  localStorage.setItem('wood', String(wood));
  localStorage.setItem('workers', String(workers));
  localStorage.setItem('prestigeBonus', String(prestigeBonus));
  localStorage.setItem('playedTime', String(playedTime));
  localStorage.setItem('achievements', JSON.stringify(unlockedAchievements));
  localStorage.setItem('lastVisit', String(lastVisit));
  if (currentUserId) localStorage.setItem('saveOwnerUid', currentUserId);
}

function readProgressBackup(uid) {
  const backup = localStorage.getItem(`legacySaveBackup:${uid}`);
  if (!backup) return null;

  try {
    const data = JSON.parse(backup);
    return data && typeof data === 'object' ? data : null;
  } catch (error) {
    console.error(`Не удалось прочитать резервную копию прогресса ${uid}:`, error);
    return null;
  }
}

function applyProgress(data) {
  if (Number.isFinite(Number(data.wood)) && Number(data.wood) >= 0) wood = Number(data.wood);
  if (Number.isFinite(Number(data.workers)) && Number(data.workers) >= 0) workers = Number(data.workers);
  if (Number.isFinite(Number(data.prestigeBonus)) && Number(data.prestigeBonus) >= 0) {
    prestigeBonus = Number(data.prestigeBonus);
  }
  if (Number.isFinite(Number(data.playedTime)) && Number(data.playedTime) >= 0) {
    playedTime = Number(data.playedTime);
  }
  if (Array.isArray(data.unlockedAchievements)) {
    unlockedAchievements = data.unlockedAchievements.filter(id => typeof id === 'string');
  }
  if (typeof data.nickname === 'string') {
    if (data.nickname) localStorage.setItem('nickname', data.nickname);
    else localStorage.removeItem('nickname');
  }
  if (Number.isFinite(Number(data.lastVisit)) && Number(data.lastVisit) >= 0) {
    lastVisit = Number(data.lastVisit);
  }
  if (Number.isFinite(Number(data.updatedAt)) && Number(data.updatedAt) >= 0) {
    lastCloudUpdatedAt = Number(data.updatedAt);
  }
  updateDisplay();
}

function saveProgress() {
  if (!currentUserId || !gameReady) return Promise.resolve();

  const updatedAt = Math.max(Date.now(), lastCloudUpdatedAt + 1);
  lastVisit = updatedAt;
  storeLocalProgress();
  const data = getProgressData(updatedAt);
  const userRef = database.ref(`users/${currentUserId}`);

  saveQueue = saveQueue
    .catch(error => {
      console.error('Предыдущая запись прогресса завершилась ошибкой:', error);
    })
    .then(() => userRef.transaction(currentData => {
      if (currentData && Number(currentData.updatedAt) > lastCloudUpdatedAt) return;
      return Object.assign({}, currentData || {}, data);
    }))
    .then(result => {
      if (result.committed) {
        lastCloudUpdatedAt = data.updatedAt;
      } else if (result.snapshot.exists()) {
        applyProgress(result.snapshot.val());
        storeLocalProgress();
      }
    })
    .catch(error => {
      console.error('Ошибка при сохранении прогресса в Firebase:', error);
      showNotification('Не удалось сохранить прогресс в облаке. Локальная копия сохранена.', 'error');
    });

  return saveQueue;
}

async function loadProgress(uid, generation) {
  let localProgress = getProgressData(lastVisit);
  const previousOwner = localStorage.getItem('saveOwnerUid');

  if (previousOwner && previousOwner !== uid) {
    if (!localStorage.getItem(`legacySaveBackup:${previousOwner}`)) {
      localStorage.setItem(`legacySaveBackup:${previousOwner}`, JSON.stringify(localProgress));
    }
    localProgress = readProgressBackup(uid) || {
      wood: 0,
      workers: 0,
      prestigeBonus: 0,
      playedTime: 0,
      unlockedAchievements: [],
      lastVisit: Date.now()
    };
    applyProgress(localProgress);
  } else if (!previousOwner) {
    localProgress = readProgressBackup(uid) || localProgress;
    applyProgress(localProgress);
  }

  try {
    const snapshot = await database.ref(`users/${uid}`).once('value');
    if (generation !== authGeneration || currentUserId !== uid) return;
    if (snapshot.exists()) {
      const cloudProgress = snapshot.val();
      if (previousOwner && previousOwner !== uid && typeof cloudProgress.nickname !== 'string') {
        localStorage.removeItem('nickname');
      }
      applyProgress(cloudProgress);
    } else {
      const hasLocalProgress = wood > 0 || workers > 0 || prestigeBonus > 0 ||
        playedTime > 0 || unlockedAchievements.length > 0;
      if (hasLocalProgress && !localStorage.getItem(`legacySaveBackup:${uid}`)) {
        localStorage.setItem(`legacySaveBackup:${uid}`, JSON.stringify(localProgress));
      }
    }

    calculateOfflineWood();
    gameReady = true;
    storeLocalProgress();
    updateDisplay();
    checkAchievements();
    await saveProgress();
  } catch (error) {
    if (generation !== authGeneration || currentUserId !== uid) return;
    console.error('Ошибка при загрузке прогресса из Firebase:', error);
    applyProgress(localProgress);
    calculateOfflineWood();
    gameReady = true;
    storeLocalProgress();
    updateDisplay();
    checkAchievements();
    showNotification('Облако недоступно. Игра продолжит работу с локальным сохранением.', 'error');
  }
}

function updateDisplay() {
  woodEl.textContent = Math.floor(wood).toLocaleString();
  workersEl.textContent = Math.floor(workers).toLocaleString();
  woodPerSecondEl.textContent = (workers * (1 + prestigeBonus)).toLocaleString();
  prestigeDisplay.textContent = `⭐ Престиж: ${prestigeBonus}`;
  storeLocalProgress();
}

function checkAchievements() {
  let changed = false;

  achievements.forEach(achievement => {
    if (!unlockedAchievements.includes(achievement.id) && achievement.condition()) {
      unlockedAchievements.push(achievement.id);
      changed = true;
      vementPopup(`🏆 Достижение разблокировано: ${achievement.name}`);
    }
  });

  if (changed) {
    storeLocalProgress();
    if (gameReady) saveProgress();
  }
}

function vementPopup(message) {
  const popup = document.getElementById('achievementPopup');
  const msg = document.getElementById('achievementMessage');
  msg.textContent = message;
  popup.classList.remove('hidden');
  popup.classList.add('show');

  setTimeout(() => {
    popup.classList.remove('show');
    setTimeout(() => popup.classList.add('hidden'), 400);
  }, 3000);
}

function showOfflineNotification(message) {
  vementPopup(message);
}

function showAchievements() {
  const list = document.getElementById('achievementsList');
  list.replaceChildren();
  achievements.forEach(achievement => {
    const item = document.createElement('li');
    item.textContent = `${achievement.name} ${unlockedAchievements.includes(achievement.id) ? '✅' : '❌'}`;
    list.appendChild(item);
  });
  achievementsModal.classList.remove('hidden');
  achievementsModal.classList.add('show');
}

function calculateOfflineWood() {
  const now = Date.now();
  const elapsedMilliseconds = Math.max(0, now - lastVisit);
  const secondsElapsed = Math.floor(elapsedMilliseconds / 1000);
  const accumulatedWood = workers * (1 + prestigeBonus) * secondsElapsed;

  if (Number.isFinite(accumulatedWood) && accumulatedWood > 0) {
    wood += accumulatedWood;
    showOfflineNotification(`Пока вас не было, вы накопили ${accumulatedWood.toLocaleString()} дерева!`);
  }

  lastVisit = now;
  storeLocalProgress();
}

function showNotification(message, type = 'info') {
  const notification = document.getElementById('notification');
  notification.textContent = message;
  notification.className = '';
  notification.classList.add(type, 'show');

  clearTimeout(notification.hideTimeout);
  notification.hideTimeout = setTimeout(() => {
    notification.classList.remove('show');
  }, 3000);
}

buyWorkerBtn.addEventListener('click', () => {
  if (!gameReady) return;
  const workerPrice = 10;
  if (wood < workerPrice) {
    showNotification('Недостаточно дерева для найма рабочего.', 'error');
    return;
  }

  wood -= workerPrice;
  workers++;
  window.gameStats.workersHired++;
  updateDisplay();
  checkAchievements();
  saveProgress();
});

resetGameBtn.addEventListener('click', () => {
  if (!gameReady) return;
  if (wood < 10000) {
    vementPopup('Для престижа нужно хотя бы 10000 дерева.');
    return;
  }

  wood = 0;
  workers = 0;
  prestigeBonus++;
  updateDisplay();
  checkAchievements();
  vementPopup(`🔁 Престиж! Новый бонус: +${prestigeBonus}`);
  saveProgress();
});

closeAchievements.addEventListener('click', () => {
  achievementsModal.classList.remove('show');
  achievementsModal.classList.add('hidden');
});

chopBtn.addEventListener('click', () => {
  if (!gameReady) return;
  clickCount++;

  if (clickCount >= clicksRequired) {
    const reward = getRandomWoodReward();
    wood += reward;
    clickCount = 0;
    clicksRequired = getRandomClicks();
    window.gameStats.treesCut++;
    window.gameStats.coinsCollected += reward;
    vementPopup(`🌲 Вы срубили дерево и получили ${reward} дерева!`);
    updateDisplay();
    checkAchievements();
    saveProgress();
  } else {
    vementPopup(`🪓 Удар по дереву (${clickCount}/${clicksRequired})`);
  }
});

document.getElementById('settingsBtn').addEventListener('click', () => {
  window.location.href = 'settings.html';
});

music.volume = readNumber('musicVolume', 50) / 100;
if (localStorage.getItem('musicEnabled') === 'true') {
  music.play().catch(error => {
    console.error('Не удалось автоматически запустить музыку:', error);
  });
}
musicButton.addEventListener('click', () => {
  if (music.paused) {
    music.play().then(() => {
      localStorage.setItem('musicEnabled', 'true');
      musicButton.textContent = '🔊';
    }).catch(error => {
      console.error('Не удалось запустить музыку:', error);
      showNotification('Не удалось запустить музыку. Нажмите кнопку ещё раз.', 'error');
    });
  } else {
    music.pause();
    localStorage.setItem('musicEnabled', 'false');
    musicButton.textContent = '🔇';
  }
});

firebase.auth().onAuthStateChanged(user => {
  authGeneration++;
  gameReady = false;
  if (user) {
    currentUserId = user.uid;
    loadProgress(user.uid, authGeneration);
  } else {
    currentUserId = null;
    window.location.href = 'login.html';
  }
});

setInterval(() => {
  if (!gameReady) return;
  const production = workers * (1 + prestigeBonus);
  if (production > 0) {
    wood += production;
    updateDisplay();
    checkAchievements();
  }
  playedTime += 1000;
  window.gameStats.timePlayed++;
  localStorage.setItem('playedTime', String(playedTime));
}, 1000);

setInterval(saveProgress, 30000);
window.addEventListener('beforeunload', saveProgress);
window.addEventListener('pagehide', saveProgress);

document.body.classList.remove('graphics-low', 'graphics-medium', 'graphics-high');
const savedGraphics = localStorage.getItem('graphicsQuality');
document.body.classList.add(`graphics-${['low', 'medium', 'high'].includes(savedGraphics) ? savedGraphics : 'high'}`);
