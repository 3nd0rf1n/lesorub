const firebaseConfig = {
  apiKey: 'AIzaSyAOqsclFbwauR4XyadH1TNJys149Mx7tHI',
  authDomain: 'lesorub-e022b.firebaseapp.com',
  databaseURL: 'https://lesorub-e022b-default-rtdb.firebaseio.com',
  projectId: 'lesorub-e022b',
  storageBucket: 'lesorub-e022b.appspot.com',
  messagingSenderId: '634001284128',
  appId: '1:634001284128:web:3002d6d0bc1338ff1c7045'
};

const economy = window.lesorubEconomy;
const upgrades = economy.upgrades;
let database = null;
let currentUser = null;
let profileReady = false;
let profileExists = false;
let profileLoadFailed = false;
let cloudWood = 0;
let currentUpgrades = economy.normalizeUpgrades(null);
let authGeneration = 0;
let purchaseInProgress = false;
let pendingNicknamePrice = null;

function parseLocalProgress() {
  const savedWood = Number(localStorage.getItem('wood'));
  let savedUpgrades = null;
  try {
    savedUpgrades = JSON.parse(localStorage.getItem('upgrades') || 'null');
  } catch (error) {
    console.error('Не вдалося прочитати локальні покращення:', error);
  }
  return {
    wood: Number.isFinite(savedWood) && savedWood >= 0 ? savedWood : 0,
    workers: Math.max(0, Number(localStorage.getItem('workers')) || 0),
    prestigeBonus: Math.max(0, Number(localStorage.getItem('prestigeBonus')) || 0),
    playedTime: Math.max(0, Number(localStorage.getItem('playedTime')) || 0),
    unlockedAchievements: safeParseAchievements(),
    nickname: localStorage.getItem('nickname') || '',
    lastVisit: Math.max(0, Number(localStorage.getItem('lastVisit')) || 0),
    upgrades: economy.normalizeUpgrades(savedUpgrades)
  };
}

function safeParseAchievements() {
  try {
    const saved = JSON.parse(localStorage.getItem('achievements') || '[]');
    return Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : [];
  } catch (error) {
    console.error('Не вдалося прочитати локальні досягнення:', error);
    return [];
  }
}

function preservePreviousLocalSave(uid) {
  const previousOwner = localStorage.getItem('saveOwnerUid');
  const backupUid = previousOwner && previousOwner !== uid ? previousOwner : !previousOwner ? uid : null;
  if (!backupUid || localStorage.getItem(`legacySaveBackup:${backupUid}`)) return;

  const localProgress = parseLocalProgress();
  const hasProgress = localProgress.wood > 0 || localProgress.workers > 0 ||
    localProgress.prestigeBonus > 0 || localProgress.playedTime > 0 ||
    localProgress.unlockedAchievements.length > 0 || localProgress.nickname ||
    localProgress.upgrades.axeLevel > 0 || localProgress.upgrades.workforceLevel > 0;
  if (hasProgress) {
    localStorage.setItem(`legacySaveBackup:${backupUid}`, JSON.stringify(localProgress));
  }
}

function cacheCloudProfile(uid, data) {
  preservePreviousLocalSave(uid);
  const wood = Number(data.wood);
  cloudWood = Number.isFinite(wood) && wood >= 0 ? wood : 0;
  const cloudNickname = typeof data.nickname === 'string' ? data.nickname : '';
  currentUpgrades = economy.normalizeUpgrades(data.upgrades);
  localStorage.setItem('wood', String(cloudWood));
  localStorage.setItem('upgrades', JSON.stringify(currentUpgrades));
  if (cloudNickname) localStorage.setItem('nickname', cloudNickname);
  else localStorage.removeItem('nickname');

  if (localStorage.getItem('saveOwnerUid') === uid) {
    localStorage.setItem('saveOwnerUid', uid);
  }
}

