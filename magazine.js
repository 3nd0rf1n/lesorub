// Загрузка данных профиля (дерево, ник)
function loadProfile() {
    const savedWood = Number(localStorage.getItem('wood'));
    const wood = Number.isFinite(savedWood) && savedWood >= 0 ? savedWood : 0;
    const nickname = localStorage.getItem('nickname') || 'Не установлен';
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
                console.error('Не удалось загрузить облачный профиль магазина:', error);
                showToast('Не удалось проверить баланс в облаке. Покупки временно недоступны.', 'error');
            });
    });
} else {
    console.error('Firebase SDK не загружен — покупки недоступны.');
}

let pendingNicknamePrice = null;

// Обновляем UI с балансом дерева и ником
function updateProfileUI() {
    const profileWoodEl = document.getElementById('profileWood');
    const profile = loadProfile();
    profileWoodEl.textContent = profile.wood.toLocaleString();
}

// Обработка покупки товара
function handleItemPurchase(price, item) {
    const profile = loadProfile();
    if (!currentUser || !profileReady || !database) {
        showToast('Войдите в аккаунт и дождитесь загрузки профиля.', 'error');
        return;
    }

    if (!Number.isSafeInteger(price) || price <= 0) {
        showToast('Не удалось проверить цену товара.', 'error');
        return;
    }

    if (profile.wood >= price) {
        if (item === 'changeNickname') {
            pendingNicknamePrice = price;
            openChangeNicknameModal();
            return;
        }

        showToast('Этот товар сейчас недоступен.', 'error');
    } else {
        showToast('Недостаточно дерева для покупки!', 'error');
    }
}


// Открыть модальное окно для изменения ника
function openChangeNicknameModal() {
    const modal = document.getElementById('changeNicknameModal');
    modal.style.display = 'flex';
}

// Сохранить новый ник
async function saveNewNickname() {
    const input = document.getElementById('newNicknameInput');
    const newNickname = input.value.trim();

    if (!newNickname || newNickname.length > 24) {
        showToast('Введите ник длиной от 1 до 24 символов.', 'info');
        input.focus();
        return;
    }

    if (pendingNicknamePrice === null || !currentUser || !database) {
        pendingNicknamePrice = null;
        closeChangeNicknameModal();
        showToast('Профиль не готов. Покупка не выполнена.', 'error');
        return;
    }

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
                lastVisit: updatedAt,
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
                showToast('Облачный профиль не найден. Запустите игру и повторите попытку.', 'error');
            } else if (Number.isFinite(cloudWood) && cloudWood < price) {
                showToast('Недостаточно дерева для покупки.', 'error');
            } else {
                showToast('Не удалось выполнить покупку. Повторите попытку.', 'error');
            }
            return;
        }

        const updatedProfile = result.snapshot.val();
        localStorage.setItem('wood', String(updatedProfile.wood));
        localStorage.setItem('nickname', newNickname);
        localStorage.setItem('saveOwnerUid', purchaseUser.uid);
        pendingNicknamePrice = null;
        updateProfileUI();
        showToast('Ник успешно изменён!', 'success');
        closeChangeNicknameModal();
        input.value = '';
    } catch (error) {
        console.error('Не удалось завершить покупку смены ника:', error);
        showToast('Покупка не завершена. Баланс не изменён.', 'error');
    }
}

// Закрыть модальное окно
function closeChangeNicknameModal() {
    const modal = document.getElementById('changeNicknameModal');
    modal.style.display = 'none';
    pendingNicknamePrice = null;
}


// Инициализация кнопок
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
}


// Первый вызов при загрузке страницы
window.addEventListener('DOMContentLoaded', () => {
    updateProfileUI();
    initShop();
});

// Генерация падающих монеток с задержкой
function createFallingCoins() {
    const coinCount = 15; // Количество монеток
    const coinContainer = document.getElementById('fallingCoins');

    for (let i = 0; i < coinCount; i++) {
        const coin = document.createElement('div');
        coin.classList.add('coin');

        // Случайная задержка и продолжительность падения
        const animationDuration = Math.random() * 5 + 12; // Увеличена продолжительность падения (от 12 до 17 секунд)
        const animationDelay = Math.random() * 6; // Случайная задержка (от 0 до 6 секунд)

        // Применяем случайные задержки и продолжительность
        coin.style.animationDuration = `${animationDuration}s`; 
        coin.style.animationDelay = `${animationDelay + 1}s`; // Увеличили задержку на 1 секунду

        // Случайное расположение монеты по горизонтали (слева или справа)
        const randomLeft = Math.random() * 100; // случайная позиция от 0 до 100% ширины экрана
        coin.style.left = `${randomLeft}%`; // Применяем случайное положение

        coin.style.opacity = Math.random() * 0.5 + 0.5; // Случайная прозрачность (от 0.5 до 1)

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

// Запуск создания монет при загрузке страницы
createFallingCoins();
