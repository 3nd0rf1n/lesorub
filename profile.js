function loadProfile() {
  const wood = Math.max(0, Number(localStorage.getItem('wood')) || 0);
  const workers = Math.max(0, Number(localStorage.getItem('workers')) || 0);
  const playedTime = Math.max(0, Number(localStorage.getItem('playedTime')) || 0);
  const avatar = localStorage.getItem('profileAvatar') || '';
  const banner = localStorage.getItem('profileBanner') || '';
  return { wood, workers, playedTime, avatar, banner };
}

function formatPlayedTime(milliseconds) {
  let totalSeconds = Math.floor(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  totalSeconds %= 3600;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function updateProfileUI() {
  const profile = loadProfile();
  document.getElementById('profileWood').textContent = window.lesorubSettings.formatNumber(profile.wood);
  document.getElementById('profileWorkers').textContent = window.lesorubSettings.formatNumber(profile.workers);
  document.getElementById('profilePlayedTime').textContent = formatPlayedTime(profile.playedTime);

  const avatarImg = document.getElementById('avatarImg');
  avatarImg.src = profile.avatar || 'https://via.placeholder.com/150?text=Лісоруб';

  const bannerContainer = document.getElementById('bannerContainer');
  bannerContainer.style.backgroundImage = profile.banner ? `url("${profile.banner}")` : '';
}

function handleImageUpload(inputElement, storageKey) {
  const file = inputElement.files[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    alert('Оберіть файл зображення.');
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    try {
      if (typeof reader.result !== 'string') throw new Error('Файл не вдалося прочитати.');
      localStorage.setItem(storageKey, reader.result);
      updateProfileUI();
    } catch (error) {
      console.error('Не вдалося зберегти зображення профілю:', error);
      alert('Не вдалося зберегти зображення. Спробуй файл меншого розміру.');
    }
  };
  reader.onerror = () => {
    console.error('Не вдалося прочитати файл зображення:', reader.error);
    alert('Не вдалося прочитати файл зображення.');
  };
  reader.readAsDataURL(file);
}

function handleImageRemove(storageKey) {
  localStorage.removeItem(storageKey);
  updateProfileUI();
}

function closeNicknameModal() {
  document.getElementById('nicknameModal').classList.add('hidden');
}

document.addEventListener('DOMContentLoaded', () => {
  const nicknameModal = document.getElementById('nicknameModal');
  const storedNickname = localStorage.getItem('nickname');
  document.getElementById('profileNickname').textContent = storedNickname || 'Не задано';
  if (!storedNickname) nicknameModal.classList.remove('hidden');

  updateProfileUI();

  const avatarInput = document.getElementById('avatarInput');
  const bannerInput = document.getElementById('bannerInput');
  document.getElementById('uploadAvatarBtn').addEventListener('click', () => avatarInput.click());
  document.getElementById('removeAvatarBtn').addEventListener('click', () => handleImageRemove('profileAvatar'));
  document.getElementById('uploadBannerBtn').addEventListener('click', () => bannerInput.click());
  document.getElementById('removeBannerBtn').addEventListener('click', () => handleImageRemove('profileBanner'));
  avatarInput.addEventListener('change', () => handleImageUpload(avatarInput, 'profileAvatar'));
  bannerInput.addEventListener('change', () => handleImageUpload(bannerInput, 'profileBanner'));

  document.getElementById('saveNicknameBtn').addEventListener('click', () => {
    const input = document.getElementById('nicknameInput');
    const nickname = input.value.trim();
    if (!nickname || nickname.length > 24) {
      alert('Введи псевдонім довжиною від 1 до 24 символів.');
      input.focus();
      return;
    }

    localStorage.setItem('nickname', nickname);
    document.getElementById('profileNickname').textContent = nickname;
    closeNicknameModal();
  });
});

window.addEventListener('storage', event => {
  if (['wood', 'workers', 'playedTime', 'nickname', 'profileAvatar', 'profileBanner'].includes(event.key)) {
    updateProfileUI();
    document.getElementById('profileNickname').textContent = localStorage.getItem('nickname') || 'Не задано';
  }
});
