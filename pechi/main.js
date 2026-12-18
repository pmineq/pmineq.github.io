(() => {
  const select = document.getElementById('language');
  const htmlKeys = new Set(['heroTitle', 'heroText', 'featuresTitle', 'patchTitle', 'detailTitle']);
  const normalize = value => {
    const tag = String(value || '').replace('_', '-').toLowerCase();
    if (tag.startsWith('zh')) return /hant|-(tw|hk|mo)/.test(tag) ? 'zh-Hant' : 'zh-Hans';
    if (tag.startsWith('pt')) return 'pt-BR';
    const short = tag.split('-')[0];
    return Object.hasOwn(words, short) ? short : 'en';
  };
  const apply = language => {
    const code = normalize(language);
    const strings = Object.fromEntries(keys.map((key, i) => [key, words[code][i]]));
    document.documentElement.lang = code;
    select.value = code;
    select.setAttribute('aria-label', strings.languageLabel);
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      if (htmlKeys.has(key)) el.innerHTML = strings[key]; else el.textContent = strings[key];
    });
    document.querySelectorAll('[data-badge]').forEach(image => {
      const store = image.dataset.badge;
      const file = store === 'appStore' ? `app-store-${code}.svg` : `google-play-${code}.png`;
      image.alt = strings[store];
      image.src = `badges/${file}`;
    });
    document.querySelectorAll('[data-shot]').forEach((image, i) => {
      image.src = assetData[`assets/screenshots/${code}/${image.dataset.shot}.webp`];
      image.alt = strings[['shot1','shot2','shot3'][i]];
    });
    document.querySelector('meta[name="description"]').content = strings.heroText.replace(/<br\s*\/?\s*>/gi, ' ');
    document.title = `pechi — ${strings.navFeatures} · D-day widget`;
    try { localStorage.setItem('pechi-site-language', code); } catch (_) {}
  };
  let saved;
  try { saved = localStorage.getItem('pechi-site-language'); } catch (_) {}
  const requested = new URLSearchParams(location.search).get('lang');
  apply(requested || saved || navigator.language);
  select.addEventListener('change', () => apply(select.value));
})();
