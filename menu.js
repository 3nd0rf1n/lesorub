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
const auth = firebase.auth();
const announcementId = 'lesorub_2_0_announcement';
const loginBtn = document.getElementById('loginBtn');
const logoutBtn = document.getElementById('logoutBtn');
const welcomeMessage = document.getElementById('welcomeMessage');
const userName = document.getElementById('userName');
const notification = document.getElementById('notification');
const updatePopup = document.getElementById('updatePopup');
let authFlowPending = false;
let announcementShownFor = null;
let notificationTimeout = null;

function showNotification(message, isError) {
  if (!isError && !window.lesorubSettings.get('notificationsEnabled')) return;
  notification.textContent = message;
  notification.hidden = false;
  notification.classList.toggle('error', Boolean(isError));
  notification.classList.add('show');
  clearTimeout(notificationTimeout);
  notificationTimeout = setTimeout(() => {
    notification.classList.remove('show');
    notification.hidden = true;
  }, 3500);
}

function setAuthenticatedUser(user, showAnnouncement = true) {
  const isAuthenticated = Boolean(user);
  loginBtn.hidden = isAuthenticated;
  logoutBtn.hidden = !isAuthenticated;
  welcomeMessage.hidden = !isAuthenticated;
  userName.textContent = user ? (user.displayName || user.email || 'лісорубе') : '';

  if (!user || !showAnnouncement || announcementShownFor === user.uid) return;

  const newAccountKey = `${announcementId}:new-account:${user.uid}`;
  if (localStorage.getItem(newAccountKey) === 'true') {
    localStorage.removeItem(newAccountKey);
    return;
  }

  const acknowledgementKey = `${announcementId}:ack:${user.uid}`;
  if (localStorage.getItem(acknowledgementKey) === 'true') return;

  announcementShownFor = user.uid;
  updatePopup.classList.remove('hidden');
}

function closeAnnouncement(acknowledge) {
  if (acknowledge && auth.currentUser) {
    localStorage.setItem(`${announcementId}:ack:${auth.currentUser.uid}`, 'true');
  }
  updatePopup.classList.add('hidden');
}

loginBtn.addEventListener('click', () => {
  authFlowPending = true;
  const provider = new firebase.auth.GoogleAuthProvider();
  auth.signInWithPopup(provider)
    .then(result => {
      authFlowPending = false;
      const isNewUser = Boolean(result.additionalUserInfo && result.additionalUserInfo.isNewUser);
      if (isNewUser) {
        localStorage.setItem(`${announcementId}:new-account:${result.user.uid}`, 'true');
      }
      setAuthenticatedUser(result.user);
    })
    .catch(error => {
      authFlowPending = false;
      console.error('Помилка входу:', error);
      showNotification(`Не вдалося увійти: ${error.message}`, true);
    });
});

logoutBtn.addEventListener('click', () => {
  auth.signOut().catch(error => {
    console.error('Помилка виходу:', error);
    showNotification(`Не вдалося вийти з акаунта: ${error.message}`, true);
  });
});

document.getElementById('startGameBtn').addEventListener('click', () => {
  if (auth.currentUser) {
    window.location.href = 'menu.html';
  } else {
    showNotification('Спочатку увійдіть в акаунт.', true);
  }
});

document.getElementById('settingsBtn').addEventListener('click', () => {
  window.location.href = 'settings.html?return=loader';
});

document.getElementById('shopBtn').addEventListener('click', () => {
  window.location.href = 'magazine.html';
});

document.getElementById('faqBtn').addEventListener('click', () => {
  window.location.href = 'faq.html';
});

document.getElementById('whatsNewBtn').addEventListener('click', () => {
  updatePopup.classList.remove('hidden');
});

document.getElementById('acknowledgeUpdateBtn').addEventListener('click', () => {
  closeAnnouncement(true);
});

document.getElementById('launchUpdatedForestBtn').addEventListener('click', () => {
  if (!auth.currentUser) {
    closeAnnouncement(false);
    showNotification('Увійдіть в акаунт, щоб розпочати гру.', true);
    return;
  }
  closeAnnouncement(true);
  window.location.href = 'menu.html';
});

updatePopup.addEventListener('click', event => {
  if (event.target === updatePopup) closeAnnouncement(true);
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !updatePopup.classList.contains('hidden')) {
    closeAnnouncement(true);
  }
});

auth.onAuthStateChanged(user => {
  setAuthenticatedUser(user, !authFlowPending);
});

const tips = [
  'Працюй із розумом — і ліс щедро віддячить.',
  'Нові працівники допомагають швидше збирати деревину.',
  'Досягнення зберігають твої важливі перемоги.',
  'Налаштуй звук і графіку у відповідному розділі.',
  'Твій прогрес автоматично зберігається в акаунті.'
];
const tipElement = document.getElementById('tip');
let currentTipIndex = 0;

function showNextTip() {
  tipElement.style.opacity = '0';
  setTimeout(() => {
    currentTipIndex = (currentTipIndex + 1) % tips.length;
    tipElement.textContent = tips[currentTipIndex];
    tipElement.style.opacity = '1';
  }, 180);
}

tipElement.textContent = tips[currentTipIndex];
setInterval(showNextTip, 7000);