function renderShop() {
  const balanceElement = document.getElementById('profileWood');
  balanceElement.textContent = profileExists && profileReady
    ? window.lesorubSettings.formatNumber(cloudWood)
    : '—';

  Object.entries(upgrades).forEach(([id, upgrade]) => {
    const level = currentUpgrades[upgrade.field];
    const price = economy.getUpgradePrice(id, level);
    const levelElement = document.getElementById(`${id}Level`);
    const priceElement = document.getElementById(`${id}Price`);
    const statusElement = document.getElementById(`${id}Status`);
    const button = document.querySelector(`[data-upgrade="${id}"]`);
    const isMaxLevel = price === null;

    levelElement.textContent = String(level);
    priceElement.textContent = isMaxLevel ? '—' : window.lesorubSettings.formatNumber(price);
    if (isMaxLevel) statusElement.textContent = 'Максимальний рівень придбано.';
    else if (!currentUser) statusElement.textContent = 'Увійди в акаунт, щоб купувати покращення.';
    else if (profileLoadFailed) statusElement.textContent = 'Не вдалося завантажити профіль. Перевір з’єднання.';
    else if (!profileReady) statusElement.textContent = 'Перевіряємо хмарний профіль…';
    else if (!profileExists) statusElement.textContent = 'Спочатку відкрий гру, щоб створити збереження.';
    else if (cloudWood < price) statusElement.textContent = 'Поки що не вистачає деревини.';
    else statusElement.textContent = `Бонус після покупки: ${getUpgradeBonus(id, level)}.`;

    button.disabled = purchaseInProgress || isMaxLevel || !currentUser ||
      !profileReady || !profileExists || cloudWood < price;
  });

  const nicknameButton = document.getElementById('changeNicknameBtn');
  const nicknameStatus = document.getElementById('nicknameStatus');
  nicknameButton.disabled = purchaseInProgress || !currentUser || !profileReady ||
    !profileExists || cloudWood < 200;
  if (!currentUser) nicknameStatus.textContent = 'Увійди в акаунт, щоб змінити псевдонім.';
  else if (profileLoadFailed) nicknameStatus.textContent = 'Не вдалося завантажити профіль. Перевір з’єднання.';
  else if (!profileReady) nicknameStatus.textContent = 'Перевіряємо хмарний профіль…';
  else if (!profileExists) nicknameStatus.textContent = 'Спочатку відкрий гру, щоб створити збереження.';
  else if (cloudWood < 200) nicknameStatus.textContent = 'Потрібно ще деревини.';
  else nicknameStatus.textContent = 'Доступно для покупки.';
}

function getUpgradeBonus(id, level) {
  const upgrade = upgrades[id];
  const nextMultiplier = 1 + (level + 1) * upgrade.effectPerLevel;
  return id === 'axe'
    ? `+${Math.round((nextMultiplier - 1) * 100)}% до деревини за дерево`
    : `+${Math.round((nextMultiplier - 1) * 100)}% до виробництва працівників`;
}

function showToast(message, type = 'default') {
  if (type !== 'error' && !window.lesorubSettings.get('notificationsEnabled')) return;
  const toastContainer = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  if (type === 'success') toast.style.backgroundColor = '#376c4c';
  if (type === 'error') toast.style.backgroundColor = '#a63c32';
  if (type === 'info') toast.style.backgroundColor = '#28513d';
  toastContainer.appendChild(toast);
  window.setTimeout(() => toast.remove(), 3000);
}

function updateProfileUI() {
  renderShop();
}

function setCloudSnapshot(data) {
  if (data) {
    cloudWood = Number.isFinite(Number(data.wood)) && Number(data.wood) >= 0
      ? Number(data.wood)
      : 0;
    currentUpgrades = economy.normalizeUpgrades(data.upgrades);
  }
  updateProfileUI();
}

