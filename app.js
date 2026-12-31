'use strict';

(async function () {
  const appRoot = document.getElementById('app');
  const languageSelect = document.getElementById('language-select');
  const footerCopy = document.getElementById('footer-copy');
  const toast = document.getElementById('toast');

  function detectBootstrapLocale() {
    const language = (navigator.language || 'en').toLowerCase();
    if (language.startsWith('ja')) return 'ja';
    if (language.startsWith('ko')) return 'ko';
    if (language.includes('hant') || language.includes('tw') || language.includes('hk') || language.includes('mo')) return 'zh-TW';
    if (language.startsWith('zh')) return 'zh-CN';
    if (language.startsWith('es')) return 'es';
    if (language.startsWith('pt')) return 'pt-BR';
    if (language.startsWith('fr')) return 'fr';
    return 'en';
  }

  let DATA;
  try {
    // The release index.html embeds its data so it works from file:// with a double-click.
    // index.dev.html keeps the editable multi-file workflow and falls back to data.json.
    const embeddedData = document.getElementById('luna-nova-data');
    if (embeddedData) {
      DATA = JSON.parse(embeddedData.textContent);
    } else {
      const response = await fetch('./data.json');
      if (!response.ok) throw new Error(`data.json request failed (${response.status})`);
      DATA = await response.json();
    }
  } catch (error) {
    console.error('Luna Nova data loading failed:', error);
    const messages = {
      ja: ['診断データを読み込めませんでした', 'data.json がこのページと同じフォルダーにあることを確認し、ページを再読み込みしてください。'],
      en: ['The quiz data could not be loaded', 'Make sure data.json is in the same folder as this page, then reload the page.'],
      ko: ['진단 데이터를 불러오지 못했습니다', 'data.json이 이 페이지와 같은 폴더에 있는지 확인한 뒤 페이지를 새로고침해 주세요.'],
      'zh-CN': ['无法加载测试数据', '请确认 data.json 与此页面位于同一文件夹，然后重新加载页面。'],
      'zh-TW': ['無法載入測驗資料', '請確認 data.json 與此頁面位於同一個資料夾，然後重新載入頁面。'],
      es: ['No se pudieron cargar los datos del test', 'Comprueba que data.json esté en la misma carpeta que esta página y vuelve a cargarla.'],
      'pt-BR': ['Não foi possível carregar os dados do teste', 'Confira se data.json está na mesma pasta desta página e atualize a página.'],
      fr: ['Impossible de charger les données du quiz', 'Vérifiez que data.json se trouve dans le même dossier que cette page, puis rechargez-la.']
    };
    const [heading, message] = messages[detectBootstrapLocale()] || messages.en;
    appRoot.innerHTML = `<section class="content-page" role="alert"><div class="content-panel"><h2>${heading}</h2><p>${message}</p></div></section>`;
    appRoot.setAttribute('aria-busy', 'false');
    return;
  }

  const COMPAT_MIN_KNOWN = 3;
  const PERSONALITY_MIN_KNOWN = 4;
  const state = {
    locale: getInitialLocale(), screen: 'home', mode: null, flow: [], partIndex: 0,
    questionIndex: 0, answers: { personality: {}, compatibility: {} }, results: null, answerError: false
  };

  languageSelect.value = state.locale;
  languageSelect.addEventListener('change', () => {
    const next = languageSelect.value;
    if (DATA.locales.includes(next)) {
      state.locale = next;
      try { localStorage.setItem('lunaNovaLocale', next); } catch (_) { /* storage is optional */ }
      document.documentElement.lang = next;
      render();
    }
  });

  function getInitialLocale() {
    try {
      const saved = localStorage.getItem('lunaNovaLocale');
      if (DATA.locales.includes(saved)) return saved;
    } catch (_) { /* storage is optional */ }
    const browser = (navigator.language || 'en').toLowerCase();
    if (browser.startsWith('ja')) return 'ja';
    if (browser.startsWith('ko')) return 'ko';
    if (browser.includes('hant') || browser.includes('tw') || browser.includes('hk') || browser.includes('mo')) return 'zh-TW';
    if (browser.startsWith('zh')) return 'zh-CN';
    if (browser.startsWith('es')) return 'es';
    if (browser.startsWith('pt')) return 'pt-BR';
    if (browser.startsWith('fr')) return 'fr';
    return 'en';
  }

  function t(key) {
    return DATA.ui[state.locale]?.[key] ?? DATA.ui.en?.[key] ?? key;
  }
  function tr(map) { return map?.[state.locale] ?? map?.en ?? ''; }
  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function currentQuestions() {
    return state.flow[state.partIndex] === 'personality' ? DATA.personalityQuestions : DATA.compatibilityQuestions;
  }
  function currentPart() { return state.flow[state.partIndex]; }
  function modeLabel(mode) {
    if (mode === 'similarity') return t('similarity');
    if (mode === 'compatibility') return t('compatibility');
    return t('both');
  }
  function getQuestionsCount() { return state.flow.reduce((sum, part) => sum + (part === 'personality' ? DATA.personalityQuestions.length : DATA.compatibilityQuestions.length), 0); }
  function activeGlobalNumber() {
    let n = state.questionIndex;
    for (let i = 0; i < state.partIndex; i++) n += state.flow[i] === 'personality' ? DATA.personalityQuestions.length : DATA.compatibilityQuestions.length;
    return n + 1;
  }
  function crestHTML(character, extraClass = '') {
    const letter = character.monogram || tr(character.shortName).slice(0, 1);
    const accent = /^#[0-9a-f]{6}$/i.test(String(character.accent || '')) ? character.accent : '#d8b977';
    return `<div class="character-medallion ${extraClass}" style="--character-accent:${accent}" aria-hidden="true"><span class="medallion-glyph">${escapeHTML(letter)}</span><span class="medallion-no">L · N ${escapeHTML(character.crest)}</span></div>`;
  }
  function evidenceLabel(grade) {
    if (grade === 'A') return t('confidenceA');
    if (grade === 'B') return t('confidenceB');
    return t('confidenceC');
  }

  function render(focusSelector = null) {
    document.documentElement.lang = state.locale;
    document.title = t('browserTitle');
    appRoot.setAttribute('aria-busy', 'false');
    const metaDescription = document.getElementById('meta-description');
    if (metaDescription) metaDescription.content = t('lead');
    const ogTitle = document.getElementById('og-title');
    const ogDescription = document.getElementById('og-description');
    if (ogTitle) ogTitle.content = t('browserTitle');
    if (ogDescription) ogDescription.content = t('lead');
    const languageLabel = document.getElementById('language-label');
    if (languageLabel) languageLabel.textContent = t('language');
    const brandSubtitle = document.getElementById('brand-subtitle');
    if (brandSubtitle) brandSubtitle.textContent = t('brandSubtitle');
    const brandHome = document.getElementById('brand-home');
    if (brandHome) brandHome.setAttribute('aria-label', t('browserTitle'));
    const privacyButton = document.getElementById('privacy-button');
    if (privacyButton) { privacyButton.setAttribute('aria-label', t('privacyTitle')); privacyButton.title = t('privacyTitle'); }
    languageSelect.value = state.locale;
    footerCopy.textContent = t('madeFor');
    if (state.screen === 'home') renderHome();
    else if (state.screen === 'quiz') renderQuiz();
    else if (state.screen === 'result') renderResults();
    else if (state.screen === 'roster') renderRoster();
    else if (state.screen === 'how') renderHow();
    else if (state.screen === 'privacy') renderPrivacy();
    if (focusSelector) {
      const focusTarget = appRoot.querySelector(focusSelector);
      if (focusTarget && typeof focusTarget.focus === 'function') focusTarget.focus({ preventScroll: true });
    }
  }

  function renderHome() {
    appRoot.innerHTML = `
      <section class="hero" id="home">
        <div class="hero-emblem" aria-hidden="true"><span class="emblem-glyph">✦</span></div>
        <div class="hero-kicker">${escapeHTML(t('eyebrow'))}</div>
        <h1 tabindex="-1">${escapeHTML(t('title'))}</h1>
        <p class="hero-lead">${escapeHTML(t('lead'))}</p>
        <div class="fan-note">✧ &nbsp;${escapeHTML(t('fanNote'))}</div>
      </section>
      <section aria-labelledby="choose-title">
        <div class="section-label"><strong id="choose-title">${escapeHTML(t('choose'))}</strong></div>
        <div class="mode-grid">
          <button class="mode-card" type="button" data-mode="similarity">
            <span class="mode-symbol" aria-hidden="true">◈</span><span class="mode-tag">${escapeHTML(t('modePersonalityTag'))} · 16 ${escapeHTML(t('questionCount'))}</span>
            <h2>${escapeHTML(t('similarity'))}</h2><p>${escapeHTML(t('similarityDesc'))}</p><span class="mode-arrow" aria-hidden="true">↗</span>
          </button>
          <button class="mode-card" type="button" data-mode="compatibility">
            <span class="mode-symbol" aria-hidden="true">♡</span><span class="mode-tag">${escapeHTML(t('modeCompatibilityTag'))} · 8 ${escapeHTML(t('questionCount'))}</span>
            <h2>${escapeHTML(t('compatibility'))}</h2><p>${escapeHTML(t('compatibilityDesc'))}</p><span class="mode-arrow" aria-hidden="true">↗</span>
          </button>
          <button class="mode-card" type="button" data-mode="both">
            <span class="mode-symbol" aria-hidden="true">✧</span><span class="mode-tag">${escapeHTML(t('modeCompleteTag'))} · 24 ${escapeHTML(t('questionCount'))}</span>
            <h2>${escapeHTML(t('both'))}</h2><p>${escapeHTML(t('bothDesc'))}</p><span class="mode-arrow" aria-hidden="true">↗</span>
          </button>
        </div>
      </section>
      <div class="home-bottom">
        <button class="text-button" type="button" data-action="roster">${escapeHTML(t('roster'))} &nbsp;↗</button>
        <button class="text-button" type="button" data-action="how">${escapeHTML(t('how'))} &nbsp;↗</button>
      </div>
      <div class="home-info" role="group" aria-label="${escapeHTML(t('homeInfoLabel'))}">
        <div class="info-cell"><b>13</b><span>${escapeHTML(t('rosterTitle'))}</span></div>
      </div>`;
  }

  function renderQuiz() {
    const part = currentPart();
    const questions = currentQuestions();
    const q = questions[state.questionIndex];
    const selected = state.answers[part][q.id];
    const total = getQuestionsCount();
    const globalNumber = activeGlobalNumber();
    const partTitle = part === 'personality' ? t('sectionPersonality') : t('sectionCompat');
    const progress = ((globalNumber - 1 + (selected !== undefined ? 1 : 0)) / total) * 100;
    appRoot.innerHTML = `
      <section class="quiz-shell">
        <div class="quiz-top"><span class="quiz-part">${escapeHTML(partTitle)} · ${escapeHTML(modeLabel(state.mode))}</span><span class="quiz-counter">${escapeHTML(t('qLabel'))} ${globalNumber} ${escapeHTML(t('of'))} ${total}</span></div>
        <div class="progress-track" role="progressbar" aria-label="${escapeHTML(t('progress'))}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${globalNumber - 1 + (selected !== undefined ? 1 : 0)}"><div class="progress-fill" style="width:${progress}%"></div></div>
        <article class="question-card">
          <div class="question-meta">LUNA NOVA · ${String(globalNumber).padStart(2,'0')} / ${String(total).padStart(2,'0')}</div>
          <h1 class="question-title" id="question-title" tabindex="-1">${escapeHTML(tr(q.prompt))}</h1>
          <p class="question-hint">${escapeHTML(t('chooseAnswer'))}</p>
          <div class="answer-list" role="radiogroup" aria-labelledby="question-title" aria-describedby="quiz-error" aria-label="${escapeHTML(t('answerOptions'))}" aria-required="true" ${state.answerError ? 'aria-invalid="true"' : ''}>
            ${q.options.map((opt, index) => `<button class="answer-option ${selected === index ? 'selected' : ''}" type="button" role="radio" aria-checked="${selected === index}" tabindex="${selected === index || (selected === undefined && index === 0) ? '0' : '-1'}" data-answer="${index}"><span class="answer-letter">${String.fromCharCode(65+index)}</span><span class="answer-copy">${escapeHTML(tr(opt))}</span></button>`).join('')}
          </div>
          <p class="quiz-error" id="quiz-error" role="status">${state.answerError ? escapeHTML(t('noAnswer')) : ''}</p>
        </article>
        <nav class="quiz-nav" aria-label="${escapeHTML(t('questionNavigation'))}">
          <button class="back-button" type="button" data-action="quiz-back">← ${escapeHTML(t('prev'))}</button>
          <button class="primary-button" type="button" data-action="quiz-next">${escapeHTML(state.partIndex === state.flow.length-1 && state.questionIndex === questions.length-1 ? t('finish') : t('next'))} <span aria-hidden="true">→</span></button>
        </nav>
      </section>`;
  }

  function collectUserScores(part) {
    const questions = part === 'personality' ? DATA.personalityQuestions : DATA.compatibilityQuestions;
    const answers = state.answers[part];
    const totals = {};
    const counts = {};
    for (const question of questions) {
      const choiceIndex = answers[question.id];
      if (choiceIndex === undefined) continue;
      const option = question.options[choiceIndex];
      if (!totals[question.axis]) { totals[question.axis] = 0; counts[question.axis] = 0; }
      totals[question.axis] += option.value;
      counts[question.axis] += 1;
    }
    const result = {};
    Object.keys(totals).forEach(axis => { result[axis] = totals[axis] / counts[axis]; });
    return result;
  }

  function rankCharacters(part) {
    const user = collectUserScores(part);
    const axes = part === 'personality' ? DATA.traitOrder : DATA.compatibilityAxisOrder;
    const matches = DATA.characters.map(character => {
      const profile = part === 'personality' ? character.scores : character.compatibility;
      let weightedError = 0, totalWeight = 0, known = 0, confidenceTotal = 0;
      const comparisons = [];
      for (const axis of axes) {
        const mine = user[axis];
        const theirs = profile[axis];
        if (mine === undefined || theirs === undefined || theirs === null) continue;
        const grade = part === 'personality' ? (character.confidence[axis] || character.evidenceGrade) : character.compatibilityGrade;
        const weight = DATA.confidenceWeights[grade] ?? 0.42;
        const diff = Math.abs(mine - theirs);
        weightedError += (diff / 4) * weight;
        totalWeight += weight;
        confidenceTotal += weight;
        known++;
        comparisons.push({ axis, mine, theirs, diff, weight });
      }
      const minKnown = part === 'personality' ? PERSONALITY_MIN_KNOWN : COMPAT_MIN_KNOWN;
      const eligible = known >= minKnown && totalWeight > 0;
      const score = eligible ? Math.round((1 - weightedError / totalWeight) * 100) : null;
      const confidence = known ? confidenceTotal / known : 0;
      const coverage = known / axes.length;
      return { character, score, known, totalAxes:axes.length, coverage, confidence, eligible, comparisons };
    });
    const rosterOrder = new Map(DATA.characters.map((character, index) => [character.id, index]));
    matches.sort((a,b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      const scoreDifference = (b.score ?? -1) - (a.score ?? -1);
      if (scoreDifference) return scoreDifference;
      const coverageDifference = b.coverage - a.coverage;
      if (coverageDifference) return coverageDifference;
      const confidenceDifference = b.confidence - a.confidence;
      if (confidenceDifference) return confidenceDifference;
      return rosterOrder.get(a.character.id) - rosterOrder.get(b.character.id);
    });
    return { user, matches, axes };
  }

  function gradeWord(value) {
    if (value >= 0.88) return t('high');
    if (value >= 0.62) return t('medium');
    return t('limited');
  }
  function comparisonLabel(part, axis) {
    return part === 'personality' ? DATA.traitNames[state.locale][axis] : DATA.compatibilityAxisNames[state.locale][axis];
  }
  function getSharedAndDifferent(match, part) {
    const sorted = [...match.comparisons].sort((a,b) => a.diff - b.diff);
    const sharedAxes = sorted.slice(0,3).map(item => item.axis);
    const shared = sharedAxes.map(axis => comparisonLabel(part, axis));
    const different = [...match.comparisons]
      .filter(item => item.diff >= 1.5 && !sharedAxes.includes(item.axis))
      .sort((a,b) => b.diff - a.diff)
      .slice(0,3)
      .map(item => comparisonLabel(part,item.axis));
    return { shared, different };
  }

  function renderComparisonTable(part, ranked) {
    const candidates = ranked.matches.filter(item => item.eligible).slice(0,3);
    if (!candidates.length) return '';
    const header = candidates.map(item => `<th scope="col">${escapeHTML(tr(item.character.shortName))}</th>`).join('');
    const rows = ranked.axes.map(axis => {
      const userValue = ranked.user[axis] === undefined ? t('notAvailable') : `${ranked.user[axis].toFixed(1)}/5`;
      const values = candidates.map(item => {
        const profile = part === 'personality' ? item.character.scores : item.character.compatibility;
        const value = profile[axis];
        return `<td>${value === null || value === undefined ? escapeHTML(t('notAvailable')) : `${value}/5`}</td>`;
      }).join('');
      return `<tr><th scope="row">${escapeHTML(comparisonLabel(part,axis))}</th><td>${escapeHTML(userValue)}</td>${values}</tr>`;
    }).join('');
    return `<details class="comparison-details"><summary>${escapeHTML(t('comparisonTitle'))}</summary><div class="comparison-content"><p>${escapeHTML(t('comparisonDescription'))}</p><div class="comparison-table-wrap" role="region" aria-label="${escapeHTML(t('comparisonTitle'))}" tabindex="0"><table class="comparison-table"><thead><tr><th scope="col">${escapeHTML(t('traitLabel'))}</th><th scope="col">${escapeHTML(t('youLabel'))}</th>${header}</tr></thead><tbody>${rows}</tbody></table></div></div></details>`;
  }
  function renderMatchBlock(part, ranked) {
    const top = ranked.matches.find(x => x.eligible);
    if (!top) {
      return `<div class="method-box">${escapeHTML(t('notRankable'))}</div>`;
    }
    const ch = top.character;
    const { shared, different } = getSharedAndDifferent(top, part);
    const title = part === 'personality' ? t('resultPersonality') : t('resultCompat');
    const warning = top.coverage < .55 || top.confidence < .58;
    const confidenceText = gradeWord(top.confidence);
    const sharedMarkup = shared.length ? shared.map(x => `<span class="trait-chip">${escapeHTML(x)}</span>`).join('') : `<span class="trait-chip">—</span>`;
    const differentMarkup = different.length ? different.map(x => `<span class="trait-chip diff">${escapeHTML(x)}</span>`).join('') : `<span class="trait-chip diff">—</span>`;
    const rankList = ranked.matches.map((item, i) => {
      const rankName = escapeHTML(tr(item.character.shortName));
      const meta = item.eligible ? `${escapeHTML(t('coverage'))}: ${Math.round(item.coverage*100)}% · ${escapeHTML(t('confidence'))}: ${escapeHTML(gradeWord(item.confidence))}` : escapeHTML(t('notRankable'));
      return `<div class="rank-row ${item.eligible ? '' : 'unranked'}"><span class="rank-no">${item.eligible ? String(i+1).padStart(2,'0') : '—'}</span><div><div class="rank-name">${rankName}</div><div class="rank-meta">${meta}</div></div><div class="rank-value">${item.eligible ? `${item.score}%` : '—'}</div></div>`;
    }).join('');
    let bars = '';
    if (part === 'personality') {
      const userEntries = Object.entries(ranked.user).sort((a,b) => b[1]-a[1]).slice(0,5);
      bars = `<div class="trait-bars">${userEntries.map(([axis,value]) => `<div class="trait-row"><span class="trait-label">${escapeHTML(comparisonLabel(part,axis))}</span><span class="trait-track"><span class="trait-fill" style="display:block;width:${(value/5)*100}%"></span></span><span class="trait-number">${value.toFixed(1)}</span></div>`).join('')}</div>`;
    }
    return `
      <section class="result-section" data-result-part="${part}">
        <h2 class="result-section-title">${escapeHTML(title)}</h2>
        <article class="match-card ${warning ? 'low-data' : ''}">
          ${crestHTML(ch)}
          <div class="match-copy">
            <div class="match-rank">✦ ${escapeHTML(t('topMatch'))}</div>
            <h3 class="match-name">${escapeHTML(tr(ch.name))}</h3>
            <div class="match-score-row"><span class="match-score">${top.score}%</span><span class="match-score-label">${escapeHTML(t(part === 'personality' ? 'similarityIndex' : 'affinityIndex'))}</span></div>
            <p class="match-profile">${escapeHTML(tr(ch.profile))}</p>
            <div class="match-metrics"><span class="metric-pill">${escapeHTML(t('coverage'))}: <strong>${Math.round(top.coverage*100)}%</strong></span><span class="metric-pill">${escapeHTML(t('confidence'))}: <strong>${escapeHTML(confidenceText)}</strong></span></div>
          </div>
        </article>
        ${warning ? `<div class="method-box">${escapeHTML(t('profileLimited'))} ${escapeHTML(t('notEnough'))}</div>` : ''}
        <div class="explain-grid">
          <div class="explain-card"><h3>${escapeHTML(t('why'))}</h3><div class="trait-chip-list">${sharedMarkup}</div></div>
          <div class="explain-card"><h3>${escapeHTML(t('difference'))}</h3><div class="trait-chip-list">${differentMarkup}</div></div>
        </div>
        ${part === 'personality' ? `<div class="explain-card" style="margin-top:13px"><h3>${escapeHTML(t('topSignals'))}</h3>${bars}</div>` : ''}
        ${renderComparisonTable(part, ranked)}
        <div class="explain-card" style="margin-top:13px"><h3>${escapeHTML(t('allResults'))}</h3><div class="rank-list">${rankList}</div></div>
        <div class="disclaimer">${escapeHTML(part === 'personality' ? t('matchExplanation') : t('compatExplanation'))}</div>
      </section>`;
  }

  function renderResults() {
    const parts = {};
    if (state.flow.includes('personality')) parts.personality = rankCharacters('personality');
    if (state.flow.includes('compatibility')) parts.compatibility = rankCharacters('compatibility');
    state.results = parts;
    const overviewCards = parts.personality && parts.compatibility ? `
      <section class="result-overview" aria-label="${escapeHTML(t('finishTitle'))}">
        ${[['personality', parts.personality], ['compatibility', parts.compatibility]].map(([part, ranked]) => {
          const top = ranked.matches.find(x => x.eligible);
          if (!top) return `<article class="overview-card"><h2>${escapeHTML(t(part === 'personality' ? 'resultPersonality' : 'resultCompat'))}</h2><p>${escapeHTML(t('notRankable'))}</p></article>`;
          const ch = top.character;
          return `<article class="overview-card">
            <div class="overview-label">${escapeHTML(t(part === 'personality' ? 'resultPersonality' : 'resultCompat'))}</div>
            <div class="overview-main">${crestHTML(ch)}<div class="overview-copy"><h2>${escapeHTML(tr(ch.name))}</h2><div class="overview-score">${top.score}%</div></div></div>
          </article>`;
        }).join('')}
      </section>` : '';
    appRoot.innerHTML = `
      <section class="result-heading"><div class="hero-kicker">✧ ${escapeHTML(t('resultKicker'))}</div><h1 tabindex="-1">${escapeHTML(t('finishTitle'))}</h1><p>${escapeHTML(t('finishDesc'))}</p></section>
      ${overviewCards}
      ${parts.personality ? renderMatchBlock('personality',parts.personality) : ''}
      ${parts.compatibility ? renderMatchBlock('compatibility',parts.compatibility) : ''}
      <div class="method-box"><strong>${escapeHTML(t('dataNote'))}</strong><br>${escapeHTML(DATA.methodNotes[state.locale] || DATA.methodNotes.en)}<br><br>${escapeHTML(t('resultDisclaimer'))}</div>
      <div class="result-actions">
        <button class="primary-button" type="button" data-action="share">${escapeHTML(t('share'))} ↗</button>
        <button class="quiet-button" type="button" data-action="copy">${escapeHTML(t('copy'))}</button>
        <button class="quiet-button" type="button" data-action="download">${escapeHTML(t('download'))}</button>
        <button class="quiet-button" type="button" data-action="restart">${escapeHTML(t('restart'))}</button>
      </div>
      <p class="disclaimer">${escapeHTML(t('downloadHint'))} · ${escapeHTML(t('unofficial'))}</p>`;
  }

  function renderRoster() {
    appRoot.innerHTML = `
      <section class="content-page">
        <div class="hero-kicker" style="text-align:center">${escapeHTML(t('archiveKicker'))}</div>
        <h1 tabindex="-1">${escapeHTML(t('rosterTitle'))}</h1>
        <p class="hero-lead" style="margin-bottom:24px">${escapeHTML(t('rosterDesc'))}</p>
        <div class="roster-grid">${DATA.characters.map(ch => `<article class="roster-card">${crestHTML(ch)}<div><h3>${escapeHTML(tr(ch.name))}</h3><p>${escapeHTML(tr(ch.profile))}</p><span class="grade-label">${escapeHTML(evidenceLabel(ch.evidenceGrade))}</span></div></article>`).join('')}</div>
        <div class="method-box">${escapeHTML(t('dataNote'))}</div>
        <div class="result-actions"><button class="primary-button" type="button" data-action="home">${escapeHTML(t('rosterBack'))}</button></div>
      </section>`;
  }

  function renderHow() {
    appRoot.innerHTML = `
      <section class="content-page"><div class="hero-kicker" style="text-align:center">${escapeHTML(t('guideKicker'))}</div><h1 tabindex="-1">${escapeHTML(t('howTitle'))}</h1>
        <div class="content-panel"><h2>${escapeHTML(t('similarity'))}</h2><p>${escapeHTML(t('similarityDesc'))}</p><p>${escapeHTML(t('matchExplanation'))}</p></div>
        <div class="content-panel"><h2>${escapeHTML(t('compatibility'))}</h2><p>${escapeHTML(t('compatibilityDesc'))}</p><p>${escapeHTML(t('compatExplanation'))}</p></div>
        <div class="content-panel"><h2>${escapeHTML(t('dataNote'))}</h2><p>${escapeHTML(DATA.methodNotes[state.locale] || DATA.methodNotes.en)}</p></div>
        <div class="content-panel"><h2>${escapeHTML(t('privacyTitle'))}</h2><p>${escapeHTML(t('privacyDesc'))}</p></div>
        <div class="result-actions"><button class="primary-button" type="button" data-action="home">${escapeHTML(t('home'))}</button></div>
      </section>`;
  }
  function renderPrivacy() {
    appRoot.innerHTML = `
      <section class="content-page"><div class="hero-kicker" style="text-align:center">${escapeHTML(t('privacyKicker'))}</div><h1 tabindex="-1">${escapeHTML(t('privacyTitle'))}</h1>
        <div class="content-panel"><h2>${escapeHTML(t('privacyTitle'))}</h2><p>${escapeHTML(t('privacyDesc'))}</p></div>
        <div class="content-panel"><h2>${escapeHTML(t('unofficial'))}</h2><p>${escapeHTML(t('fanNote'))}</p></div>
        <div class="result-actions"><button class="primary-button" type="button" data-action="home">${escapeHTML(t('home'))}</button></div>
      </section>`;
  }

  function startQuiz(mode) {
    state.mode = mode;
    state.flow = mode === 'similarity' ? ['personality'] : mode === 'compatibility' ? ['compatibility'] : ['personality','compatibility'];
    state.partIndex = 0;
    state.questionIndex = 0;
    state.answers = { personality: {}, compatibility: {} };
    state.results = null;
    state.screen = 'quiz';
    state.answerError = false;
    render('.question-title');
    scrollToTop();
  }
  function nextQuestion() {
    const questions = currentQuestions();
    const q = questions[state.questionIndex];
    if (state.answers[currentPart()][q.id] === undefined) {
      state.answerError = true;
      const group = appRoot.querySelector('.answer-list');
      if (group) group.setAttribute('aria-invalid', 'true');
      const error = document.getElementById('quiz-error');
      if (error) error.textContent = t('noAnswer');
      const firstChoice = appRoot.querySelector('[data-answer="0"]');
      if (firstChoice && typeof firstChoice.focus === 'function') firstChoice.focus();
      return;
    }
    if (state.questionIndex < questions.length-1) {
      state.questionIndex++;
      state.answerError = false;
      render('.question-title');
      return;
    }
    if (state.partIndex < state.flow.length-1) {
      state.partIndex++;
      state.questionIndex = 0;
      state.answerError = false;
      render('.question-title');
      scrollToTop();
      return;
    }
    state.screen = 'result';
    render('.result-heading h1');
    scrollToTop();
  }
  function previousQuestion() {
    if (state.questionIndex > 0) {
      state.questionIndex--;
      state.answerError = false;
      render('.question-title');
      return;
    }
    if (state.partIndex > 0) {
      state.partIndex--;
      state.questionIndex = currentQuestions().length - 1;
      state.answerError = false;
      render('.question-title');
    } else {
      state.screen = 'home';
      render('#app h1');
    }
  }
  function restart() {
    state.screen = 'home'; state.mode = null; state.flow = []; state.partIndex = 0; state.questionIndex = 0;
    state.answers = { personality:{}, compatibility:{} }; state.results = null; state.answerError = false;
    render('#app h1'); scrollToTop();
  }

  function resultSummaryText() {
    const lines = [t('shareText')];
    if (state.results?.personality) {
      const top = state.results.personality.matches.find(x => x.eligible);
      if (top) lines.push(`${t('resultPersonality')}: ${tr(top.character.name)} (${top.score}%)`);
    }
    if (state.results?.compatibility) {
      const top = state.results.compatibility.matches.find(x => x.eligible);
      if (top) lines.push(`${t('resultCompat')}: ${tr(top.character.name)} (${top.score}%)`);
    }
    lines.push(t('unofficial'));
    return lines.join('\n');
  }
  async function copyResult() {
    const text = resultSummaryText();
    try {
      await navigator.clipboard.writeText(text);
      showToast(t('copied'));
    } catch (_) {
      const area = document.createElement('textarea'); area.value = text; area.style.position='fixed'; area.style.opacity='0'; document.body.appendChild(area); area.select();
      try { if (document.execCommand('copy')) showToast(t('copied')); else showToast(t('copyFailed')); } catch (_) { showToast(t('copyFailed')); }
      area.remove();
    }
  }
  async function shareResult() {
    const text = resultSummaryText();
    if (navigator.share) {
      try { await navigator.share({ title:t('browserTitle'), text, url:location.href }); } catch (error) { if (error.name !== 'AbortError') await copyResult(); }
    } else await copyResult();
  }
  function wrapCanvasText(context, text, x, y, maxWidth, lineHeight, maxLines = 2) {
    const source = String(text || '');
    const hasCJK = /[\u3000-\u30ff\u3400-\u9fff\uf900-\ufaff\uac00-\ud7af]/u.test(source);
    const units = hasCJK ? Array.from(source) : source.split(/(?<=\s)|(?<=-)/u);
    const lines = [];
    let line = '';
    for (const unit of units) {
      const candidate = line + unit;
      if (line && context.measureText(candidate).width > maxWidth) {
        lines.push(line.trim());
        line = unit.trimStart();
      } else {
        line = candidate;
      }
      // Also break unusually long unspaced words so no locale can overflow the card.
      if (line && context.measureText(line).width > maxWidth) {
        const chars = Array.from(line);
        line = '';
        for (const char of chars) {
          if (line && context.measureText(line + char).width > maxWidth) {
            lines.push(line);
            line = char;
          } else line += char;
        }
      }
    }
    if (line) lines.push(line.trim());
    const visible = lines.slice(0, maxLines);
    if (lines.length > maxLines && visible.length) {
      let last = visible[visible.length - 1];
      while (last && context.measureText(`${last}…`).width > maxWidth) last = Array.from(last).slice(0, -1).join('');
      visible[visible.length - 1] = `${last}…`;
    }
    visible.forEach((item, index) => context.fillText(item, x, y + index * lineHeight));
    return visible.length;
  }

  function downloadResult() {
    if (!state.results) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext('2d');
    if (!ctx) { showToast(t('downloadHint')); return; }

    const gradient = ctx.createLinearGradient(0, 0, 1200, 630);
    gradient.addColorStop(0, '#263a56');
    gradient.addColorStop(1, '#101827');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1200, 630);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8d3a6';
    ctx.font = '26px Georgia, serif';
    ctx.fillText('✦  LUNA NOVA  ✦', 600, 70);
    ctx.fillStyle = '#b8c4d3';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText(t('resultCardTitle'), 600, 108);

    const parts = ['personality', 'compatibility'].filter(part => state.results[part]);
    const cardWidth = parts.length === 2 ? 500 : 700;
    const gap = 30;
    const startX = (1200 - (cardWidth * parts.length + gap * (parts.length - 1))) / 2;
    parts.forEach((part, index) => {
      const result = state.results[part];
      const top = result.matches.find(item => item.eligible);
      if (!top) return;
      const x = startX + index * (cardWidth + gap);
      const center = x + cardWidth / 2;
      const cardTop = 138;
      ctx.fillStyle = 'rgba(255,255,255,.055)';
      ctx.strokeStyle = 'rgba(226,197,138,.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const radius = 22;
      if (typeof ctx.roundRect === 'function') ctx.roundRect(x, cardTop, cardWidth, 420, radius);
      else ctx.rect(x, cardTop, cardWidth, 420);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#dfbd7e';
      ctx.font = '16px system-ui, sans-serif';
      wrapCanvasText(ctx, part === 'personality' ? t('resultPersonality') : t('resultCompat'), center, cardTop + 43, cardWidth - 56, 21, 2);
      ctx.strokeStyle = 'rgba(226,197,138,.55)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(center, cardTop + 122, 49, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(223,189,126,.16)';
      ctx.beginPath(); ctx.arc(center, cardTop + 122, 43, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f3e8d1';
      ctx.font = '31px Georgia, serif';
      ctx.fillText(String(top.character.monogram || tr(top.character.shortName)).slice(0, 2), center, cardTop + 133);

      ctx.fillStyle = '#f3e8d1';
      ctx.font = '31px system-ui, sans-serif';
      wrapCanvasText(ctx, tr(top.character.name), center, cardTop + 205, cardWidth - 64, 39, 2);
      ctx.fillStyle = '#e6c88c';
      ctx.font = '34px Georgia, serif';
      ctx.fillText(`${top.score}%`, center, cardTop + 294);
      ctx.fillStyle = '#b8c4d3';
      ctx.font = '15px system-ui, sans-serif';
      wrapCanvasText(ctx, `${t('coverage')}: ${Math.round(top.coverage * 100)}%  ·  ${t('confidence')}: ${gradeWord(top.confidence)}`, center, cardTop + 337, cardWidth - 56, 18, 2);
      ctx.fillStyle = '#8f9bae';
      ctx.font = '13px system-ui, sans-serif';
      wrapCanvasText(ctx, tr(top.character.profile), center, cardTop + 383, cardWidth - 64, 18, 2);
    });

    ctx.fillStyle = '#8796ab';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(t('unofficial'), 600, 596);
    const link = document.createElement('a');
    link.download = 'luna-nova-character-result.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  }
  function showToast(message) {
    toast.textContent=message;toast.classList.add('show');window.clearTimeout(showToast.timer);showToast.timer=window.setTimeout(()=>toast.classList.remove('show'),2200);
  }
  function scrollToTop() {
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  document.body.addEventListener('keydown', event => {
    const answerButton = event.target.closest('[data-answer]');
    if (!answerButton || state.screen !== 'quiz') return;
    const currentIndex = Number(answerButton.dataset.answer);
    let nextIndex = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (currentIndex + 1) % 4;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (currentIndex + 3) % 4;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = 3;
    else if (/^[1-4]$/.test(event.key)) nextIndex = Number(event.key) - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const question = currentQuestions()[state.questionIndex];
    state.answers[currentPart()][question.id] = nextIndex;
    state.answerError = false;
    render(`[data-answer=\"${nextIndex}\"]`);
  });

  document.body.addEventListener('click', event => {
    const modeButton=event.target.closest('[data-mode]');
    if (modeButton) { startQuiz(modeButton.dataset.mode); return; }
    const answer=event.target.closest('[data-answer]');
    if (answer) {
      const q=currentQuestions()[state.questionIndex];
      const answerIndex = Number(answer.dataset.answer);
      state.answers[currentPart()][q.id] = answerIndex;
      state.answerError = false;
      render(`[data-answer=\"${answerIndex}\"]`); return;
    }
    const actionNode = event.target.closest('[data-action]');
    const action = actionNode?.dataset.action;
    if (!action) return;
    if (actionNode.tagName === 'A') event.preventDefault();
    if (action==='home') { state.screen='home'; render('#app h1'); scrollToTop(); }
    else if (action==='roster') { state.screen='roster'; render('#app h1'); scrollToTop(); }
    else if (action==='how') { state.screen='how'; render('#app h1'); scrollToTop(); }
    else if (action==='privacy') { state.screen='privacy'; render('#app h1'); scrollToTop(); }
    else if (action==='quiz-next') nextQuestion();
    else if (action==='quiz-back') previousQuestion();
    else if (action==='restart') restart();
    else if (action==='copy') copyResult();
    else if (action==='share') shareResult();
    else if (action==='download') downloadResult();
  });

  render();
})();
