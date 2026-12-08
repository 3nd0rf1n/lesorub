function loadProfile() {
    const savedWood = Number(localStorage.getItem('wood'));
    const wood = Number.isFinite(savedWood) && savedWood >= 0 ? savedWood : 0;
    const nickname = localStorage.getItem('nickname') || 'Не задано';
    return { wood, nickname };
}

const firebaseConfig = {
    apiKey: "AIzaSyAOqsclFbwauR4XyadH1TNJys149Mx7tHI",
    authDomain: "lesorub-e022b.firebaseapp.com",
    databaseURL: "https://lesorub-e022b-default-rtdb.firebaseio.com",
    projectId: "lesorub-e022b",
    storageBucket: "lesorub-e022b.appspot.com",
    messagingSenderId: "634001284128",
    appId: "1:634001284128:web:3002d6d0bc1338ff1c7045"
};

let database = null;
let currentUser = null;
let profileReady = false;
if (typeof firebase !== 'undefined') {
    firebase.initializeApp(firebaseConfig);
    database = firebase.database();
    firebase.auth().onAuthStateChanged(user => {
        currentUser = user;
        profileReady = false;
        if (!user) {
            updateProfileUI();
            return;
        }

        database.ref(`users/${user.uid}`).once('value')
            .then(snapshot => {
                if (!currentUser || currentUser.uid !== user.uid) return;
                if (snapshot.exists()) {
                    const data = snapshot.val();
                    const cloudWood = Number(data.wood);
                    if (Number.isFinite(cloudWood) && cloudWood >= 0) {
                        localStorage.setItem('wood', String(cloudWood));
                    }
                    if (typeof data.nickname === 'string') {
                        if (data.nickname) localStorage.setItem('nickname', data.nickname);
                        else localStorage.removeItem('nickname');
                    }
                    localStorage.setItem('saveOwnerUid', user.uid);
                }
                profileReady = true;
                updateProfileUI();
            })
            .catch(error => {
                console.error('Не вдалося завантажити хмарний профіль крамниці:', error);
                showToast('Не вдалося перевірити баланс у хмарі. Покупки тимчасово недоступні.', 'error');
            });
    });
} else {
    console.error('Firebase SDK не завантажено — покупки недоступні.');
}

let pendingNicknamePrice = null;
let purchaseInProgress = false;

function updateProfileUI() {
    const profileWoodEl = document.getElementById('profileWood');
    const profile = loadProfile();
    profileWoodEl.textContent = profile.wood.toLocaleString('uk-UA');
}

function handleItemPurchase(price, item) {
    const profile = loadProfile();
    if (!currentUser || !profileReady || !database) {
        showToast('Увійди в акаунт і дочекайся завантаження профілю.', 'error');
        return;
    }

    if (!Number.isSafeInteger(price) || price <= 0) {
        showToast('Не вдалося перевірити ціну товару.', 'error');
        return;
    }

    if (profile.wood >= price) {
        if (item === 'changeNickname') {
            pendingNicknamePrice = price;
            openChangeNicknameModal();
            return;
        }

        showToast('Цей товар зараз недоступний.', 'error');
    } else {
        document.getElementById('errorModal').classList.remove('hidden');
    }
}