async function purchaseUpgrade(id) {
  const upgrade = upgrades[id];
  if (!upgrade || purchaseInProgress || !currentUser || !profileReady || !profileExists) return;
  const expectedLevel = currentUpgrades[upgrade.field];
  const expectedPrice = economy.getUpgradePrice(id, expectedLevel);
  if (expectedPrice === null || cloudWood < expectedPrice) return;

  const description = id === 'axe'
    ? 'покращення сокири'
    : 'навчання працівників';
  if (window.lesorubSettings.get('confirmPurchases') &&
      !window.confirm(`Придбати ${description} за ${window.lesorubSettings.formatNumber(expectedPrice)} деревини?`)) {
    return;
  }

  purchaseInProgress = true;
  renderShop();
  const purchaseUser = currentUser;
  const userRef = database.ref(`users/${purchaseUser.uid}`);
  try {
    const result = await userRef.transaction(data => {
      if (!data) return;
      const balance = Number(data.wood);
      if (!Number.isFinite(balance) || balance < 0) return;
      const latestUpgrades = economy.normalizeUpgrades(data.upgrades);
      const level = latestUpgrades[upgrade.field];
      const price = economy.getUpgradePrice(id, level);
      if (price === null || price !== expectedPrice || balance < price) return;
      const previousUpdatedAt = Number(data.updatedAt);
      const updatedAt = Math.max(Date.now(), Number.isFinite(previousUpdatedAt) ? previousUpdatedAt + 1 : 0);
      latestUpgrades[upgrade.field] = level + 1;
      return Object.assign({}, data, {
        wood: balance - price,
        upgrades: latestUpgrades,
        updatedAt
      });
    });

    if (!currentUser || currentUser.uid !== purchaseUser.uid) return;
    if (!result.committed) {
      const latestData = result.snapshot.val();
      if (latestData) {
        setCloudSnapshot(latestData);
        cacheCloudProfile(purchaseUser.uid, latestData);
      }
      showToast('Покупку не завершено: баланс або рівень оновився. Перевір ціну й спробуй ще раз.', 'error');
      return;
    }

    const updatedProfile = result.snapshot.val();
    setCloudSnapshot(updatedProfile);
    cacheCloudProfile(purchaseUser.uid, updatedProfile);
    window.lesorubSettings.playSoundEffect('purchase');
    showToast('Покращення придбано й збережено.', 'success');
  } catch (error) {
    console.error('Не вдалося придбати покращення:', error);
    showToast('Покупку не завершено. Баланс не змінено.', 'error');
  } finally {
    purchaseInProgress = false;
    updateProfileUI();
  }
}

function openChangeNicknameModal() {
  document.getElementById('changeNicknameModal').classList.remove('hidden');
  document.getElementById('newNicknameInput').focus();
}

function closeChangeNicknameModal() {
  document.getElementById('changeNicknameModal').classList.add('hidden');
  pendingNicknamePrice = null;
}

async function saveNewNickname() {
  const input = document.getElementById('newNicknameInput');
  const newNickname = input.value.trim();
  if (purchaseInProgress) return;
  if (!newNickname || newNickname.length > 24) {
    showToast('Введи псевдонім довжиною від 1 до 24 символів.', 'info');
    input.focus();
    return;
  }
  if (pendingNicknamePrice === null || !currentUser || !database || !profileExists) {
    closeChangeNicknameModal();
    showToast('Профіль ще не готовий. Покупку не виконано.', 'error');
    return;
  }
  if (window.lesorubSettings.get('confirmPurchases') &&
      !window.confirm(`Змінити псевдонім за ${pendingNicknamePrice} деревини?`)) {
    return;
  }

  purchaseInProgress = true;
  renderShop();
  const saveButton = document.getElementById('saveNewNicknameBtn');
  const cancelButton = document.getElementById('cancelChangeNicknameBtn');
  const purchasePrice = pendingNicknamePrice;
  saveButton.disabled = true;
  cancelButton.disabled = true;
  const purchaseUser = currentUser;
  try {
    const result = await database.ref(`users/${purchaseUser.uid}`).transaction(data => {
      const balance = Number(data && data.wood);
      if (!data || !Number.isFinite(balance) || balance < purchasePrice) return;
      const previousUpdatedAt = Number(data.updatedAt);
      const updatedAt = Math.max(Date.now(), Number.isFinite(previousUpdatedAt) ? previousUpdatedAt + 1 : 0);
      return Object.assign({}, data, {
        wood: balance - purchasePrice,
        nickname: newNickname,
        updatedAt
      });
    });

    if (!currentUser || currentUser.uid !== purchaseUser.uid) {
      closeChangeNicknameModal();
      return;
    }
    if (!result.committed) {
      const latestData = result.snapshot.val();
      if (latestData) {
        setCloudSnapshot(latestData);
        cacheCloudProfile(purchaseUser.uid, latestData);
      }
      closeChangeNicknameModal();
      showToast('Покупку не завершено. Перевір баланс і спробуй ще раз.', 'error');
      return;
    }

    const updatedProfile = result.snapshot.val();
    setCloudSnapshot(updatedProfile);
    cacheCloudProfile(purchaseUser.uid, updatedProfile);
    closeChangeNicknameModal();
    input.value = '';
    document.getElementById('successModal').classList.remove('hidden');
    window.lesorubSettings.playSoundEffect('purchase');
  } catch (error) {
    console.error('Не вдалося змінити псевдонім:', error);
    showToast('Покупку не завершено. Баланс не змінено.', 'error');
  } finally {
    purchaseInProgress = false;
    saveButton.disabled = false;
    cancelButton.disabled = false;
    updateProfileUI();
  }
}

