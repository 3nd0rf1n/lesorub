const allAchievements = [
  { id: 'firstClick', name: 'Перший удар' },
  { id: 'tenWood', name: '10 одиниць деревини' },
  { id: 'firstWorker', name: 'Перший працівник' },
  { id: 'prestige1', name: 'Перший престиж' },
  { id: 'wood100', name: '100 одиниць деревини' },
  { id: 'wood500', name: '500 одиниць деревини' },
  { id: 'wood1k', name: '1 000 одиниць деревини' },
  { id: 'wood10k', name: '10 000 одиниць деревини' },
  { id: 'wood100k', name: '100 000 одиниць деревини' },
  { id: 'worker5', name: '5 працівників' },
  { id: 'worker10', name: '10 працівників' },
  { id: 'worker50', name: '50 працівників' },
  { id: 'worker100', name: '100 працівників' },
  { id: 'worker500', name: '500 працівників' },
  { id: 'prestige5', name: '5 престижів' },
  { id: 'prestige10', name: '10 престижів' },
  { id: 'prestige50', name: '50 престижів' },
  { id: 'prestige100', name: '100 престижів' },
  { id: 'woodPerSecond10', name: '10 деревини за секунду' },
  { id: 'woodPerSecond100', name: '100 деревини за секунду' },
  { id: 'woodPerSecond500', name: '500 деревини за секунду' },
  { id: 'clickNothing', name: 'Тиша в лісі' },
  { id: 'overkill', name: 'Понад мільйон деревини' },
  { id: 'lazy', name: 'Нехай працює команда' }
];

function readUnlockedAchievements() {
  try {
    const stored = JSON.parse(localStorage.getItem('achievements') || '[]');
    return Array.isArray(stored) ? stored : [];
  } catch (error) {
    console.error('Не вдалося прочитати досягнення:', error);
    return [];
  }
}

function applyGraphicsQuality() {
  const quality = localStorage.getItem('graphicsQuality');
  document.body.dataset.graphics = ['low', 'medium', 'high'].includes(quality) ? quality : 'medium';
}

function renderAchievements() {
  const list = document.getElementById('achievementsList');
  const unlocked = readUnlockedAchievements();
  list.replaceChildren();

  allAchievements.forEach(achievement => {
    const item = document.createElement('li');
    const isUnlocked = unlocked.includes(achievement.id);
    item.textContent = `${isUnlocked ? '✓' : '○'} ${achievement.name}`;
    item.setAttribute('aria-label', `${achievement.name}: ${isUnlocked ? 'здобуто' : 'ще не здобуто'}`);
    list.appendChild(item);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  applyGraphicsQuality();
  renderAchievements();
  document.getElementById('closeAchievements').addEventListener('click', () => {
    window.location.href = 'menu.html';
  });
});

window.addEventListener('storage', event => {
  if (event.key === 'graphicsQuality') applyGraphicsQuality();
  if (event.key === 'achievements') renderAchievements();
});