function openChangeNicknameModal() {
    const modal = document.getElementById('changeNicknameModal');
    modal.classList.remove('hidden');
    document.getElementById('newNicknameInput').focus();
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

    if (pendingNicknamePrice === null || !currentUser || !database) {
        pendingNicknamePrice = null;
        closeChangeNicknameModal();
        showToast('Профіль ще не готовий. Покупку не виконано.', 'error');
        return;
    }

    purchaseInProgress = true;
    const saveButton = document.getElementById('saveNewNicknameBtn');
    saveButton.disabled = true;

    try {
        const price = pendingNicknamePrice;
        const purchaseUser = currentUser;
        const userRef = database.ref(`users/${purchaseUser.uid}`);
        const result = await userRef.transaction(data => {
            const balance = Number(data && data.wood);
            if (!data || !Number.isFinite(balance) || balance < price) return;
            const previousUpdatedAt = Number(data.updatedAt);
            const updatedAt = Math.max(Date.now(), Number.isFinite(previousUpdatedAt) ? previousUpdatedAt + 1 : 0);
            return Object.assign({}, data, {
                wood: balance - price,
                nickname: newNickname,
                updatedAt
            });
        });

        if (!currentUser || currentUser.uid !== purchaseUser.uid) {
            pendingNicknamePrice = null;
            closeChangeNicknameModal();
            return;
        }

        if (!result.committed) {
            const cloudData = result.snapshot.val();
            const cloudWood = Number(cloudData && cloudData.wood);
            if (Number.isFinite(cloudWood) && cloudWood >= 0) {
                localStorage.setItem('wood', String(cloudWood));
                if (typeof cloudData.nickname === 'string') {
                    if (cloudData.nickname) localStorage.setItem('nickname', cloudData.nickname);
                    else localStorage.removeItem('nickname');
                }
            }
            updateProfileUI();
            if (!cloudData) {
                showToast('Хмарний профіль не знайдено. Запусти гру й повтори спробу.', 'error');
            } else if (Number.isFinite(cloudWood) && cloudWood < price) {
                closeChangeNicknameModal();
                document.getElementById('errorModal').classList.remove('hidden');
            } else {
                showToast('Не вдалося завершити покупку. Спробуй ще раз.', 'error');
            }
            return;
        }

        const updatedProfile = result.snapshot.val();
        localStorage.setItem('wood', String(updatedProfile.wood));
        localStorage.setItem('nickname', newNickname);
        localStorage.setItem('saveOwnerUid', purchaseUser.uid);
        pendingNicknamePrice = null;
        updateProfileUI();
        document.getElementById('successModal').classList.remove('hidden');
        closeChangeNicknameModal();
        input.value = '';
    } catch (error) {
        console.error('Не вдалося завершити покупку зміни псевдоніма:', error);
        showToast('Покупку не завершено. Баланс не змінено.', 'error');
    } finally {
        purchaseInProgress = false;
        saveButton.disabled = false;
    }
}

function closeChangeNicknameModal() {
    const modal = document.getElementById('changeNicknameModal');
    modal.classList.add('hidden');
    pendingNicknamePrice = null;
}


function initShop() {
    const buyButtons = document.querySelectorAll('.buy-btn');

    buyButtons.forEach(button => {
        const priceEl = button.closest('[data-price]');
        const price = parseInt(priceEl?.dataset.price);
        const item = button.id === 'changeNicknameBtn' ? 'changeNickname' : '';

        button.addEventListener('click', function() {
            handleItemPurchase(price, item);
        });
    });

    document.getElementById('saveNewNicknameBtn').addEventListener('click', saveNewNickname);
    document.getElementById('cancelChangeNicknameBtn').addEventListener('click', closeChangeNicknameModal);
    document.getElementById('closeSuccessModalBtn').addEventListener('click', () => {
        document.getElementById('successModal').classList.add('hidden');
    });
    document.getElementById('closeErrorModalBtn').addEventListener('click', () => {
        document.getElementById('errorModal').classList.add('hidden');
    });
}


window.addEventListener('DOMContentLoaded', () => {
    updateProfileUI();
    initShop();
});

function createFallingCoins() {
    const coinCount = 15;
    const coinContainer = document.getElementById('fallingCoins');

    for (let i = 0; i < coinCount; i++) {
        const coin = document.createElement('div');
        coin.classList.add('coin');

        const animationDuration = Math.random() * 5 + 12;
        const animationDelay = Math.random() * 6;
        coin.style.animationDuration = `${animationDuration}s`;
        coin.style.animationDelay = `${animationDelay + 1}s`;
        coin.style.left = `${Math.random() * 100}%`;
        coin.style.opacity = Math.random() * 0.5 + 0.5;

        coinContainer.appendChild(coin);
    }
}


function showToast(message, type = 'default') {
    const toastContainer = document.getElementById('toastContainer');

    const toast = document.createElement('div');
    toast.className = 'toast';

    if (type === 'success') toast.style.backgroundColor = '#4caf50';
    if (type === 'error') toast.style.backgroundColor = '#f44336';
    if (type === 'info') toast.style.backgroundColor = '#2196f3';

    toast.textContent = message;

    toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3000);
}

createFallingCoins();