function initShop() {
  document.querySelectorAll('[data-upgrade]').forEach(button => {
    button.addEventListener('click', () => purchaseUpgrade(button.dataset.upgrade));
  });
  document.getElementById('changeNicknameBtn').addEventListener('click', () => {
    if (!currentUser || !profileReady || !profileExists) return;
    if (cloudWood < 200) {
      document.getElementById('errorModal').classList.remove('hidden');
      return;
    }
    pendingNicknamePrice = 200;
    openChangeNicknameModal();
  });
  document.getElementById('saveNewNicknameBtn').addEventListener('click', saveNewNickname);
  document.getElementById('cancelChangeNicknameBtn').addEventListener('click', () => {
    if (!purchaseInProgress) closeChangeNicknameModal();
  });
  document.getElementById('closeSuccessModalBtn').addEventListener('click', () => {
    document.getElementById('successModal').classList.add('hidden');
  });
  document.getElementById('closeErrorModalBtn').addEventListener('click', () => {
    document.getElementById('errorModal').classList.add('hidden');
  });
}

function createFallingCoins() {
  if (!window.lesorubSettings.get('visualEffects')) return;
  const container = document.getElementById('fallingCoins');
  for (let index = 0; index < 10; index += 1) {
    const coin = document.createElement('div');
    coin.className = 'coin';
    coin.style.animationDuration = `${12 + Math.random() * 5}s`;
    coin.style.animationDelay = `${Math.random() * 6}s`;
    coin.style.left = `${Math.random() * 100}%`;
    coin.style.opacity = String(0.5 + Math.random() * 0.5);
    container.appendChild(coin);
  }
}

function loadCloudProfile(user, generation) {
  database.ref(`users/${user.uid}`).once('value')
    .then(snapshot => {
      if (generation !== authGeneration || !currentUser || currentUser.uid !== user.uid) return;
      profileExists = snapshot.exists();
      if (profileExists) {
        const data = snapshot.val();
        cacheCloudProfile(user.uid, data);
        setCloudSnapshot(data);
      }
      profileReady = true;
      updateProfileUI();
    })
    .catch(error => {
      if (generation !== authGeneration) return;
      console.error('Не вдалося завантажити хмарний профіль крамниці:', error);
      profileLoadFailed = true;
      showToast('Не вдалося перевірити хмарний баланс. Покупки тимчасово недоступні.', 'error');
      updateProfileUI();
    });
}

if (typeof firebase !== 'undefined') {
  firebase.initializeApp(firebaseConfig);
  database = firebase.database();
  firebase.auth().onAuthStateChanged(user => {
    authGeneration += 1;
    currentUser = user;
    profileReady = false;
    profileExists = false;
    profileLoadFailed = false;
    if (user) loadCloudProfile(user, authGeneration);
    else updateProfileUI();
  });
} else {
  console.error('Firebase SDK не завантажено: покупки вимкнено.');
}

window.addEventListener('DOMContentLoaded', () => {
  initShop();
  createFallingCoins();
  updateProfileUI();
});
