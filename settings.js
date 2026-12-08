(() => {
  const defaults = {
    musicEnabled: false,
    musicVolume: 50,
    soundEffectsEnabled: true,
    soundEffectsVolume: 40,
    graphicsQuality: 'medium',
    reducedMotion: false,
    visualEffects: true,
    notificationsEnabled: true,
    numberFormat: 'standard',
    confirmPurchases: false
  };
  const allowedGraphics = ['low', 'medium', 'high'];
  const legacyKeys = {
    musicEnabled: 'musicEnabled',
    musicVolume: 'musicVolume',
    graphicsQuality: 'graphicsQuality'
  };
  let audioContext = null;

  function get(key) {
    if (!Object.prototype.hasOwnProperty.call(defaults, key)) return undefined;
    let stored = localStorage.getItem(`lesorub_setting:${key}`);
    if (stored === null && legacyKeys[key]) {
      stored = localStorage.getItem(legacyKeys[key]);
      if (stored !== null) localStorage.setItem(`lesorub_setting:${key}`, stored);
    }
    if (stored === null) return defaults[key];

    if (key === 'musicVolume' || key === 'soundEffectsVolume') {
      const value = Number(stored);
      return Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : defaults[key];
    }
    if (key === 'graphicsQuality') return allowedGraphics.includes(stored) ? stored : defaults[key];
    if (key === 'numberFormat') return stored === 'compact' ? stored : 'standard';
    if (typeof defaults[key] === 'boolean') return stored === 'true';
    return defaults[key];
  }

  function apply() {
    if (!document.body) return;
    document.body.dataset.graphics = get('graphicsQuality');
    document.body.dataset.reducedMotion = String(get('reducedMotion'));
    document.body.dataset.visualEffects = String(get('visualEffects'));
  }

  function set(key, value) {
    if (!Object.prototype.hasOwnProperty.call(defaults, key)) {
      throw new Error(`Невідоме налаштування: ${key}`);
    }
    if (key === 'musicVolume' || key === 'soundEffectsVolume') {
      const number = Number(value);
      if (!Number.isFinite(number)) throw new TypeError('Гучність має бути числом.');
      value = Math.max(0, Math.min(100, Math.round(number)));
    } else if (key === 'graphicsQuality') {
      if (!allowedGraphics.includes(value)) throw new TypeError('Невідома якість графіки.');
    } else if (key === 'numberFormat') {
      if (!['standard', 'compact'].includes(value)) throw new TypeError('Невідомий формат чисел.');
    } else if (typeof defaults[key] === 'boolean' && typeof value !== 'boolean') {
      throw new TypeError('Значення налаштування має бути логічним.');
    }

    localStorage.setItem(`lesorub_setting:${key}`, String(value));
    apply();
    window.dispatchEvent(new CustomEvent('lesorub:settingschange', { detail: { key, value } }));
  }

  function formatNumber(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '0';
    if (get('numberFormat') === 'compact') {
      return new Intl.NumberFormat('uk-UA', {
        notation: 'compact',
        maximumFractionDigits: 1
      }).format(number);
    }
    return number.toLocaleString('uk-UA');
  }

  function playSoundEffect(kind) {
    if (!get('soundEffectsEnabled') || get('soundEffectsVolume') === 0) return;
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) return;

    try {
      audioContext = audioContext || new AudioContextConstructor();
      if (audioContext.state === 'suspended') audioContext.resume().catch(error => {
        console.error('Не вдалося ввімкнути звукові ефекти:', error);
      });

      const sounds = {
        chop: { start: 190, end: 115, duration: 0.12 },
        hire: { start: 420, end: 620, duration: 0.16 },
        purchase: { start: 520, end: 780, duration: 0.2 }
      };
      const sound = sounds[kind] || sounds.chop;
      const now = audioContext.currentTime;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const peak = Math.max(0.0001, get('soundEffectsVolume') / 100 * 0.08);

      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(sound.start, now);
      oscillator.frequency.linearRampToValueAtTime(sound.end, now + sound.duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + sound.duration);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + sound.duration + 0.01);
    } catch (error) {
      console.error('Не вдалося відтворити звуковий ефект:', error);
    }
  }

  window.lesorubSettings = Object.freeze({ get, set, apply, formatNumber, playSoundEffect });
  apply();
  window.addEventListener('storage', event => {
    if (event.key && event.key.startsWith('lesorub_setting:')) apply();
  });
})();
