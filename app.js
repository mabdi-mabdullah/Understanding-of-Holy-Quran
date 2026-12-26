/**
 * Quranic Arabic Study Companion — Application Logic
 * High-performance, diacritic-tolerant search across 1,404 Master Base Words,
 * 83 Grammar Rules across Units 1 to 5, and authentic Tajweed modules.
 * Unified classical parchment design with fluid gestures, responsive navigation, and bilingual controls.
 * Zero emojis across all modules.
 */

(function () {
  'use strict';

  // -------------------------------------------------------------
  // Data References
  // -------------------------------------------------------------
  const wordsCollection = (typeof WORDS_DATA !== 'undefined') ? WORDS_DATA :
    ((typeof DICTIONARY_WORDS !== 'undefined') ? DICTIONARY_WORDS : []);

  const rulesCollection = (typeof RULES_DATA !== 'undefined') ? RULES_DATA :
    ((typeof GRAMMAR_RULES !== 'undefined') ? GRAMMAR_RULES : []);

  const tajweedCollection = (typeof TAJWEED_DATA !== 'undefined') ? TAJWEED_DATA : [];

  const loadedScripts = new Map();
  const loadedSolUnits = new Set();
  const translationsByUnit = {};

  function loadScriptOnce(src) {
    if (loadedScripts.has(src)) return loadedScripts.get(src);
    const promise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        loadedScripts.delete(src);
        reject(new Error(`Failed to load ${src}`));
      };
      document.head.appendChild(script);
    });
    loadedScripts.set(src, promise);
    return promise;
  }

  function ensureSolutionsUnitLoaded(unitNum) {
    const u = parseInt(unitNum, 10);
    if (loadedSolUnits.has(u)) return Promise.resolve();
    return loadScriptOnce(`data/solutions_u${u}.js`).then(() => {
      loadedSolUnits.add(u);
    });
  }

  function ensureTranslationsUnitLoaded(unitNum) {
    const u = parseInt(unitNum, 10);
    if (Array.isArray(translationsByUnit[u])) {
      return Promise.resolve(translationsByUnit[u]);
    }
    return loadScriptOnce(`data/translations_u${u}.js`).then(() => {
      const globalKey = `TRANSLATIONS_U${u}`;
      const arr = (typeof window !== 'undefined' && Array.isArray(window[globalKey])) ? window[globalKey] : [];
      translationsByUnit[u] = arr;
      return arr;
    });
  }

  const solutionsManifest = (typeof SOLUTIONS_MANIFEST !== 'undefined') ? SOLUTIONS_MANIFEST : { units: [] };
  if (typeof window !== 'undefined') {
    window.SOLUTIONS_PAGES = window.SOLUTIONS_PAGES || {};
  }
  const solutionsPagesMap = (typeof window !== 'undefined') ? window.SOLUTIONS_PAGES : {};

  // -------------------------------------------------------------
  // State
  // -------------------------------------------------------------
  let activeTab = 'words'; // Default: 'words' | 'solutions' | 'tajweed' | 'rules' | 'ayahs'
  let activeLetter = 'ALL';
  let activeRuleUnit = '1'; // Default: Unit 1
  let activeRuleIndex = 0; // Local index within current unit rules
  let rulesDisplayMode = 'all'; // 'all' (Brief Overview grid) | 'island' (one rule at a time)
  let activeAyahUnit = '1'; // Default: Unit 1 (Complete: 15 Exercise Lessons, 184 Items)
  let activeAyahLesson = '1'; // Default: Lesson 01 (NO ALL TAB)
  let ayahQuizMode = false;
  let singleLangMode = 'UR'; // 'UR' (default) | 'EN' for Tajweed & Rules
  let searchQuery = '';

  // Solutions State
  let activeSolUnit = 1;
  let activeSolLesson = 1;
  let activeSolPageKey = '';
  let solQuizMode = false;
  let solSearchQuery = '';

  // Tab navigation sequence (Strictly: Tajweed -> Words -> Rules -> Translations -> Solutions)
  const TAB_ORDER = ['tajweed', 'words', 'rules', 'ayahs', 'solutions'];

  // -------------------------------------------------------------
  // DOM Elements
  // -------------------------------------------------------------
  // Tab Navigation Buttons & Views
  const tabTajweedBtn = document.getElementById('tabTajweedBtn');
  const tabWordsBtn = document.getElementById('tabWordsBtn');
  const tabRulesBtn = document.getElementById('tabRulesBtn');
  const tabAyahsBtn = document.getElementById('tabAyahsBtn');
  const tabSolutionsBtn = document.getElementById('tabSolutionsBtn');

  const viewTajweed = document.getElementById('viewTajweed');
  const viewWords = document.getElementById('viewWords');
  const viewRules = document.getElementById('viewRules');
  const viewAyahs = document.getElementById('viewAyahs');
  const viewSolutions = document.getElementById('viewSolutions');

  // Tajweed View Elements
  const tajweedTopicBar = document.getElementById('tajweedTopicBar');
  const tajweedList = document.getElementById('tajweedList');
  const tajweedPrevTopicBtn = document.getElementById('tajweedPrevTopicBtn');
  const tajweedNextTopicBtn = document.getElementById('tajweedNextTopicBtn');

  // Words View Elements
  const searchInput = document.getElementById('searchInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  const alphabetBar = document.getElementById('alphabetBar');
  const dictionaryList = document.getElementById('dictionaryList');

  // Rules View Elements
  const ruleUnitBar = document.getElementById('ruleUnitBar');
  const ruleDialRow = document.getElementById('ruleDialRow');
  const ruleDialBar = document.getElementById('ruleDialBar');
  const rulePrevDialBtn = document.getElementById('rulePrevDialBtn');
  const ruleNextDialBtn = document.getElementById('ruleNextDialBtn');
  const ruleStepper = document.getElementById('ruleStepper');
  const rulePrevStepBtn = document.getElementById('rulePrevStepBtn');
  const ruleStepperInfo = document.getElementById('ruleStepperInfo');
  const ruleNextStepBtn = document.getElementById('ruleNextStepBtn');
  const rulesList = document.getElementById('rulesList');

  // Ayahs (Translations) View Elements
  const ayahUnitBar = document.getElementById('ayahUnitBar');
  const ayahPageSelect = document.getElementById('ayahPageSelect');
  const ayahQuizToggleBtn = document.getElementById('ayahQuizToggleBtn');
  const ayahQuizToggleLabel = document.getElementById('ayahQuizToggleLabel');
  const ayahDialRow = document.getElementById('ayahDialRow');
  const ayahLessonBar = document.getElementById('ayahLessonBar');
  const ayahPrevLessonBtn = document.getElementById('ayahPrevLessonBtn');
  const ayahNextLessonBtn = document.getElementById('ayahNextLessonBtn');
  const ayahStepper = document.getElementById('ayahStepper');
  const ayahPrevStepBtn = document.getElementById('ayahPrevStepBtn');
  const ayahStepperInfo = document.getElementById('ayahStepperInfo');
  const ayahNextStepBtn = document.getElementById('ayahNextStepBtn');
  const ayahsList = document.getElementById('ayahsList');

  // Header & Global Controls
  const langSwitcher = document.getElementById('langSwitcher');
  const toggleUrduBtn = document.getElementById('toggleUrduBtn');
  const toggleEnglishBtn = document.getElementById('toggleEnglishBtn');
  const backToTopBtn = document.getElementById('backToTopBtn');

  // Arabic Alphabet list for the Words filter bar
  const ARABIC_ALPHABET = [
    'أ', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 
    'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 
    'ق', 'ك', 'ل', 'م', 'ن', 'هـ', 'و', 'ي'
  ];

  // -------------------------------------------------------------
  // 1. Text Normalization Helpers & Scroll Utility
  // -------------------------------------------------------------
  function escapeHTML(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function formatTranslationWithBraces(str) {
    if (!str) return '';
    const escaped = escapeHTML(str);
    return escaped.replace(/\(([^)]+)\)/g, '<span class="trans-implied">($1)</span>');
  }
  function normalizeEnglish(str) {
    if (!str) return '';
    return str
      .replace(/[āâäĀÂÄ]/g, 'a')
      .replace(/[īîïĪÎÏ]/g, 'i')
      .replace(/[ūûüŪÛÜ]/g, 'u')
      .replace(/[ṣŝṢŜ]/g, 's')
      .replace(/[ḍḌ]/g, 'd')
      .replace(/[ṭṬ]/g, 't')
      .replace(/[ẓẒ]/g, 'z')
      .replace(/[ḥḤ]/g, 'h')
      .toLowerCase()
      .replace(/[\u2018\u2019'`]/g, '')
      .replace(/[^a-z0-9]/g, '')
      .trim();
  }

  function normalizePhoneticTr(str) {
    if (!str) return '';
    return str
      .replace(/[āâäĀÂÄ]/g, 'a')
      .replace(/[īîïĪÎÏ]/g, 'i')
      .replace(/[ūûüŪÛÜ]/g, 'u')
      .replace(/[ḍḌ]/g, 'z')
      .replace(/[ẓẒ]/g, 'z')
      .replace(/[ṣŝṢŜ]/g, 's')
      .replace(/[ṭṬ]/g, 't')
      .replace(/[ḥḤ]/g, 'h')
      .toLowerCase()
      .replace(/[\u2018\u2019'`ʿʾ]/g, '')
      .replace(/[^a-z0-9]/g, '')
      .replace(/dh/g, 'z')
      .replace(/zh/g, 'z')
      .replace(/th/g, 's')
      .replace(/v/g, 'w')
      .replace(/q/g, 'k')
      .replace(/oo/g, 'u')
      .replace(/ee/g, 'i')
      .replace(/aa/g, 'a')
      .replace(/([a-z])\1+/g, '$1')
      .trim();
  }

  function normalizeArabic(str) {
    if (!str) return '';
    return str
      .replace(/[\u064B-\u065F\u0670\u0653\u06D6-\u06ED]/g, '')
      .replace(/[\u0625\u0623\u0622\u0671\u0621]/g, 'ا')
      .replace(/\u06A9/g, '\u0643')
      .replace(/[\u06CC\u0649]/g, '\u064A')
      .replace(/[\u06C1\u0629]/g, '\u0647')
      .replace(/[\s\-\–\—\.\,\;\:\•\/\(\)\[\]\{\}]/g, '')
      .trim();
  }

  function scrollToTopIfScrolled() {
    if (window.scrollY > 40) {
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    }
  }

  // -------------------------------------------------------------
  // 2. Main Tabs Navigation (Tajweed -> Words -> Rules -> Translations)
  // -------------------------------------------------------------
  function initTabs() {
    if (tabTajweedBtn) {
      tabTajweedBtn.addEventListener('click', () => switchTab('tajweed'));
    }
    if (tabWordsBtn) {
      tabWordsBtn.addEventListener('click', () => switchTab('words'));
    }
    if (tabRulesBtn) {
      tabRulesBtn.addEventListener('click', () => switchTab('rules'));
    }
    if (tabAyahsBtn) {
      tabAyahsBtn.addEventListener('click', () => switchTab('ayahs'));
    }
    if (tabSolutionsBtn) {
      tabSolutionsBtn.addEventListener('click', () => switchTab('solutions'));
    }
  }

  function switchTab(tab) {
    activeTab = tab;
    const isTajweed = tab === 'tajweed';
    const isWords = tab === 'words';
    const isRules = tab === 'rules';
    const isAyahs = tab === 'ayahs';
    const isSolutions = tab === 'solutions';

    if (tabTajweedBtn) {
      tabTajweedBtn.classList.toggle('active', isTajweed);
      tabTajweedBtn.setAttribute('aria-selected', isTajweed ? 'true' : 'false');
    }
    if (tabWordsBtn) {
      tabWordsBtn.classList.toggle('active', isWords);
      tabWordsBtn.setAttribute('aria-selected', isWords ? 'true' : 'false');
    }
    if (tabRulesBtn) {
      tabRulesBtn.classList.toggle('active', isRules);
      tabRulesBtn.setAttribute('aria-selected', isRules ? 'true' : 'false');
    }
    if (tabAyahsBtn) {
      tabAyahsBtn.classList.toggle('active', isAyahs);
      tabAyahsBtn.setAttribute('aria-selected', isAyahs ? 'true' : 'false');
    }
    if (tabSolutionsBtn) {
      tabSolutionsBtn.classList.toggle('active', isSolutions);
      tabSolutionsBtn.setAttribute('aria-selected', isSolutions ? 'true' : 'false');
    }

    if (viewTajweed) {
      viewTajweed.style.display = isTajweed ? 'block' : 'none';
    }
    if (viewWords) {
      viewWords.style.display = isWords ? 'block' : 'none';
    }
    if (viewRules) {
      viewRules.style.display = isRules ? 'block' : 'none';
    }
    if (viewAyahs) {
      viewAyahs.style.display = isAyahs ? 'block' : 'none';
    }
    if (viewSolutions) {
      viewSolutions.style.display = isSolutions ? 'block' : 'none';
    }

    updateToggleButtonsUI();
    scrollToTopIfScrolled();

    if (isTajweed) {
      renderTajweed();
    } else if (isWords) {
      renderWords();
    } else if (isRules) {
      renderRules();
    } else if (isAyahs) {
      renderAyahs();
    } else if (isSolutions) {
      renderSolutions();
    }
  }

  // -------------------------------------------------------------
  // 3. Alphabet Bar (Words View)
  // -------------------------------------------------------------
  function initAlphabetBar() {
    if (!alphabetBar) return;
    alphabetBar.innerHTML = '';

    const allBtn = document.createElement('button');
    allBtn.className = 'letter-btn all-btn active';
    allBtn.textContent = 'All';
    allBtn.setAttribute('data-letter', 'ALL');
    allBtn.addEventListener('click', () => setLetterFilter('ALL'));
    alphabetBar.appendChild(allBtn);

    const letterCounts = {};
    wordsCollection.forEach(w => {
      if (w.letter) {
        letterCounts[w.letter] = (letterCounts[w.letter] || 0) + 1;
      }
    });

    ARABIC_ALPHABET.forEach(letter => {
      const btn = document.createElement('button');
      btn.className = 'letter-btn';
      btn.textContent = letter;
      btn.setAttribute('data-letter', letter);
      const count = letterCounts[letter] || 0;
      btn.title = `${letter} (${count} words)`;
      
      if (count === 0) {
        btn.style.opacity = '0.35';
        btn.style.cursor = 'default';
      } else {
        btn.addEventListener('click', () => setLetterFilter(letter));
      }

      alphabetBar.appendChild(btn);
    });
  }

  function setLetterFilter(letter) {
    // Toggle-to-reset: clicking an already active letter resets to 'ALL'
    if (activeLetter === letter && letter !== 'ALL') {
      letter = 'ALL';
    }
    activeLetter = letter;
    document.querySelectorAll('.letter-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-letter') === letter);
    });
    scrollToTopIfScrolled();
    renderWords();
  }

  // -------------------------------------------------------------
  // 4. Tab-Contextual Language Toggles
  // -------------------------------------------------------------
  function updateToggleButtonsUI() {
    const isUr = singleLangMode === 'UR';

    // Language switcher visibility: Visible ONLY on Tajweed tab
    if (langSwitcher) {
      langSwitcher.style.display = activeTab === 'tajweed' ? 'inline-flex' : 'none';
    }

    if (toggleUrduBtn) toggleUrduBtn.classList.toggle('active', isUr);
    if (toggleEnglishBtn) toggleEnglishBtn.classList.toggle('active', !isUr);

    // Rules & Translations are Urdu-only
    document.querySelectorAll('.rule-unit-bar:not(.lesson-unit-bar):not(.sol-unit-bar) .rule-unit-pill').forEach(pill => {
      const uVal = pill.getAttribute('data-unit');
      if (uVal === 'ALL') {
        pill.textContent = 'تمام';
      } else if (uVal) {
        pill.textContent = `یونٹ ${uVal}`;
      }
    });
  }

  function initLanguageToggles() {
    const savedSingleMode = localStorage.getItem('mq_single_lang_mode') || 'UR';
    singleLangMode = savedSingleMode;
    updateToggleButtonsUI();

    if (toggleUrduBtn) {
      toggleUrduBtn.addEventListener('click', () => {
        singleLangMode = 'UR';
        localStorage.setItem('mq_single_lang_mode', singleLangMode);
        updateToggleButtonsUI();
        if (activeTab === 'tajweed') {
          renderTajweed();
        }
      });
    }

    if (toggleEnglishBtn) {
      toggleEnglishBtn.addEventListener('click', () => {
        singleLangMode = 'EN';
        localStorage.setItem('mq_single_lang_mode', singleLangMode);
        updateToggleButtonsUI();
        if (activeTab === 'tajweed') {
          renderTajweed();
        }
      });
    }
  }

  // -------------------------------------------------------------
  // 5. Universal Filtering Engine (Words)
  // -------------------------------------------------------------
  function getFilteredWords() {
    if (!wordsCollection || wordsCollection.length === 0) return [];
    const rawQuery = searchQuery.trim();
    const normEnQuery = normalizeEnglish(rawQuery);
    const phonQuery = normalizePhoneticTr(rawQuery);
    const normArQuery = normalizeArabic(rawQuery);

    if (rawQuery.length === 0) {
      return wordsCollection.filter(w => {
        if (activeLetter !== 'ALL' && w.letter !== activeLetter) return false;
        return true;
      });
    }

    // Bidirectional Al- prefix handling
    let normArQueryWithoutAl = '';
    if (normArQuery.startsWith('ال')) {
      normArQueryWithoutAl = normArQuery.slice(2);
    }
    let normEnQueryWithoutAl = '';
    if (normEnQuery.startsWith('al')) {
      normEnQueryWithoutAl = normEnQuery.slice(2);
    }
    const phonQueryWithoutAl = phonQuery.startsWith('al') ? phonQuery.slice(2) : '';

    const scoredMatches = [];

    wordsCollection.forEach(w => {
      let score = 0;

      // Decompose Arabic word variants
      const normWordFull = normalizeArabic(w.ar);
      let normWordWithoutAl = '';
      if (normWordFull.startsWith('ال')) {
        normWordWithoutAl = normWordFull.slice(2);
      }

      const parts = w.ar.split(/[(\/]/);
      const normWordPrimary = normalizeArabic(parts[0]);
      const normWordParen = parts.length > 1 ? normalizeArabic(parts[1]) : '';

      // Decompose Transliteration variants
      const normTrFull = normalizeEnglish(w.tr);
      let normTrWithoutAl = '';
      if (normTrFull.startsWith('al')) {
        normTrWithoutAl = normTrFull.slice(2);
      }

      const trParts = (w.tr || '').split(/[(\/]/);
      const normTrPrimary = normalizeEnglish(trParts[0]);
      let normTrPrimaryWithoutAl = '';
      if (normTrPrimary.startsWith('al')) {
        normTrPrimaryWithoutAl = normTrPrimary.slice(2);
      }
      const normTrParen = trParts.length > 1 ? normalizeEnglish(trParts[1]) : '';

      const phonTrFull = normalizePhoneticTr(w.tr);
      const phonTrWithoutAl = phonTrFull.startsWith('al') ? phonTrFull.slice(2) : '';
      const phonTrPrimary = normalizePhoneticTr(trParts[0]);
      const phonTrPrimaryWithoutAl = phonTrPrimary.startsWith('al') ? phonTrPrimary.slice(2) : '';
      const phonTrParen = trParts.length > 1 ? normalizePhoneticTr(trParts[1]) : '';

      // Exact match on Arabic or Transliteration (Score: 1000)
      const exactAr = normArQuery.length > 0 && (
        normWordPrimary === normArQuery ||
        (normWordParen && normWordParen === normArQuery) ||
        normWordFull === normArQuery ||
        (normArQueryWithoutAl && normWordFull === normArQueryWithoutAl) ||
        (normWordWithoutAl && normArQuery === normWordWithoutAl)
      );

      const exactTr = normEnQuery.length > 0 && (
        normTrPrimary === normEnQuery ||
        (normTrParen && normTrParen === normEnQuery) ||
        normTrFull === normEnQuery ||
        (normEnQueryWithoutAl && (normTrFull === normEnQueryWithoutAl || normTrPrimary === normEnQueryWithoutAl)) ||
        (normTrWithoutAl && normEnQuery === normTrWithoutAl) ||
        (normTrPrimaryWithoutAl && normEnQuery === normTrPrimaryWithoutAl)
      );

      // Prefix match on Arabic or Transliteration (Score: 500)
      const startsAr = normArQuery.length > 0 && (
        normWordPrimary.startsWith(normArQuery) ||
        (normWordParen && normWordParen.startsWith(normArQuery)) ||
        normWordFull.startsWith(normArQuery) ||
        (normArQueryWithoutAl && normWordFull.startsWith(normArQueryWithoutAl)) ||
        (normWordWithoutAl && normWordWithoutAl.startsWith(normArQuery))
      );

      const startsTr = normEnQuery.length > 0 && (
        normTrPrimary.startsWith(normEnQuery) ||
        (normTrParen && normTrParen.startsWith(normEnQuery)) ||
        normTrFull.startsWith(normEnQuery) ||
        (normEnQueryWithoutAl && (normTrFull.startsWith(normEnQueryWithoutAl) || normTrPrimary.startsWith(normEnQueryWithoutAl))) ||
        (normTrWithoutAl && normTrWithoutAl.startsWith(normEnQuery)) ||
        (normTrPrimaryWithoutAl && normTrPrimaryWithoutAl.startsWith(normEnQuery))
      );

      // Substring match on Arabic or Transliteration (Score: 250)
      const containsAr = normArQuery.length > 0 && (
        normWordFull.includes(normArQuery) ||
        normWordPrimary.includes(normArQuery) ||
        (normWordParen && normWordParen.includes(normArQuery)) ||
        (normArQueryWithoutAl && normWordFull.includes(normArQueryWithoutAl))
      );

      const containsTr = normEnQuery.length > 0 && (
        normTrFull.includes(normEnQuery) ||
        normTrPrimary.includes(normEnQuery) ||
        (normTrParen && normTrParen.includes(normEnQuery)) ||
        (normEnQueryWithoutAl && (normTrFull.includes(normEnQueryWithoutAl) || normTrPrimary.includes(normEnQueryWithoutAl)))
      );

      const exactPhonTr = phonQuery.length > 0 && (
        phonTrPrimary === phonQuery ||
        (phonTrParen && phonTrParen === phonQuery) ||
        phonTrFull === phonQuery ||
        (phonQueryWithoutAl && (phonTrFull === phonQueryWithoutAl || phonTrPrimary === phonQueryWithoutAl)) ||
        (phonTrWithoutAl && phonQuery === phonTrWithoutAl) ||
        (phonTrPrimaryWithoutAl && phonQuery === phonTrPrimaryWithoutAl)
      );

      const startsPhonTr = phonQuery.length > 0 && (
        phonTrPrimary.startsWith(phonQuery) ||
        (phonTrParen && phonTrParen.startsWith(phonQuery)) ||
        phonTrFull.startsWith(phonQuery) ||
        (phonQueryWithoutAl && (phonTrFull.startsWith(phonQueryWithoutAl) || phonTrPrimary.startsWith(phonQueryWithoutAl))) ||
        (phonTrWithoutAl && phonTrWithoutAl.startsWith(phonQuery)) ||
        (phonTrPrimaryWithoutAl && phonTrPrimaryWithoutAl.startsWith(phonQuery))
      );

      const containsPhonTr = phonQuery.length >= 3 && (
        phonTrFull.includes(phonQuery) ||
        phonTrPrimary.includes(phonQuery) ||
        (phonTrParen && phonTrParen.includes(phonQuery)) ||
        (phonQueryWithoutAl && (phonTrFull.includes(phonQueryWithoutAl) || phonTrPrimary.includes(phonQueryWithoutAl)))
      );

      if (exactAr || exactTr) {
        score = 1000;
      } else if (exactPhonTr) {
        score = 900;
      } else if (startsAr || startsTr) {
        score = 500;
      } else if (startsPhonTr) {
        score = 450;
      } else if (containsAr || containsTr) {
        score = 250;
      } else if (containsPhonTr) {
        score = 200;
      } else {
        // Meaning matches (Score: 10)
        const containsEnMeaning = normEnQuery.length >= 3 && w.cleanEn && 
          w.cleanEn.split(/\s+/).some(token => token === normEnQuery || token.startsWith(normEnQuery));
        const normUr = normalizeArabic(w.ur);
        const containsUrMeaning = normArQuery.length >= 3 && 
          normUr.split(/\s+/).some(token => token === normArQuery || token.startsWith(normArQuery));

        if (containsEnMeaning || containsUrMeaning) {
          score = 10;
        }
      }

      if (score > 0) {
        scoredMatches.push({ word: w, score });
      }
    });

    scoredMatches.sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return a.word.idx - b.word.idx;
    });

    return scoredMatches.map(item => item.word);
  }

  // -------------------------------------------------------------
  // 6. Render Words Dictionary List (High-Performance Chunked Infinite Stream)
  // -------------------------------------------------------------
  const WORDS_BATCH_SIZE = 80;
  let wordsRenderedCount = 0;
  let wordsObserver = null;
  let currentFilteredWords = [];

  function createWordCard(w, isUr) {
    const card = document.createElement('article');

    let posClass = 'is-noun';
    let badgeClass = 'badge-noun';
    let badgeText = 'Noun';

    const catStr = w.cat || '';
    if (catStr.includes('حَرْف') || catStr.toLowerCase().includes('part')) {
      posClass = 'is-part';
      badgeClass = 'badge-part';
      badgeText = 'Particle';
    } else if (catStr.includes('عَلَم') || catStr.toLowerCase().includes('prop')) {
      posClass = 'is-prop';
      badgeClass = 'badge-prop';
      badgeText = 'Proper Noun';
    } else if (catStr.includes('فِعْل') || catStr.toLowerCase().includes('verb')) {
      posClass = 'is-verb';
      badgeClass = 'badge-verb';
      badgeText = 'Verb';
    } else if (catStr.includes('صِفَة') || catStr.toLowerCase().includes('adj')) {
      posClass = 'is-adj';
      badgeClass = 'badge-adj';
      badgeText = 'Adjective';
    } else if (catStr.includes('ضَمِير') || catStr.toLowerCase().includes('pron')) {
      posClass = 'is-pron';
      badgeClass = 'badge-pron';
      badgeText = 'Pronoun';
    } else if (catStr.includes('ظَرْف') || catStr.toLowerCase().includes('adv')) {
      posClass = 'is-adv';
      badgeClass = 'badge-adv';
      badgeText = 'Adverb';
    } else if (catStr.includes('اسْم') || catStr.toLowerCase().includes('noun')) {
      posClass = 'is-noun';
      badgeClass = 'badge-noun';
      badgeText = 'Noun';
    }

    card.className = `dict-card ${posClass}`;

    const meaningsHtml = `
      <div class="meaning-urdu" dir="rtl">${w.ur}</div>
      <div class="meaning-en">${w.en || ''}</div>
    `;

    const formattedIdx = String(w.idx).padStart(4, '0');

    card.innerHTML = `
      <div class="card-blend-top">
        <div class="card-blend-right">
          <span class="card-idx">${formattedIdx}</span>
          <div class="card-arabic" dir="rtl" title="${w.ar}">${w.ar}</div>
        </div>
        <div class="card-blend-left">
          <span class="card-tr">${w.tr || ''}</span>
          <span class="card-badge ${badgeClass}">${badgeText}</span>
        </div>
      </div>
      <div class="card-meanings-row">
        ${meaningsHtml}
      </div>
    `;

    return card;
  }

  function appendNextWordsBatch() {
    if (!dictionaryList) return;
    const isUr = singleLangMode === 'UR';
    if (wordsRenderedCount >= currentFilteredWords.length) {
      if (wordsObserver) {
        wordsObserver.disconnect();
        wordsObserver = null;
      }
      const sentinel = document.getElementById('wordsSentinel');
      if (sentinel) sentinel.remove();
      return;
    }

    const nextBatch = currentFilteredWords.slice(wordsRenderedCount, wordsRenderedCount + WORDS_BATCH_SIZE);
    const fragment = document.createDocumentFragment();
    nextBatch.forEach(w => {
      fragment.appendChild(createWordCard(w, isUr));
    });

    const sentinel = document.getElementById('wordsSentinel');
    if (sentinel) {
      dictionaryList.insertBefore(fragment, sentinel);
    } else {
      dictionaryList.appendChild(fragment);
    }

    wordsRenderedCount += nextBatch.length;

    if (wordsRenderedCount >= currentFilteredWords.length) {
      if (wordsObserver) {
        wordsObserver.disconnect();
        wordsObserver = null;
      }
      if (sentinel) sentinel.remove();
    }
  }

  function renderWords() {
    if (!dictionaryList) return;
    if (wordsObserver) {
      wordsObserver.disconnect();
      wordsObserver = null;
    }

    currentFilteredWords = getFilteredWords();
    wordsRenderedCount = 0;

    if (currentFilteredWords.length === 0) {
      dictionaryList.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-text">No matching words found</div>
          <div class="empty-state-hint">Try searching without diacritics (e.g. كتاب, الله), by transliteration, or in English or Urdu.</div>
        </div>
      `;
      return;
    }

    const isUr = singleLangMode === 'UR';
    dictionaryList.innerHTML = '';

    const firstBatch = currentFilteredWords.slice(0, WORDS_BATCH_SIZE);
    const fragment = document.createDocumentFragment();
    firstBatch.forEach(w => {
      fragment.appendChild(createWordCard(w, isUr));
    });
    dictionaryList.appendChild(fragment);
    wordsRenderedCount = firstBatch.length;

    if (wordsRenderedCount < currentFilteredWords.length) {
      const sentinel = document.createElement('div');
      sentinel.id = 'wordsSentinel';
      sentinel.className = 'words-sentinel';
      sentinel.style.gridColumn = '1 / -1';
      sentinel.style.height = '60px';
      sentinel.style.display = 'flex';
      sentinel.style.alignItems = 'center';
      sentinel.style.justifyContent = 'center';
      sentinel.style.color = 'var(--text-muted)';
      sentinel.style.fontSize = '0.8rem';
      dictionaryList.appendChild(sentinel);

      wordsObserver = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) {
          appendNextWordsBatch();
        }
      }, { rootMargin: '400px' });

      wordsObserver.observe(sentinel);
    }
  }

  // -------------------------------------------------------------
  // 7. Multi-Unit Grammar Rules Reference (Units 1 to 5)
  // -------------------------------------------------------------
  function getRulesForCurrentUnit() {
    const unitNum = parseInt(activeRuleUnit, 10);
    return rulesCollection.filter(r => r.unit === unitNum);
  }

  function saveRuleLastPos() {
    try {
      localStorage.setItem('lexicon_rule_pos', JSON.stringify({
        unit: activeRuleUnit,
        index: activeRuleIndex,
        mode: rulesDisplayMode
      }));
    } catch (e) {}
  }

  function loadRuleLastPos() {
    try {
      const raw = localStorage.getItem('lexicon_rule_pos');
      if (!raw) return;
      const pos = JSON.parse(raw);
      if (pos && pos.unit && rulesCollection.some(r => r.unit.toString() === pos.unit.toString())) {
        activeRuleUnit = pos.unit.toString();
        rulesDisplayMode = pos.mode === 'island' ? 'island' : 'all';
        activeRuleIndex = Number.isInteger(pos.index) && pos.index >= 0 ? pos.index : 0;
      }
    } catch (e) {}
  }

  function stepRuleIndex(delta) {
    const unitRules = getRulesForCurrentUnit();
    if (unitRules.length === 0) return;
    if (rulesDisplayMode === 'all') {
      if (delta > 0) {
        rulesDisplayMode = 'island';
        activeRuleIndex = 0;
        renderRules();
        scrollToTopIfScrolled();
      }
      return;
    }
    const nextIdx = activeRuleIndex + delta;
    if (nextIdx >= 0 && nextIdx < unitRules.length) {
      activeRuleIndex = nextIdx;
      renderRules();
      scrollToTopIfScrolled();
    } else if (nextIdx < 0) {
      rulesDisplayMode = 'all';
      renderRules();
      scrollToTopIfScrolled();
    }
  }

  function initRuleFilters() {
    loadRuleLastPos();

    const unitPills = ruleUnitBar ? ruleUnitBar.querySelectorAll('.rule-unit-pill') : [];
    unitPills.forEach(pill => {
      pill.addEventListener('click', () => {
        const targetUnit = pill.getAttribute('data-unit');
        if (targetUnit && targetUnit !== activeRuleUnit) {
          activeRuleUnit = targetUnit;
          activeRuleIndex = 0;
          rulesDisplayMode = 'all';
          scrollToTopIfScrolled();
          renderRules();
        }
      });
    });

    if (ruleDialBar) attachDialSwipe(ruleDialBar);
    if (rulePrevDialBtn) rulePrevDialBtn.addEventListener('click', () => stepRuleIndex(-1));
    if (ruleNextDialBtn) ruleNextDialBtn.addEventListener('click', () => stepRuleIndex(1));
    if (rulePrevStepBtn) rulePrevStepBtn.addEventListener('click', () => stepRuleIndex(-1));
    if (ruleNextStepBtn) ruleNextStepBtn.addEventListener('click', () => stepRuleIndex(1));
  }

  function renderRuleDial(totalRules) {
    if (!ruleDialRow || !ruleDialBar) return;
    if (totalRules === 0) {
      ruleDialRow.style.display = 'none';
      return;
    }
    ruleDialRow.style.display = '';
    ruleDialBar.innerHTML = '';

    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = `sol-dial-pill rule-dial-all ${rulesDisplayMode === 'all' ? 'active' : ''}`;
    allBtn.setAttribute('role', 'tab');
    allBtn.setAttribute('aria-selected', rulesDisplayMode === 'all' ? 'true' : 'false');
    allBtn.textContent = 'تمام';
    allBtn.addEventListener('click', () => {
      if (rulesDisplayMode !== 'all') {
        rulesDisplayMode = 'all';
        scrollToTopIfScrolled();
        renderRules();
      }
    });
    ruleDialBar.appendChild(allBtn);

    for (let i = 0; i < totalRules; i++) {
      const isSelected = rulesDisplayMode === 'island' && activeRuleIndex === i;
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = `sol-dial-pill ${isSelected ? 'active' : ''}`;
      pill.setAttribute('role', 'tab');
      pill.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      pill.textContent = String(i + 1);
      pill.addEventListener('click', () => {
        rulesDisplayMode = 'island';
        activeRuleIndex = i;
        scrollToTopIfScrolled();
        renderRules();
      });
      ruleDialBar.appendChild(pill);
    }

    const activePill = ruleDialBar.querySelector('.sol-dial-pill.active');
    if (activePill) {
      activePill.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
    if (rulePrevDialBtn) rulePrevDialBtn.disabled = rulesDisplayMode === 'all';
    if (ruleNextDialBtn) ruleNextDialBtn.disabled = rulesDisplayMode === 'island' && activeRuleIndex >= totalRules - 1;
  }

  function formatRuleProse(raw) {
    return wrapArabicRuns(escapeHTML(raw || ''));
  }

  function renderRules() {
    if (!rulesList) return;
    const unitRules = getRulesForCurrentUnit();
    const totalRules = unitRules.length;

    if (ruleUnitBar) {
      ruleUnitBar.querySelectorAll('.rule-unit-pill').forEach(pill => {
        const u = pill.getAttribute('data-unit');
        pill.textContent = `یونٹ ${u}`;
        pill.classList.toggle('active', u === activeRuleUnit.toString());
      });
    }

    if (totalRules === 0) {
      renderRuleDial(0);
      if (ruleStepper) ruleStepper.style.display = 'none';
      rulesList.innerHTML = `
        <article class="doc-sheet rules-sheet doc-rtl" dir="rtl" lang="ur">
          <div class="trans-lesson-empty">اس یونٹ کے قواعد دستیاب نہیں۔</div>
        </article>
      `;
      return;
    }

    if (activeRuleIndex < 0) activeRuleIndex = 0;
    if (activeRuleIndex >= totalRules) activeRuleIndex = totalRules - 1;

    saveRuleLastPos();
    renderRuleDial(totalRules);

    const unitTitle = unitRules[0].unitTitleUr || `یونٹ ${activeRuleUnit}`;

    function buildRuleSection(r, idx) {
      const secNum = idx + 1;
      const titleBadge = r.titleUr || '';
      const effectBadge = r.caseEffectUr || '';
      const meaningText = r.primaryMeaningUr || '';
      const expText = r.explanationUr || '';
      const opText = r.operator || '';

      let subRulesHtml = '';
      if (r.subRules && r.subRules.length > 0) {
        subRulesHtml = `
          <div class="doc-subrules-block">
            <span class="doc-subrules-label">اہم نکات:</span>
            <ul class="doc-subrules-list">
              ${r.subRules.map(sr => `
                <li class="doc-subrule-item">
                  <span class="doc-subrule-title">${formatRuleProse(sr.titleUr)}:</span>
                  <span class="doc-subrule-text">${formatRuleProse(sr.textUr)}</span>
                </li>
              `).join('')}
            </ul>
          </div>
        `;
      }

      let examplesHtml = '';
      if (r.examples && r.examples.length > 0) {
        examplesHtml = `
          <div class="doc-examples-block">
            <span class="doc-examples-label">قرآنی امثلہ:</span>
            <div class="doc-examples-flow">
              ${r.examples.map(ex => `
                <div class="doc-example-row">
                  <span class="doc-ex-ar font-ar" dir="rtl" lang="ar">${escapeHTML(ex.ar)}</span>
                  <span class="doc-ex-note">${formatRuleProse(ex.ur)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        `;
      }

      return `
        <section class="doc-section rule-card-island" id="rule-sec-${secNum}">
          <header class="doc-section-header">
            <div class="doc-sec-title-wrap">
              <span class="doc-rule-operator font-ar" dir="rtl" lang="ar">${escapeHTML(opText)}</span>
              <h2 class="doc-rule-title-text">${formatRuleProse(titleBadge)}</h2>
            </div>
          </header>

          <div class="doc-section-body">
            <div class="doc-formula-banner">
              <span class="doc-formula-label">کلیہ:</span>
              <span class="doc-formula-code font-ar" dir="rtl" lang="ar">${escapeHTML(r.formula || '')}</span>
            </div>

            <div class="doc-rule-meta-prose">
              <div class="doc-meta-line"><span class="rule-meta-key">اعرابی اثر:</span> <span class="doc-effect-val">${formatRuleProse(effectBadge)}</span></div>
              <div class="doc-meta-line"><span class="rule-meta-key">مفہوم:</span> <span>${formatRuleProse(meaningText)}</span></div>
            </div>

            <div class="doc-explanation-prose">${formatRuleProse(expText)}</div>

            ${subRulesHtml}
            ${examplesHtml}
          </div>
        </section>
      `;
    }

    function buildRuleOverviewCard(r, idx) {
      const title = r.titleUr || '';
      const effect = r.caseEffectUr || '';
      const meaning = r.primaryMeaningUr || '';
      const opText = r.operator || '';
      const primaryExample = r.examples && r.examples.length > 0 ? r.examples[0] : null;

      let exampleHtml = '';
      if (primaryExample) {
        exampleHtml = `
          <div class="overview-ex-row">
            <span class="overview-ex-ar font-ar" dir="rtl" lang="ar">${escapeHTML(primaryExample.ar)}</span>
            <span class="overview-ex-note">${formatRuleProse(primaryExample.ur)}</span>
          </div>
        `;
      }

      return `
        <article class="rule-overview-card" data-rule-idx="${idx}" title="اس قاعدے کی مکمل تفصیل دیکھیں">
          <header class="rule-overview-header">
            <div class="rule-overview-title-group">
              <span class="rule-overview-op font-ar" dir="rtl" lang="ar">${escapeHTML(opText)}</span>
              <h3 class="rule-overview-title">${formatRuleProse(title)}</h3>
            </div>
            <span class="rule-overview-jump-btn">تفصیل ←</span>
          </header>

          <div class="rule-overview-formula font-ar" dir="rtl" lang="ar">
            ${escapeHTML(r.formula || '')}
          </div>

          <div class="rule-overview-meta-row">
            <div class="rule-overview-meta-item">
              <span class="meta-label">اعرابی اثر:</span>
              <span class="meta-val">${formatRuleProse(effect)}</span>
            </div>
            <div class="rule-overview-meta-item">
              <span class="meta-label">مفہوم:</span>
              <span class="meta-val">${formatRuleProse(meaning)}</span>
            </div>
          </div>

          ${exampleHtml}
        </article>
      `;
    }

    let contentHtml = '';
    if (rulesDisplayMode === 'island') {
      contentHtml = buildRuleSection(unitRules[activeRuleIndex], activeRuleIndex);
    } else {
      contentHtml = `
        <div class="rules-overview-grid">
          ${unitRules.map((r, idx) => buildRuleOverviewCard(r, idx)).join('')}
        </div>
      `;
    }

    rulesList.innerHTML = `
      <article class="doc-sheet rules-sheet doc-rtl" dir="rtl" lang="ur">
        <header class="doc-header simple-doc-header">
          <h1 class="doc-title">${formatRuleProse(unitTitle)}</h1>
          <span class="tajweed-count-label">${totalRules} قواعد</span>
        </header>
        <div class="doc-content-flow">
          ${contentHtml}
        </div>
      </article>
    `;

    if (ruleStepper) {
      if (rulesDisplayMode === 'island') {
        ruleStepper.style.display = 'flex';
        if (rulePrevStepBtn) rulePrevStepBtn.disabled = false;
        if (ruleNextStepBtn) ruleNextStepBtn.disabled = activeRuleIndex >= totalRules - 1;
        if (ruleStepperInfo) ruleStepperInfo.textContent = `قاعدہ ${activeRuleIndex + 1} از ${totalRules}`;
      } else {
        ruleStepper.style.display = 'none';
      }
    }

    rulesList.querySelectorAll('.rule-overview-card').forEach(card => {
      card.addEventListener('click', () => {
        const targetIdx = parseInt(card.getAttribute('data-rule-idx'), 10);
        if (!isNaN(targetIdx)) {
          activeRuleIndex = targetIdx;
          rulesDisplayMode = 'island';
          renderRules();
          scrollToTopIfScrolled();
        }
      });
    });
  }

  // -------------------------------------------------------------
  // 8. Render Tajweed (Single Continuous Document Flow)
  // -------------------------------------------------------------
  function applyTajweedLeadLabel(html, opts = {}) {
    if (opts.isTopic) return html;
    if (opts.isNote) {
      return html.replace(/^(Rule:|قاعدہ:)(\s+)([^(.\n]+?)(\s*\(|$)/,
        '<span class="tj-note-prefix">$1</span>$2<span class="tj-lead-label">$3</span>$4');
    }
    return html.replace(/^([^:(.\n]{2,25})(\s*\([^)]+\))?(:)(\s+)/, (_, term, gloss = '', colon, space) => {
      const glossHtml = gloss ? `<span class="tj-lead-gloss">${gloss}</span>` : '';
      return `<span class="tj-lead-label">${term}</span>${glossHtml}${colon}${space}`;
    });
  }

  function formatTajweedText(raw, isUr, opts = {}) {
    if (!raw) return '';
    let html = escapeHTML(raw);

    if (!isUr) {
      // Unwrap raw ASCII quotes around Arabic letters/phrases before wrapping all Arabic runs
      html = html.replace(/&#039;([\u0600-\u06FF\u064B-\u065F\u0670\s]+)&#039;/g, '$1');
      html = html.replace(/(^|[\s(])&#039;([^&#\n]{1,30})&#039;(?=$|[\s.,;:)])/g, '$1‘$2’');
      html = applyTajweedLeadLabel(html, opts);
      // English LTR: wrap EVERY Arabic character/letter/word run in Amiri
      html = html.replace(/([\u0600-\u06FF\u064B-\u065F\u0670ـ]+(?:[\s،,]+[\u0600-\u06FF\u064B-\u065F\u0670ـ]+)*)/g,
        '<span class="tj-ar-inline" lang="ar" dir="rtl">$1</span>');
      return html;
    }

    // Wrap single standalone Arabic letters that were quoted (e.g. 'ق', 'ل')
    html = html.replace(/&#039;([\u0600-\u06FF])&#039;/g, '<span class="tj-ar-inline" lang="ar" dir="rtl">$1</span>');

    // Unwrap quoted vocalized Arabic words or multi-word phrases (e.g. 'جَوَّدَ', 'قُطْبُ جَدٍّ', 'اللَّه')
    // so the vocalized-Arabic pass wraps the entire phrase once without nested spans.
    html = html.replace(/&#039;([\u0600-\u06FF\u064B-\u065F\u0670\s]*[\u064B-\u064F\u0651-\u065F\u0670][\u0600-\u06FF\u064B-\u065F\u0670\s]*)&#039;/g, '$1');

    // Convert remaining standalone single-quoted Urdu phrases (e.g. 'بہتر، خوبصورت یا عمدہ بنانا') to curly quotes
    html = html.replace(/(^|[\s(])&#039;([^&#\n]{1,40})&#039;(?=$|[\s.,;:۔)])/g, '$1‘$2’');

    // Lead-in contrast for concise term labels (or rule name in notes)
    html = applyTajweedLeadLabel(html, opts);

    // Urdu RTL: wrap parenthesized single Arabic letters (with optional diacritics), diacritic marks, and comma-separated 1-letter lists
    html = html.replace(/\(([\u0600-\u06FF][\u064B-\u065F\u0670]*(?:\s*[،,]\s*[\u0600-\u06FF][\u064B-\u065F\u0670]*)+)(\s+وغیرہ)?\)/g,
      '(<span class="tj-ar-inline" lang="ar" dir="rtl">$1</span>$2)');
    html = html.replace(/\(([\u0600-\u06FF][\u064B-\u065F\u0670]*|[ـ][\u064B-\u065F\u0670]+(?:\s+[ـ][\u064B-\u065F\u0670]+)*)\)/g,
      '(<span class="tj-ar-inline" lang="ar" dir="rtl">$1</span>)');

    // Urdu RTL: wrap vocalized Arabic words/phrases (excluding bare final kasrah \u0650 used in Urdu izafat,
    // and excluding words containing Urdu-only letters like پ، ٹ، چ، ڈ، ڑ، ژ، ک، گ، ں، ھ، ہ، ے such as پُر or کبریٰ)
    const arWord = '(?![\\u0600-\\u06FF\\u064B-\\u065F\\u0670ـ]*[\\u0679\\u067E\\u0686\\u0688\\u0691\\u0698\\u06A9\\u06AF\\u06BA\\u06BE\\u06C1\\u06D2])[\\u0600-\\u06FF\\u0670ـ]+[\\u064B-\\u064F\\u0651-\\u065F\\u0670][\\u0600-\\u06FF\\u064B-\\u065F\\u0670ـ]*';
    const arPhraseRe = new RegExp(`(^|[\\s(])(${arWord}(?:\\s+${arWord})*)`, 'g');
    html = html.replace(arPhraseRe, '$1<span class="tj-ar-inline" lang="ar" dir="rtl">$2</span>');

    return html;
  }

  function renderTajweed() {
    if (!tajweedList || tajweedCollection.length === 0) return;
    const isUr = singleLangMode === 'UR';
    const docTitle = isUr ? 'علمِ تجوید: بنیادی قواعد و مخارج' : 'Tajweed: Core Rules & Articulation Points';

    if (tajweedTopicBar) {
      tajweedTopicBar.setAttribute('dir', isUr ? 'rtl' : 'ltr');
      tajweedTopicBar.setAttribute('lang', isUr ? 'ur' : 'en');
      tajweedTopicBar.innerHTML = '';
      tajweedCollection.forEach((item, idx) => {
        const secNum = idx + 1;
        const label = isUr ? (item.badgeUr || item.titleUr) : (item.badgeEn || item.titleEn);
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = `tajweed-topic-pill ${idx === 0 ? 'active' : ''}`;
        pill.textContent = label;
        pill.addEventListener('click', () => {
          tajweedTopicBar.querySelectorAll('.tajweed-topic-pill').forEach(p => p.classList.remove('active'));
          pill.classList.add('active');
          const target = document.getElementById(`tajweed-sec-${secNum}`);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        tajweedTopicBar.appendChild(pill);
      });
    }

    const sectionsHtml = tajweedCollection.map((item, idx) => {
      const secNum = idx + 1;
      const title = isUr ? item.titleUr : item.titleEn;
      const topic = isUr ? item.topicUr : item.topicEn;
      const points = isUr ? item.pointsUr : item.pointsEn;
      
      let topicHtml = topic ? `<div class="doc-topic"><p>${formatTajweedText(topic, isUr, { isTopic: true })}</p></div>` : '';

      let pointsHtml = '';
      if (points && points.length > 0) {
        if (item.isOrdered) {
          pointsHtml = `
            <ol class="doc-ordered-list">
              ${points.map(pt => `<li class="doc-ordered-item">${formatTajweedText(pt, isUr)}</li>`).join('')}
            </ol>
          `;
        } else {
          pointsHtml = `
            <ul class="doc-points-list">
              ${points.map(pt => `<li class="doc-point-item">${formatTajweedText(pt, isUr)}</li>`).join('')}
            </ul>
          `;
        }
      }

      let examplesHtml = '';
      if (item.examples && item.examples.length > 0) {
        const exTitle = isUr ? 'قرآنی امثلہ:' : 'Quranic Examples:';
        examplesHtml = `
          <div class="doc-examples-block">
            <span class="doc-examples-label">${exTitle}</span>
            <div class="doc-examples-flow">
              ${item.examples.map(ex => {
                const note = isUr ? (ex.noteUr || ex.noteEn || '') : (ex.noteEn || ex.noteUr || '');
                return `
                  <div class="doc-example-row">
                    <span class="doc-ex-ar font-ar" dir="rtl" lang="ar">${escapeHTML(ex.ar)}</span>
                    <span class="doc-ex-note">${formatTajweedText(note, isUr, { isNote: true })}</span>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `;
      }

      return `
        <section class="doc-section" id="tajweed-sec-${secNum}">
          <header class="doc-section-header">
            <h2 class="doc-sec-title">${escapeHTML(title)}</h2>
          </header>
          <div class="doc-section-body">
            ${topicHtml}
            ${pointsHtml}
            ${examplesHtml}
          </div>
        </section>
      `;
    }).join('<hr class="doc-divider">');

    tajweedList.innerHTML = `
      <article class="doc-sheet tajweed-sheet ${isUr ? 'doc-rtl' : 'doc-ltr'}" dir="${isUr ? 'rtl' : 'ltr'}" lang="${isUr ? 'ur' : 'en'}">
        <header class="doc-header simple-doc-header">
          <h1 class="doc-title">${escapeHTML(docTitle)}</h1>
        </header>
        <div class="doc-content-flow">
          ${sectionsHtml}
        </div>
      </article>
    `;
  }

  function initTajweedSkipper() {
    if (tajweedNextTopicBtn) {
      tajweedNextTopicBtn.addEventListener('click', () => {
        if (!tajweedList) return;
        const sections = Array.from(tajweedList.querySelectorAll('.doc-section'));
        const nextSec = sections.find(sec => {
          const rect = sec.getBoundingClientRect();
          return rect.top > 120;
        });
        if (nextSec) {
          nextSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (sections.length > 0) {
          sections[sections.length - 1].scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }

    if (tajweedPrevTopicBtn) {
      tajweedPrevTopicBtn.addEventListener('click', () => {
        if (!tajweedList) return;
        const sections = Array.from(tajweedList.querySelectorAll('.doc-section'));
        const prevSec = sections.slice().reverse().find(sec => {
          const rect = sec.getBoundingClientRect();
          return rect.top < -30;
        });
        if (prevSec) {
          prevSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    }
  }

  // -------------------------------------------------------------
  // 9. Translations & Quranic Phrases View
  // -------------------------------------------------------------
  function getAyahUnitLessons(unitStr) {
    const uNum = parseInt(unitStr, 10);
    if (uNum === 4) {
      return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
    }
    if (solutionsManifest && Array.isArray(solutionsManifest.units)) {
      const uObj = solutionsManifest.units.find(u => u.unit === uNum);
      if (uObj && Array.isArray(uObj.lessons) && uObj.lessons.length > 0) {
        return uObj.lessons.map(l => l.lesson).sort((a, b) => a - b);
      }
    }
    const unitItems = translationsByUnit[uNum] || [];
    return [...new Set(unitItems.map(t => t.lesson))].sort((a, b) => a - b);
  }

  function stepAyahLesson(delta) {
    const lessons = getAyahUnitLessons(activeAyahUnit);
    if (lessons.length === 0) return;
    const curIdx = lessons.indexOf(parseInt(activeAyahLesson, 10));
    const nextIdx = curIdx + delta;
    if (nextIdx >= 0 && nextIdx < lessons.length) {
      activeAyahLesson = lessons[nextIdx].toString();
      scrollToTopIfScrolled();
      renderAyahs();
    }
  }

  function saveAyahLastPos() {
    try {
      localStorage.setItem('lexicon_ayah_pos', JSON.stringify({
        unit: activeAyahUnit,
        lesson: activeAyahLesson
      }));
    } catch (e) {}
  }

  function loadAyahLastPos() {
    try {
      const raw = localStorage.getItem('lexicon_ayah_pos');
      if (!raw) return;
      const pos = JSON.parse(raw);
      if (pos && pos.unit && ['1', '2', '3', '4', '5'].includes(pos.unit.toString())) {
        activeAyahUnit = pos.unit.toString();
        if (pos.lesson) activeAyahLesson = pos.lesson.toString();
      }
    } catch (e) {}
  }

  function initAyahFilters() {
    if (!ayahUnitBar) return;
    loadAyahLastPos();

    const unitPills = ayahUnitBar.querySelectorAll('.rule-unit-pill');
    unitPills.forEach(pill => {
      pill.addEventListener('click', () => {
        const targetUnit = pill.getAttribute('data-unit');
        if (targetUnit && targetUnit !== activeAyahUnit) {
          activeAyahUnit = targetUnit;
          const lessons = getAyahUnitLessons(activeAyahUnit);
          activeAyahLesson = lessons.length > 0 ? lessons[0].toString() : '1';
          unitPills.forEach(p => p.classList.toggle('active', p.getAttribute('data-unit') === activeAyahUnit));
          scrollToTopIfScrolled();
          renderAyahs();
        }
      });
    });

    if (ayahLessonBar) {
      let isDown = false, startX = 0, scrollStart = 0, didDrag = false;
      ayahLessonBar.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        isDown = true;
        didDrag = false;
        startX = e.clientX;
        scrollStart = ayahLessonBar.scrollLeft;
        ayahLessonBar.classList.add('is-dragging');
      });
      window.addEventListener('pointermove', (e) => {
        if (!isDown) return;
        const dx = e.clientX - startX;
        if (Math.abs(dx) > 4) didDrag = true;
        if (didDrag) ayahLessonBar.scrollLeft = scrollStart - dx;
      });
      const stopDrag = () => {
        if (!isDown) return;
        isDown = false;
        ayahLessonBar.classList.remove('is-dragging');
        if (didDrag) {
          setTimeout(() => { didDrag = false; }, 0);
        }
      };
      window.addEventListener('pointerup', stopDrag);
      window.addEventListener('pointercancel', stopDrag);
      ayahLessonBar.addEventListener('click', (e) => {
        if (didDrag) {
          e.preventDefault();
          e.stopPropagation();
        }
      }, true);
    }

    if (ayahPrevLessonBtn) ayahPrevLessonBtn.addEventListener('click', () => stepAyahLesson(-1));
    if (ayahNextLessonBtn) ayahNextLessonBtn.addEventListener('click', () => stepAyahLesson(1));
    if (ayahPrevStepBtn) ayahPrevStepBtn.addEventListener('click', () => stepAyahLesson(-1));
    if (ayahNextStepBtn) ayahNextStepBtn.addEventListener('click', () => stepAyahLesson(1));

    if (ayahPageSelect) {
      ayahPageSelect.addEventListener('change', () => {
        const val = ayahPageSelect.value;
        if (!val) return;
        const parts = val.split(':');
        if (parts.length !== 2) return;
        activeAyahLesson = parts[0];
        ayahPageSelect.value = '';
        renderAyahs(parts[1]);
      });
    }

    if (ayahQuizToggleBtn) {
      const eyeSvg = '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>';
      const eyeOffSvg = '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/>';
      ayahQuizToggleBtn.addEventListener('click', () => {
        ayahQuizMode = !ayahQuizMode;
        if (viewAyahs) viewAyahs.classList.toggle('trans-quiz-active', ayahQuizMode);
        ayahQuizToggleBtn.classList.toggle('active', ayahQuizMode);
        ayahQuizToggleBtn.setAttribute('aria-pressed', ayahQuizMode ? 'true' : 'false');
        if (ayahQuizToggleLabel) {
          ayahQuizToggleLabel.textContent = ayahQuizMode ? 'تراجم دکھائیں' : 'تراجم چھپائیں';
        }
        const iconEl = ayahQuizToggleBtn.querySelector('.sol-quiz-icon');
        if (iconEl) iconEl.innerHTML = ayahQuizMode ? eyeSvg : eyeOffSvg;
        if (!ayahQuizMode && ayahsList) {
          ayahsList.querySelectorAll('.ayah-urdu-text.revealed, .chunk-meaning-ur.revealed').forEach(el => el.classList.remove('revealed'));
        }
        updateAyahQuizBanner();
      });
    }

    if (ayahsList) {
      ayahsList.addEventListener('click', (e) => {
        const fbTrigger = e.target.closest('[data-open-feedback]');
        if (fbTrigger && openFeedbackBtn) {
          openFeedbackBtn.click();
          return;
        }
        if (!ayahQuizMode) return;
        const resetBtn = e.target.closest('.sol-quiz-reset-btn');
        if (resetBtn) {
          ayahsList.querySelectorAll('.ayah-urdu-text.revealed, .chunk-meaning-ur.revealed').forEach(el => el.classList.remove('revealed'));
          updateAyahQuizBanner();
          return;
        }
        const tile = e.target.closest('.ayah-chunk-tile');
        if (tile) {
          const gloss = tile.querySelector('.chunk-meaning-ur');
          if (gloss) {
            gloss.classList.toggle('revealed');
            updateAyahQuizBanner();
          }
          return;
        }
        const fullUrdu = e.target.closest('.ayah-urdu-text');
        if (fullUrdu) {
          fullUrdu.classList.toggle('revealed');
          updateAyahQuizBanner();
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (activeTab !== 'ayahs') return;
      if (feedbackModal && feedbackModal.classList.contains('is-open')) return;
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button') return;
      if (e.code === 'Space' && ayahQuizToggleBtn) {
        e.preventDefault();
        ayahQuizToggleBtn.click();
      }
    });
  }

  function populateAyahPageSelect(unitItems) {
    if (!ayahPageSelect) return;
    const seen = new Set();
    const entries = [];
    (unitItems || []).forEach(item => {
      if (!item.bookPage || !item.lesson) return;
      const key = `${item.lesson}:${item.bookPage}`;
      if (!seen.has(key)) {
        seen.add(key);
        entries.push({ lesson: item.lesson, bookPage: item.bookPage, key });
      }
    });
    entries.sort((a, b) => (a.bookPage - b.bookPage) || (a.lesson - b.lesson));
    const optsHtml = ['<option value="">صفحہ پر جائیں</option>']
      .concat(entries.map(e => `<option value="${e.key}">صفحہ ${e.bookPage} · سبق ${e.lesson}</option>`))
      .join('');
    ayahPageSelect.innerHTML = optsHtml;
    ayahPageSelect.disabled = entries.length === 0;
  }

  function updateAyahQuizBanner() {
    const folioQuiz = ayahsList ? ayahsList.querySelector('#ayahFolioQuiz') : null;
    if (!folioQuiz) return;
    if (!ayahQuizMode) {
      folioQuiz.style.display = 'none';
      folioQuiz.innerHTML = '';
      return;
    }
    const allFull = ayahsList.querySelectorAll('.trans-item .ayah-urdu-text');
    if (allFull.length === 0) {
      folioQuiz.style.display = 'none';
      folioQuiz.innerHTML = '';
      return;
    }
    const revealedFull = ayahsList.querySelectorAll('.trans-item .ayah-urdu-text.revealed').length;
    const revealedChunks = ayahsList.querySelectorAll('.trans-item .chunk-meaning-ur.revealed').length;
    folioQuiz.style.display = 'inline-flex';
    folioQuiz.innerHTML = `<span class="sol-quiz-hint">تراجم پوشیدہ ہیں</span><span class="sol-quiz-dot" aria-hidden="true">·</span><span class="sol-quiz-count">${revealedFull} / ${allFull.length}</span>${(revealedFull > 0 || revealedChunks > 0) ? '<button type="button" class="sol-quiz-reset-btn">سب چھپائیں</button>' : ''}`;
  }

  function renderAyahDial(lessons, populatedSet) {
    if (!ayahDialRow || !ayahLessonBar) return;
    if (!lessons || lessons.length === 0) {
      ayahDialRow.style.display = 'none';
      return;
    }
    ayahDialRow.style.display = '';
    ayahLessonBar.innerHTML = '';
    const activeNum = parseInt(activeAyahLesson, 10);
    lessons.forEach(lNum => {
      const isSelected = lNum === activeNum;
      const isEmpty = populatedSet && !populatedSet.has(lNum);
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = `sol-dial-pill ${isSelected ? 'active' : ''}${isEmpty ? ' is-empty' : ''}`;
      pill.setAttribute('role', 'tab');
      pill.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      if (isEmpty) pill.setAttribute('title', 'اس سبق سے کوئی ترجمہ شامل نہیں');
      pill.textContent = String(lNum);
      pill.addEventListener('click', () => {
        if (activeAyahLesson !== lNum.toString()) {
          activeAyahLesson = lNum.toString();
          scrollToTopIfScrolled();
          renderAyahs();
        }
      });
      ayahLessonBar.appendChild(pill);
    });
    const activePill = ayahLessonBar.querySelector('.sol-dial-pill.active');
    if (activePill) {
      requestAnimationFrame(() => {
        activePill.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
      });
    }
    const idx = lessons.indexOf(activeNum);
    if (ayahPrevLessonBtn) ayahPrevLessonBtn.disabled = idx <= 0;
    if (ayahNextLessonBtn) ayahNextLessonBtn.disabled = idx < 0 || idx >= lessons.length - 1;
  }

  function renderAyahs(scrollToPage) {
    if (!ayahsList) return;

    if (ayahUnitBar) {
      const unitPills = ayahUnitBar.querySelectorAll('.rule-unit-pill');
      unitPills.forEach(p => p.classList.toggle('active', p.getAttribute('data-unit') === activeAyahUnit));
    }

    const uNum = parseInt(activeAyahUnit, 10);
    saveAyahLastPos();

    if (!Array.isArray(translationsByUnit[uNum])) {
      if (ayahPageSelect) ayahPageSelect.disabled = true;
      const allLessonsPending = getAyahUnitLessons(activeAyahUnit);
      if (allLessonsPending.length > 0 && !allLessonsPending.includes(parseInt(activeAyahLesson, 10))) {
        activeAyahLesson = allLessonsPending[0].toString();
      }
      renderAyahDial(allLessonsPending, null);
      if (ayahStepper) ayahStepper.style.display = 'none';
      ayahsList.innerHTML = `
        <article class="doc-sheet trans-sheet doc-rtl" dir="rtl" lang="ur">
          <div class="trans-loading-state">یونٹ ${uNum} لوڈ ہو رہا ہے...</div>
        </article>
      `;
      ensureTranslationsUnitLoaded(uNum)
        .then(() => {
          if (parseInt(activeAyahUnit, 10) === uNum) {
            renderAyahs(scrollToPage);
          }
        })
        .catch(() => {
          if (parseInt(activeAyahUnit, 10) === uNum) {
            ayahsList.innerHTML = `
              <article class="doc-sheet trans-sheet doc-rtl" dir="rtl" lang="ur">
                <div class="trans-loading-state">یونٹ لوڈ نہیں ہو سکا۔</div>
              </article>
            `;
          }
        });
      return;
    }

    const unitItems = translationsByUnit[uNum] || [];
    populateAyahPageSelect(unitItems);

    if (unitItems.length === 0) {
      if (ayahDialRow) ayahDialRow.style.display = 'none';
      if (ayahStepper) ayahStepper.style.display = 'none';
      ayahsList.innerHTML = `
        <article class="doc-sheet trans-sheet doc-rtl" dir="rtl" lang="ur">
          <div class="empty-state">
            <span class="under-construction-badge">زیرِ تدوین</span>
            <div class="empty-state-text">یونٹ ${activeAyahUnit} کے تراجم ابھی شامل نہیں</div>
            <div class="empty-state-hint">اس یونٹ کے تراجم فی الحال دستیاب نہیں۔</div>
          </div>
        </article>
      `;
      return;
    }

    const allLessons = getAyahUnitLessons(activeAyahUnit);
    const populatedSet = new Set(unitItems.map(t => t.lesson));
    if (allLessons.length > 0 && !allLessons.includes(parseInt(activeAyahLesson, 10))) {
      activeAyahLesson = allLessons[0].toString();
    }

    renderAyahDial(allLessons, populatedSet);

    const items = unitItems.filter(t => t.lesson.toString() === activeAyahLesson);
    const sheetFootHtml = `
      <footer class="trans-sheet-foot">
        اگر اس سبق سے کچھ رہ گیا ہو تو <button type="button" class="trans-foot-link" data-open-feedback>بتائیں</button>۔
      </footer>
    `;

    if (items.length === 0) {
      ayahsList.innerHTML = `
        <article class="doc-sheet trans-sheet doc-rtl" dir="rtl" lang="ur">
          <header class="trans-sheet-head">
            <span>یونٹ ${activeAyahUnit} · سبق ${activeAyahLesson}</span>
            <div class="sol-folio-quiz" id="ayahFolioQuiz" style="display: none;"></div>
            <span>0 تراجم</span>
          </header>
          <div class="trans-lesson-empty">اس سبق سے یہاں کچھ شامل نہیں۔</div>
          ${sheetFootHtml}
        </article>
      `;
    } else {
      let lastPage = null;
      const rowsHtml = items.map(item => {
        let dividerHtml = '';
        if (item.bookPage && item.bookPage !== lastPage) {
          dividerHtml = `<div class="trans-page-divider" data-divider-page="${item.bookPage}"><span class="trans-page-divider-label">صفحہ ${item.bookPage}</span></div>`;
          lastPage = item.bookPage;
        }

        const hasChunks = item.chunks && item.chunks.length > 0;
        let chunksHtml = '';
        if (hasChunks) {
          const chunkTiles = item.chunks.map(c => `
            <div class="ayah-chunk-tile">
              <span class="chunk-ar font-ar" dir="rtl" lang="ar">${escapeHTML(c.ar || '')}</span>
              <span class="chunk-meaning-ur" dir="rtl">${escapeHTML(c.ur || '')}</span>
            </div>
          `).join('');
          const hasEllipsis = item.hasEllipsis || (item.arabic && item.arabic.trim().endsWith('...'));
          const ellipsisHtml = hasEllipsis ? '<span class="chunk-ellipsis" aria-hidden="true">…</span>' : '';
          chunksHtml = `<div class="ayah-chunks-wrap" dir="rtl">${chunkTiles}${ellipsisHtml}</div>`;
        }

        const arabicHeroHtml = hasChunks ? '' : `
          <div class="ayah-arabic-hero font-ar" dir="rtl" lang="ar">
            ${escapeHTML(item.arabic)}
          </div>
        `;

        let pageTagHtml = '';
        if (item.bookPage && item.bookNum) {
          pageTagHtml = `<span class="trans-item-page">صفحہ ${item.bookPage} · نمبر ${item.bookNum}</span>`;
        } else if (item.bookPage) {
          pageTagHtml = `<span class="trans-item-page">صفحہ ${item.bookPage}</span>`;
        } else if (item.bookNum) {
          pageTagHtml = `<span class="trans-item-page">نمبر ${item.bookNum}</span>`;
        }

        return `
          ${dividerHtml}
          <div class="trans-item" id="${item.id}" data-page="${item.bookPage || ''}">
            ${arabicHeroHtml}
            ${chunksHtml}
            <div class="trans-urdu-row" dir="rtl">
              <div class="ayah-urdu-text" dir="rtl">${formatTranslationWithBraces(item.urdu)}</div>
              ${pageTagHtml}
            </div>
          </div>
        `;
      }).join('');

      ayahsList.innerHTML = `
        <article class="doc-sheet trans-sheet doc-rtl" dir="rtl" lang="ur">
          <header class="trans-sheet-head">
            <span>یونٹ ${activeAyahUnit} · سبق ${activeAyahLesson}</span>
            <div class="sol-folio-quiz" id="ayahFolioQuiz" style="display: none;"></div>
            <span>${items.length} تراجم</span>
          </header>
          <div class="trans-items-flow">
            ${rowsHtml}
          </div>
          ${sheetFootHtml}
        </article>
      `;
    }

    updateAyahQuizBanner();

    if (scrollToPage) {
      const targetEl = ayahsList.querySelector(`.trans-page-divider[data-divider-page="${scrollToPage}"]`)
        || ayahsList.querySelector(`.trans-item[data-page="${scrollToPage}"]`);
      if (targetEl) {
        requestAnimationFrame(() => {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    }

    if (ayahStepper) {
      const lIdx = allLessons.indexOf(parseInt(activeAyahLesson, 10));
      ayahStepper.style.display = 'flex';
      if (ayahPrevStepBtn) ayahPrevStepBtn.disabled = lIdx <= 0;
      if (ayahNextStepBtn) ayahNextStepBtn.disabled = lIdx < 0 || lIdx >= allLessons.length - 1;
      if (ayahStepperInfo) ayahStepperInfo.textContent = `سبق ${activeAyahLesson}`;
    }
  }

  // -------------------------------------------------------------
  // 10. Search Event Handling (Words View)
  // -------------------------------------------------------------
  function initSearchEvents() {
    if (!searchInput) return;
    let debounceTimer;

    searchInput.addEventListener('input', e => {
      clearTimeout(debounceTimer);
      const val = e.target.value;
      if (clearSearchBtn) {
        clearSearchBtn.style.display = val.length > 0 ? 'inline-flex' : 'none';
      }

      if (val.length > 0 && activeLetter !== 'ALL') {
        activeLetter = 'ALL';
        document.querySelectorAll('.letter-btn').forEach(btn => {
          btn.classList.toggle('active', btn.getAttribute('data-letter') === 'ALL');
        });
      }

      scrollToTopIfScrolled();

      debounceTimer = setTimeout(() => {
        searchQuery = val;
        renderWords();
      }, 80);
    });

    if (clearSearchBtn) {
      clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        searchInput.focus();
        scrollToTopIfScrolled();
        renderWords();
      });
    }

    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (document.activeElement === searchInput) {
          searchInput.value = '';
          searchQuery = '';
          if (clearSearchBtn) clearSearchBtn.style.display = 'none';
          searchInput.blur();
          scrollToTopIfScrolled();
          renderWords();
        }
      } else if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
        e.preventDefault();
        if (activeTab === 'words') {
          searchInput.focus();
          searchInput.select();
        }
      }
    });
  }

  // -------------------------------------------------------------
  // 11. Anti-Copy Protection
  // -------------------------------------------------------------
  function initAntiCopy() {
    const isEditable = (el) => Boolean(el && el.closest && el.closest('input, textarea, [contenteditable="true"]'));

    ['copy', 'cut', 'contextmenu', 'selectstart', 'dragstart'].forEach(evt => {
      document.addEventListener(evt, e => {
        if (!isEditable(e.target)) {
          e.preventDefault();
        }
      });
    });

    document.addEventListener('keydown', e => {
      if (isEditable(e.target)) return;
      if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'a', 's', 'u'].includes((e.key || '').toLowerCase())) {
        e.preventDefault();
      }
    });
  }

  // -------------------------------------------------------------
  // 13. Floating Back to Top Button
  // -------------------------------------------------------------
  function initMobileDesktopHint() {
    const hint = document.getElementById('mobileDesktopHint');
    const dismissBtn = document.getElementById('dismissMobileHintBtn');
    if (!hint) return;
    try {
      if (sessionStorage.getItem('lexicon_hide_mobile_hint') === '1') {
        hint.classList.add('is-dismissed');
      }
    } catch (e) {}
    if (dismissBtn) {
      dismissBtn.addEventListener('click', () => {
        hint.classList.add('is-dismissed');
        try { sessionStorage.setItem('lexicon_hide_mobile_hint', '1'); } catch (e) {}
      });
    }
  }

  function initFeedbackModal() {
    const openBtn = document.getElementById('openFeedbackBtn');
    const modal = document.getElementById('feedbackModal');
    const closeBtn = document.getElementById('closeFeedbackBtn');
    const cancelBtn = document.getElementById('cancelFeedbackBtn');
    const form = document.getElementById('feedbackForm');
    const locationLine = document.getElementById('fbLocationLine');
    const catGrid = document.getElementById('fbCategoryGrid');
    const detailsInput = document.getElementById('fbDetails');
    const contactInput = document.getElementById('fbContact');
    const statusEl = document.getElementById('fbStatus');
    const submitBtn = document.getElementById('submitFeedbackBtn');
    const externalLink = document.getElementById('fbExternalLink');
    if (!openBtn || !modal || !form) return;

    const FORM_ACTION = 'https://docs.google.com/forms/d/e/1FAIpQLSfgOW-zkFYycHsKgAz1iDJDUSrlEeOkuzFRxcpQuCSQMJ1bFw/formResponse';
    const FORM_VIEW = 'https://docs.google.com/forms/d/e/1FAIpQLSfgOW-zkFYycHsKgAz1iDJDUSrlEeOkuzFRxcpQuCSQMJ1bFw/viewform?usp=pp_url';
    const ENTRY_LOC = 'entry.1604168138';
    const ENTRY_CAT = 'entry.1960758449';
    const ENTRY_DETAILS = 'entry.1691487054';
    const ENTRY_CONTACT = 'entry.94233387';

    let selectedCat = 'Translation';

    const getCurrentLocation = () => {
      if (activeTab === 'solutions') {
        const flat = getUnitFlatPages(activeSolUnit);
        const cur = flat.find(p => p.key === activeSolPageKey);
        const pageNum = cur ? cur.bookPage : '';
        return `Solutions · Unit ${activeSolUnit} · Lesson ${activeSolLesson}${pageNum ? ` · Page ${pageNum}` : ''}`;
      }
      if (activeTab === 'ayahs') {
        return `Translations · Unit ${activeAyahUnit} · Lesson ${activeAyahLesson}`;
      }
      if (activeTab === 'rules') {
        return `Rules · Unit ${activeRuleUnit}`;
      }
      if (activeTab === 'words') {
        return `Words${activeLetter && activeLetter !== 'ALL' ? ` · ${activeLetter}` : ''}`;
      }
      return `Tajweed · ${singleLangMode === 'UR' ? 'Urdu' : 'English'}`;
    };

    const syncExternalLink = () => {
      if (!externalLink) return;
      const loc = getCurrentLocation();
      externalLink.href = `${FORM_VIEW}&${ENTRY_LOC}=${encodeURIComponent(loc)}&${ENTRY_CAT}=${encodeURIComponent(selectedCat)}`;
    };

    const openModal = () => {
      if (locationLine) locationLine.textContent = getCurrentLocation();
      if (statusEl) {
        statusEl.textContent = '';
        statusEl.classList.remove('is-error');
      }
      syncExternalLink();
      modal.hidden = false;
      if (detailsInput) detailsInput.focus();
    };

    const closeModal = () => {
      modal.hidden = true;
    };

    openBtn.addEventListener('click', openModal);
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.hidden) {
        closeModal();
      }
    });

    if (catGrid) {
      catGrid.querySelectorAll('.fb-cat-pill').forEach(pill => {
        pill.addEventListener('click', () => {
          selectedCat = pill.getAttribute('data-cat') || 'Translation';
          catGrid.querySelectorAll('.fb-cat-pill').forEach(p => {
            const isActive = p === pill;
            p.classList.toggle('active', isActive);
            p.setAttribute('aria-checked', isActive ? 'true' : 'false');
          });
          syncExternalLink();
        });
      });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const details = detailsInput ? detailsInput.value.trim() : '';
      if (!details) {
        if (statusEl) {
          statusEl.textContent = 'Please add a short description first.';
          statusEl.classList.add('is-error');
        }
        if (detailsInput) detailsInput.focus();
        return;
      }

      const loc = getCurrentLocation();
      const contact = contactInput ? contactInput.value.trim() : '';
      const body = new URLSearchParams();
      body.append(ENTRY_LOC, loc);
      body.append(ENTRY_CAT, selectedCat);
      body.append(ENTRY_DETAILS, details);
      if (contact) body.append(ENTRY_CONTACT, contact);

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending...';
      }
      if (statusEl) {
        statusEl.textContent = '';
        statusEl.classList.remove('is-error');
      }

      try {
        await fetch(FORM_ACTION, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: body.toString()
        });
        if (statusEl) statusEl.textContent = 'Thank you — report received.';
        form.reset();
        setTimeout(() => {
          closeModal();
          if (statusEl) statusEl.textContent = '';
        }, 1100);
      } catch (err) {
        if (statusEl) {
          statusEl.textContent = 'Could not send directly. Please use "Open in Google Forms".';
          statusEl.classList.add('is-error');
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Send';
        }
      }
    });
  }

  function initBackToTop() {
    if (!backToTopBtn) return;

    window.addEventListener('scroll', () => {
      if (window.scrollY > 300) {
        backToTopBtn.classList.add('visible');
      } else {
        backToTopBtn.classList.remove('visible');
      }
    });

    backToTopBtn.addEventListener('click', () => {
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    });
  }

  // -------------------------------------------------------------
  // 14. Mobile Swipe Gestures
  // -------------------------------------------------------------
  let touchStartX = 0;
  let touchStartY = 0;
  let touchEndX = 0;
  let touchEndY = 0;

  function initSwipeGestures() {
    const mainContainer = document.querySelector('.container') || document.body;
    let swipeIgnored = false;

    const isInsideHorizontalScroller = (target) => {
      if (!target || !target.closest) return false;
      if (target.closest('.sol-table-wrap, table, .sol-dial-track, .tajweed-topic-bar, .main-tabs, #alphabetBar, .filter-select, .rule-unit-bar')) {
        return true;
      }
      let el = target;
      while (el && el !== mainContainer && el !== document.body) {
        if (el.scrollWidth > el.clientWidth + 2) return true;
        el = el.parentElement;
      }
      return false;
    };

    mainContainer.addEventListener('touchstart', (e) => {
      if (isInsideHorizontalScroller(e.target)) {
        swipeIgnored = true;
        return;
      }
      swipeIgnored = false;
      touchStartX = e.changedTouches[0].clientX;
      touchStartY = e.changedTouches[0].clientY;
    }, { passive: true });

    mainContainer.addEventListener('touchend', (e) => {
      if (swipeIgnored || isInsideHorizontalScroller(e.target)) {
        swipeIgnored = false;
        return;
      }
      touchEndX = e.changedTouches[0].clientX;
      touchEndY = e.changedTouches[0].clientY;
      handleSwipe();
    }, { passive: true });
  }

  function handleSwipe() {
    const deltaX = touchEndX - touchStartX;
    const deltaY = touchEndY - touchStartY;

    if (Math.abs(deltaX) > 55 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
      const currentIndex = TAB_ORDER.indexOf(activeTab);
      if (currentIndex === -1) return;

      if (deltaX < 0) {
        // Swipe left -> Next tab
        if (currentIndex < TAB_ORDER.length - 1) {
          switchTab(TAB_ORDER[currentIndex + 1]);
        }
      } else {
        // Swipe right -> Previous tab
        if (currentIndex > 0) {
          switchTab(TAB_ORDER[currentIndex - 1]);
        }
      }
    }
  }

  // -------------------------------------------------------------
  // 15. Solutions View (Pure Urdu RTL Unit > Lesson > Page)
  // -------------------------------------------------------------
  const solUnitBar = document.getElementById('solUnitBar');
  const solLessonBar = document.getElementById('solLessonBar');
  const solPageBar = document.getElementById('solPageBar');
  const solSearchInput = document.getElementById('solSearchInput');
  const solClearSearchBtn = document.getElementById('solClearSearchBtn');
  const solQuizToggleBtn = document.getElementById('solQuizToggleBtn');
  const solQuizToggleLabel = document.getElementById('solQuizToggleLabel');
  const solutionsContent = document.getElementById('solutionsContent');
  const solPrevPageBtn = document.getElementById('solPrevPageBtn');
  const solStepperInfo = document.getElementById('solStepperInfo');
  const solNextPageBtn = document.getElementById('solNextPageBtn');
  const solTopPrevBtn = document.getElementById('solTopPrevBtn');
  const solTopNextBtn = document.getElementById('solTopNextBtn');
  const solPrevLessonBtn = document.getElementById('solPrevLessonBtn');
  const solNextLessonBtn = document.getElementById('solNextLessonBtn');
  const solSearchToggleBtn = document.getElementById('solSearchToggleBtn');
  const solSearchDrawer = document.getElementById('solSearchDrawer');

  function getUnitManifest(uNum) {
    if (!solutionsManifest || !solutionsManifest.units) return null;
    return solutionsManifest.units.find(u => u.unit === uNum) || null;
  }

  function getUnitFlatPages(uNum) {
    const uObj = getUnitManifest(uNum);
    if (!uObj || !uObj.lessons) return [];
    const list = [];
    uObj.lessons.forEach(l => {
      (l.pages || []).forEach(p => list.push(p));
    });
    return list;
  }

  function saveSolLastPos() {
    try {
      localStorage.setItem('mq_sol_last_pos', JSON.stringify({
        unit: activeSolUnit,
        lesson: activeSolLesson,
        pageKey: activeSolPageKey
      }));
    } catch (e) {}
  }

  function loadSolLastPos() {
    try {
      const raw = localStorage.getItem('mq_sol_last_pos');
      if (!raw) return;
      const pos = JSON.parse(raw);
      if (!pos || !pos.unit) return;
      const uObj = getUnitManifest(parseInt(pos.unit, 10));
      if (!uObj) return;
      activeSolUnit = uObj.unit;
      const lObj = (uObj.lessons || []).find(l => l.lesson === parseInt(pos.lesson, 10));
      if (lObj) {
        activeSolLesson = lObj.lesson;
        const pObj = (lObj.pages || []).find(p => p.key === pos.pageKey);
        if (pObj) activeSolPageKey = pObj.key;
      }
    } catch (e) {}
  }

  function getLessonTopicLabel(lObj) {
    const pages = lObj.pages || [];
    if (pages.length === 0) return '';
    const data = solutionsPagesMap[pages[0].key];
    if (!data || !data.title) return '';
    let t = data.title.replace(/^سبق\s*[۰-۹0-9]+\s*[:：\-—]\s*/, '').trim();
    if (t.length > 26) t = t.slice(0, 25) + '…';
    return t;
  }

  function centerDialPill(track, pill) {
    if (!track || !pill) return;
    requestAnimationFrame(() => {
      const tRect = track.getBoundingClientRect();
      const pRect = pill.getBoundingClientRect();
      if (tRect.width === 0) return;
      const delta = (pRect.left + pRect.width / 2) - (tRect.left + tRect.width / 2);
      track.scrollBy({ left: delta, behavior: 'auto' });
    });
  }

  function attachDialSwipe(track) {
    if (!track) return;
    track.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        track.scrollBy({ left: -e.deltaY, behavior: 'auto' });
      }
    }, { passive: false });

    let isDown = false;
    let startX = 0;
    let moved = 0;
    track.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      isDown = true;
      startX = e.clientX;
      moved = 0;
      track.classList.add('is-dragging');
    });
    window.addEventListener('pointermove', (e) => {
      if (!isDown) return;
      const dx = e.clientX - startX;
      startX = e.clientX;
      moved += Math.abs(dx);
      track.scrollBy({ left: -dx, behavior: 'auto' });
    });
    window.addEventListener('pointerup', () => {
      if (!isDown) return;
      isDown = false;
      track.classList.remove('is-dragging');
      if (moved > 6) {
        const suppressClick = (ev) => {
          ev.stopPropagation();
          ev.preventDefault();
        };
        track.addEventListener('click', suppressClick, { capture: true, once: true });
        setTimeout(() => track.removeEventListener('click', suppressClick, { capture: true }), 50);
      }
    });
  }

  function stepSolLesson(delta) {
    const uObj = getUnitManifest(activeSolUnit);
    const lessons = uObj ? (uObj.lessons || []) : [];
    if (lessons.length === 0) return;
    const idx = lessons.findIndex(l => l.lesson === activeSolLesson);
    const nextIdx = idx + delta;
    if (nextIdx >= 0 && nextIdx < lessons.length) {
      const target = lessons[nextIdx];
      const pages = target.pages || [];
      activeSolLesson = target.lesson;
      activeSolPageKey = pages.length > 0 ? pages[0].key : '';
      solSearchQuery = '';
      if (solSearchInput) solSearchInput.value = '';
      if (solClearSearchBtn) solClearSearchBtn.style.display = 'none';
      renderSolutions();
      scrollToTopIfScrolled();
    }
  }

  function renderSolLessonBar() {
    if (!solLessonBar) return;
    const uObj = getUnitManifest(activeSolUnit);
    const lessons = uObj ? (uObj.lessons || []) : [];

    if (lessons.length > 0 && !lessons.some(l => l.lesson === activeSolLesson)) {
      activeSolLesson = lessons[0].lesson;
    }

    const activeIdx = Math.max(0, lessons.findIndex(l => l.lesson === activeSolLesson));
    if (solPrevLessonBtn) solPrevLessonBtn.disabled = activeIdx <= 0;
    if (solNextLessonBtn) solNextLessonBtn.disabled = activeIdx < 0 || activeIdx >= lessons.length - 1;

    solLessonBar.innerHTML = '';
    let activePill = null;
    lessons.forEach((lObj) => {
      const pages = lObj.pages || [];
      const lStr = lObj.lesson < 10 ? `0${lObj.lesson}` : `${lObj.lesson}`;
      const pFirst = pages.length > 0 ? pages[0].bookPage : 0;
      const pLast = pages.length > 0 ? pages[pages.length - 1].bookPage : 0;
      const pRange = pages.length === 1 ? `صفحہ ${pFirst}` : `صفحات ${pFirst}–${pLast}`;
      const topic = getLessonTopicLabel(lObj);
      const isSelected = lObj.lesson === activeSolLesson;

      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = `sol-dial-pill ${isSelected ? 'active' : ''}`;
      pill.textContent = String(lObj.lesson);
      pill.setAttribute('data-lesson', String(lObj.lesson));
      pill.title = topic ? `سبق ${lStr} · ${topic} (${pRange})` : `سبق ${lStr} (${pRange})`;
      pill.addEventListener('click', () => {
        activeSolLesson = lObj.lesson;
        activeSolPageKey = pages.length > 0 ? pages[0].key : '';
        solSearchQuery = '';
        if (solSearchInput) solSearchInput.value = '';
        if (solClearSearchBtn) solClearSearchBtn.style.display = 'none';
        renderSolutions();
        scrollToTopIfScrolled();
      });
      solLessonBar.appendChild(pill);
      if (isSelected) activePill = pill;
    });

    const curLesson = lessons[activeIdx];
    const curPages = curLesson ? (curLesson.pages || []) : [];
    if (curPages.length > 0 && !curPages.some(p => p.key === activeSolPageKey)) {
      activeSolPageKey = curPages[0].key;
    }
    if (activePill) centerDialPill(solLessonBar, activePill);
  }

  function renderSolPageBar() {
    if (!solPageBar) return;
    const flat = getUnitFlatPages(activeSolUnit);
    if (flat.length > 0 && !flat.some(p => p.key === activeSolPageKey)) {
      activeSolPageKey = flat[0].key;
    }

    solPageBar.innerHTML = '';
    let activePill = null;
    flat.forEach((pMeta) => {
      const isSelected = pMeta.key === activeSolPageKey;
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = `sol-dial-pill ${isSelected ? 'active' : ''}`;
      pill.textContent = String(pMeta.bookPage);
      pill.setAttribute('data-page-key', pMeta.key);
      pill.title = `صفحہ ${pMeta.bookPage} · سبق ${pMeta.lesson}`;
      pill.addEventListener('click', () => {
        activeSolLesson = pMeta.lesson;
        activeSolPageKey = pMeta.key;
        solSearchQuery = '';
        if (solSearchInput) solSearchInput.value = '';
        if (solClearSearchBtn) solClearSearchBtn.style.display = 'none';
        renderSolutions();
        scrollToTopIfScrolled();
      });
      solPageBar.appendChild(pill);
      if (isSelected) activePill = pill;
    });
    if (activePill) centerDialPill(solPageBar, activePill);
  }

  function formatDrillPrompt(text) {
    return escapeHTML(text || '').replace(/\*\*(.+?)\*\*/g, '<mark class="sol-hl">$1</mark>');
  }

  function renderSolutionBlock(block) {
    if (!block) return '';
    const headHtml = block.title || block.note ? `
      <div class="sol-section-head">
        ${block.title ? `<h3 class="sol-section-title">${escapeHTML(block.title)}</h3>` : ''}
        ${block.note ? `<p class="sol-section-note">${escapeHTML(block.note)}</p>` : ''}
      </div>
    ` : '';

    if (block.type === 'rule') {
      const pts = (block.points || []).map(p => `<li>${formatTranslationWithBraces(p)}</li>`).join('');
      return `
        <section class="sol-section sol-block-rule">
          ${headHtml}
          <ul class="sol-rule-list">${pts}</ul>
        </section>
      `;
    }

    if (block.type === 'table') {
      const headers = (block.headers || []).map(h => `<th>${escapeHTML(h)}</th>`).join('');
      const answerCols = new Set(block.answerCols || []);
      const rowsHtml = (block.rows || []).map(row => {
        const cells = row.map((cell, idx) => {
          const isAns = answerCols.has(idx);
          const isAr = (block.arabicCols || []).includes(idx);
          if (isAns) {
            return `<td><span class="sol-urdu-answer">${formatTranslationWithBraces(cell)}</span></td>`;
          }
          return `<td class="${isAr ? 'sol-ar-cell' : ''}">${escapeHTML(cell)}</td>`;
        }).join('');
        return `<tr>${cells}</tr>`;
      }).join('');

      return `
        <section class="sol-section sol-block-table">
          ${headHtml}
          <div class="sol-table-wrap">
            <table class="sol-table">
              ${headers ? `<thead><tr>${headers}</tr></thead>` : ''}
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </section>
      `;
    }

    if (block.type === 'phrases') {
      const cards = (block.items || []).map(it => `
        <div class="sol-phrase-card">
          <div class="sol-phrase-ar">${escapeHTML(it.arabic)}</div>
          <div class="sol-urdu-answer">${formatTranslationWithBraces(it.urdu)}</div>
        </div>
      `).join('');
      return `
        <section class="sol-section sol-block-phrases">
          ${headHtml}
          <div class="sol-phrases-grid">${cards}</div>
        </section>
      `;
    }

    if (block.type === 'verses') {
      const cards = (block.items || []).map(it => `
        <div class="sol-verse-card">
          <div class="sol-verse-top">
            ${it.num ? `<span class="sol-verse-num">${escapeHTML(String(it.num))}</span>` : ''}
            <div class="sol-verse-ar">${escapeHTML(it.arabic)}</div>
          </div>
          <div class="sol-urdu-answer">${formatTranslationWithBraces(it.urdu)}</div>
        </div>
      `).join('');
      return `
        <section class="sol-section sol-block-verses">
          ${headHtml}
          <div class="sol-verses-grid">${cards}</div>
        </section>
      `;
    }

    if (block.type === 'drill') {
      const items = (block.items || []).map(it => `
        <div class="sol-drill-item">
          <div class="sol-drill-prompt">${formatDrillPrompt(it.prompt)}</div>
          <div class="sol-urdu-answer">${formatDrillPrompt(it.answer)}</div>
        </div>
      `).join('');
      return `
        <section class="sol-section sol-block-drill">
          ${headHtml}
          <div class="sol-drills-list">${items}</div>
        </section>
      `;
    }

    return '';
  }

  function wrapArabicRuns(escapedText) {
    if (!escapedText) return '';
    // Guard against nested .sol-ar-inline spans by splitting on existing HTML tags / placeholders
    const arChar = '[\\u0621-\\u064A\\u0671-\\u06D3\\u06D6-\\u06EDـ]';
    const arDiac = '[\\u064B-\\u065F\\u0670]';
    const nonKasrahDiac = '[\\u064B-\\u064F\\u0651-\\u0653\\u0655-\\u065F\\u0670]';
    const urduOnly = '[\\u0679\\u067E\\u0686\\u0688\\u0691\\u0698\\u06A9\\u06AF\\u06BA\\u06BE\\u06C1-\\u06C3\\u06CC\\u06D2]';
    // Match a single Arabic word that has NO Urdu-only chars (including Urdu yeh ی),
    // is NOT a bare Urdu adverb whose only diacritic is trailing tanween-alif (e.g. عموماً, مثلاً),
    // and has either a non-kasrah diacritic, a 1-letter+kasrah, or a non-final kasrah (never bare final izafat kasrah).
    const anyLetterOrDiac = '[\\u0621-\\u064A\\u0671-\\u06D3\\u064B-\\u065F\\u0670]';
    const arWord = `(?!${anyLetterOrDiac}*${urduOnly})(?![\\u0621-\\u064A]+\\u0627\\u064B(?!${anyLetterOrDiac}))(?:${arChar}(?:${arChar}|${arDiac})*${nonKasrahDiac}(?:${arChar}|${arDiac})*|${arChar}\\u0650(?=${arChar}|$)(?:${arChar}|${arDiac})*)(?!${anyLetterOrDiac})`;
    const arPhraseRe = new RegExp(`(^|[\\s(])(${arWord}(?:\\s+${arWord})*)`, 'g');
    const parenListRe = /\(([\u0621-\u064A][\u064B-\u065F\u0670]*(?:\s*[،,]\s*[\u0621-\u064A][\u064B-\u065F\u0670]*)+)\)/g;
    const parenSingleRe = /\(([\u0621-\u064A][\u064B-\u065F\u0670]*|[ـ][\u064B-\u065F\u0670]+(?:\s+[ـ][\u064B-\u065F\u0670]+)*|الـ|ون|ات)\)/g;

    return escapedText.split(/(<[^>]+>|%%SOLPH_\d+%%)/g).map((seg, idx) => {
      if (!seg || idx % 2 === 1) return seg;
      let out = seg.replace(parenListRe, '(<span class="sol-ar-inline" lang="ar" dir="rtl">$1</span>)');
      out = out.replace(parenSingleRe, '(<span class="sol-ar-inline" lang="ar" dir="rtl">$1</span>)');
      out = out.replace(arPhraseRe, '$1<span class="sol-ar-inline" lang="ar" dir="rtl">$2</span>');
      return out;
    }).join('');
  }

  function formatSolInline(text) {
    if (!text) return '';
    let html = escapeHTML(text).replace(/\\\*/g, '').replace(/:-\s*$/, ':').replace(/\u2B05/g, '←');
    const placeholders = [];
    const stash = (rendered) => {
      const idx = placeholders.length;
      placeholders.push(rendered);
      return `%%SOLPH_${idx}%%`;
    };

    // 1. Solved inline answers: {{...}} -> .sol-urdu-answer (supports Quiz Mode)
    html = html.replace(/\{\{([\s\S]+?)\}\}/g, (m, inner) => {
      let body = inner
        .replace(/«([^»]+)»/g, '<span class="sol-book-given">$1</span>')
        .replace(/\(([^)]+)\)/g, '<span class="trans-implied">($1)</span>');
      body = wrapArabicRuns(body);
      return stash(`<span class="sol-urdu-answer">${body}</span>`);
    });

    // 2. Textbook pre-solved meanings: «...» -> .sol-book-given (distinct warm-bronze ink without guillemets)
    html = html.replace(/«([^»]+)»/g, (m, inner) => {
      return stash(`<span class="sol-book-given sol-quiz-item">${wrapArabicRuns(inner)}</span>`);
    });

    // 3. Inline Quranic brackets: ﴿...﴾ -> .sol-ayah-inline
    html = html.replace(/(﴿[^﴾]+﴾)/g, (m, inner) => {
      const highlighted = inner
        .replace(/==([\s\S]+?)==/g, '<mark class="sol-hl">$1</mark>')
        .replace(/\*\*([\s\S]+?)\*\*/g, '<mark class="sol-hl sol-hl-given">$1</mark>');
      return stash(`<span class="sol-ayah-inline" lang="ar" dir="rtl">${highlighted}</span>`);
    });

    // 4. Highlighted known words outside brackets: ==...== -> <mark class="sol-hl">
    html = html.replace(/==([\s\S]+?)==/g, (m, inner) => stash(`<mark class="sol-hl">${inner}</mark>`));

    // 5. Bold & Upright Hints (Zero italics in Solutions)
    html = html.replace(/\*\*(.+?)\*\*/g, (m, inner) => `<strong>${wrapArabicRuns(inner)}</strong>`);
    html = html.replace(/\*([^*]+?)\*/g, (m, inner) => `<span class="sol-hint">${wrapArabicRuns(inner)}</span>`);

    // 6. Wrap remaining vocalized Arabic runs in Urdu prose with Amiri font
    html = wrapArabicRuns(html);

    // 7. Restore stashed spans (loop handles nested placeholders cleanly)
    let phGuard = 0;
    while (html.indexOf('%%SOLPH_') !== -1 && phGuard++ < 10) {
      html = html.replace(/%%SOLPH_(\d+)%%/g, (_, idx) => placeholders[Number(idx)]);
    }
    return html;
  }

  function isArabicDominantCell(raw) {
    if (!raw || raw.indexOf('{{') !== -1 || raw.indexOf('«') !== -1) return false;
    // Exclude Urdu-only letters, Urdu yeh+standing-alif (معنیٰ/کبریٰ), and colon-prefixed Urdu labels
    if (/[\u0679\u067E\u0686\u0688\u0691\u0698\u06A9\u06AF\u06BA\u06BE\u06C1-\u06C3\u06D2]|\u06CC\u0670/.test(raw)) return false;
    if (/^\s*[\u0600-\u06FF\s]{2,20}:/.test(raw)) return false;
    // Strip markdown bold/highlight wrappers for checking pure-Arabic structure
    const stripped = raw.replace(/\*\*|==/g, '').trim();
    // Pure Quranic bracket cell (no trailing Urdu prose outside ﴿...﴾)
    if (/^(?:[0-9۰-۹]+[.)]\s*)?﴿[^﴾]+﴾[.۔؟]?$/.test(stripped)) return true;
    // Exclude cells with parenthesized Urdu prose like "(رب ہے)"
    if (/\([^)]*[\u0621-\u06FF]{2,}[^)]*\)/.test(stripped) && !/\((?:[\u0621-\u064A][\u064B-\u065F\u0670]*(?:\s*[،,]\s*[\u0621-\u064A][\u064B-\u065F\u0670]*)*)\)/.test(stripped)) {
      return false;
    }
    // Must contain genuine non-izafat Arabic diacritics or non-final kasrah, and every multi-letter word must be vocalized
    if (!/[\u064B-\u064F\u0651-\u065F\u0670]|[\u0621-\u064A]\u0650[\u0621-\u064A]/.test(stripped)) return false;
    const words = stripped.replace(/[()،,.\d۰-۹]/g, ' ').trim().split(/\s+/).filter(Boolean);
    return words.length > 0 && words.every(w => /[\u064B-\u064F\u0651-\u065F\u0670]|[\u0621-\u064A]\u0650[\u0621-\u064A]/.test(w));
  }

  function renderSolutionMarkdown(md) {
    if (!md) return '';
    let lines = String(md).replace(/\r\n/g, '\n').split('\n');

    // Strip top file-page metadata banner and bottom book footer if present
    while (lines.length > 0 && /^\s*(?:#\s*File Page|---\s*$|یونٹ\s*\d+\s*\|\s*صفحہ|\*\*یونٹ\s*\d+\*\*\s*\|)/.test(lines[0])) {
      lines.shift();
    }
    while (lines.length > 0 && /^\s*(?:---\s*$|\*معلم القرآن|معلم القرآن\s*:)/.test(lines[lines.length - 1])) {
      lines.pop();
    }

    const out = [];
    let i = 0;
    let inExerciseCard = false;

    const closeExerciseCard = () => {
      if (inExerciseCard) {
        out.push('</div>');
        inExerciseCard = false;
      }
    };

    const isBookOnlyLine = (raw) => {
      if (inExerciseCard || !raw || /﴿|سوال\s*[۰-۹0-9]|^\(?[۰-۹0-9]+\)?[\s.)]/.test(raw)) return false;
      return /(?:نیچے\s+(?:رنگین\s+)?لائن\s+لگا|رنگین\s+مارکر|دائرہ\s+لگا\s+لیں|نمایاں\s*\(Highlight\)|باکس\s+میں\s+رکھا\s+گیا\s+ہے|نئے\s+الفاظ\s+کو\s+کسی\s+بھی\s+طریقے\s+سے\s+نمایاں|عکسبندی\s+یا\s+انٹرنیٹ|ورک\s+شیٹس\s+اور\s+ویڈیوز)/.test(raw);
    };

    const isExplanatoryNoteLine = (raw) => {
      if (!raw || !/\{\{/.test(raw)) return false;
      const before = raw.split('{{')[0].replace(/^\s*(?:\*\*|[-*•]\s*)/g, '').trim();
      if (before.length === 0) return true;
      return before.length > 25 && !/[\u064B-\u065F\u0670]/.test(before.slice(0, 12));
    };

    const cleanFormulaUrdu = (s) => String(s || '')
      .trim()
      .replace(/^\*\*([\s\S]+?)\*\*$/, '$1')
      .replace(/^«([^»]+)»$/, '$1')
      .trim();

    const renderFormulaHero = (pairs) => {
      const parts = [];
      pairs.forEach((p, idx) => {
        if (idx > 0) parts.push('<span class="sol-formula-arrow" aria-hidden="true">←</span>');
        const urClean = cleanFormulaUrdu(p.ur);
        parts.push(`
          <div class="sol-formula-item">
            <div class="sol-formula-ar" lang="ar" dir="rtl">${formatSolInline(p.ar)}</div>
            ${urClean ? `<div class="sol-formula-ur">${formatSolInline(urClean)}</div>` : ''}
          </div>
        `);
      });
      return `<div class="sol-formula-hero">${parts.join('')}</div>`;
    };

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      if (/^---+$/.test(trimmed)) {
        closeExerciseCard();
        out.push('<hr class="sol-md-hr">');
        i++;
        continue;
      }

      // Preserve <div align="center"> blocks for centered textbook formulas & titles
      if (/^<div\b[^>]*align=["']?center["']?[^>]*>$/i.test(trimmed)) {
        closeExerciseCard();
        out.push('<div class="sol-md-center">');
        i++;
        continue;
      }
      if (/^<\/div>$/i.test(trimmed)) {
        out.push('</div>');
        i++;
        continue;
      }
      if (/^<div[^>]*>$/i.test(trimmed)) {
        i++;
        continue;
      }

      // Strip duplicate "یونٹ X | سبق Y" or stray "یونٹ X" heading (already shown in .sol-folio-bar)
      if (/^(?:#{1,5}\s*|\*\*)یونٹ\s*[۰-۹0-9]+(?:\s*[|\/]\s*سبق\s*[۰-۹0-9]+)?(?:\*\*)?\s*$/.test(trimmed)) {
        i++;
        continue;
      }

      // Fenced code blocks (e.g. Arabic word-tree diagrams)
      if (trimmed.startsWith('```')) {
        closeExerciseCard();
        i++;
        const rawDiagLines = [];
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          if (lines[i].trim()) rawDiagLines.push(lines[i]);
          i++;
        }
        if (i < lines.length && lines[i].trim().startsWith('```')) i++;
        if (rawDiagLines.length >= 3 && /[↙↓↘]/.test(rawDiagLines[1])) {
          const root = rawDiagLines[0].trim();
          const arBranches = rawDiagLines[2].trim().split(/\s{2,}/).filter(Boolean);
          let urBranches = [];
          if (rawDiagLines[3]) {
            urBranches = rawDiagLines[3].trim().split(/\s{2,}/).filter(Boolean);
            if (urBranches.length < arBranches.length && /\([^)]+\)/.test(rawDiagLines[3])) {
              const parenMatches = rawDiagLines[3].match(/\([^)]+\)/g);
              if (parenMatches && parenMatches.length > 0) urBranches = parenMatches;
            }
          }
          const branchNodes = arBranches.map((ar, idx) => `
            <div class="sol-tree-node">
              <div class="sol-tree-ar" lang="ar" dir="rtl">${formatSolInline(ar)}</div>
              ${urBranches[idx] ? `<div class="sol-tree-ur">${formatSolInline(urBranches[idx])}</div>` : ''}
            </div>
          `).join('');
          out.push(`
            <div class="sol-tree-diagram">
              <div class="sol-tree-root">${formatSolInline(root)}</div>
              <div class="sol-tree-connector" aria-hidden="true"></div>
              <div class="sol-tree-branches" style="--branch-count: ${arBranches.length}">${branchNodes}</div>
            </div>
          `);
        } else if (rawDiagLines.length > 0) {
          out.push(`<div class="sol-diagram-box">${rawDiagLines.map(dl => formatSolInline(dl.trim())).join('<br>')}</div>`);
        }
        continue;
      }

      // Blockquotes & GitHub-style callouts (> [!NOTE], > ...)
      if (trimmed.startsWith('>')) {
        closeExerciseCard();
        const bqLines = [];
        const bqRawLines = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          let bl = lines[i].trim().replace(/^>\s?/, '').trim();
          if (!bl || /^\[!(?:NOTE|IMPORTANT|TIP|WARNING)\]\s*$/i.test(bl) || /^\*\*!\*\*\s*$/.test(bl)) {
            i++;
            continue;
          }
          bl = bl.replace(/^\[!(?:NOTE|IMPORTANT|TIP|WARNING)\]\s*/i, '');
          if (bl) {
            bqRawLines.push(bl);
            bqLines.push(formatSolInline(bl));
          }
          i++;
        }
        if (bqLines.length > 0) {
          if (isBookOnlyLine(bqRawLines.join(' '))) {
            out.push(`<aside class="sol-callout sol-book-only"><span class="sol-book-only-label">کتاب میں:</span>${bqLines.join('<br>')}</aside>`);
          } else {
            out.push(`<aside class="sol-callout">${bqLines.join('<br>')}</aside>`);
          }
        }
        continue;
      }

      // Exercise Question Headings: e.g. **سوال ۱﴾ ...** or ##### سوال ۱ ...
      const qMatch = trimmed.match(/^(?:#{1,5}\s*)?(?:\*\*)?(سوال\s*[۰-۹0-9]+.*)$/);
      if (qMatch) {
        closeExerciseCard();
        let qText = qMatch[1].replace(/\*\*\s*$/, '').trim();
        out.push('<div class="sol-exercise-card">');
        out.push(`<h4 class="sol-q-heading">${formatSolInline(qText)}</h4>`);
        inExerciseCard = true;
        i++;
        continue;
      }

      // Headings
      const hMatch = trimmed.match(/^(#{1,5})\s+(.*)$/);
      if (hMatch) {
        closeExerciseCard();
        if (hMatch[1].length === 2) {
          let nextIdx = i + 1;
          while (nextIdx < lines.length && !lines[nextIdx].trim() && nextIdx <= i + 2) nextIdx++;
          const nextTrimmed = nextIdx < lines.length ? lines[nextIdx].trim() : '';
          if (hMatch[2].includes('|') && /[\u2B05←◄]/.test(hMatch[2]) && nextTrimmed.includes('|')) {
            const arGroups = hMatch[2].split(/\s*\|\s*/);
            const urGroups = nextTrimmed.split(/\s*\|\s*/);
            if (arGroups.length >= 2 && urGroups.length === arGroups.length) {
              const groupHtml = arGroups.map((ag, gIdx) => {
                const arPair = ag.split(/\s*[\u2B05←◄]\s*/);
                const urPair = urGroups[gIdx].split(/\s*[\u2B05←◄]\s*/);
                if (arPair.length === 2 && urPair.length === 2) {
                  return renderFormulaHero([
                    { ar: arPair[0], ur: urPair[0] },
                    { ar: arPair[1], ur: urPair[1] }
                  ]);
                }
                return '';
              }).filter(Boolean);
              if (groupHtml.length === arGroups.length) {
                out.push(`<div class="sol-formula-group">${groupHtml.join('')}</div>`);
                i = nextIdx + 1;
                continue;
              }
            }
          }
          if (/[\u2B05←◄]/.test(hMatch[2]) && nextTrimmed.includes('|')) {
            const arParts = hMatch[2].split(/\s*[\u2B05←◄]\s*/);
            const urParts = nextTrimmed.split(/\s*\|\s*/);
            if (arParts.length >= 2 && urParts.length === arParts.length) {
              out.push(renderFormulaHero(arParts.map((ar, idx) => ({ ar, ur: urParts[idx] }))));
              i = nextIdx + 1;
              continue;
            }
          } else if (/[\u064B-\u065F\u0670]/.test(hMatch[2]) && /^\*\*[\s\S]+\*\*$/.test(nextTrimmed) && !/^\*\*سوال/.test(nextTrimmed)) {
            out.push(renderFormulaHero([{ ar: hMatch[2], ur: nextTrimmed }]));
            i = nextIdx + 1;
            continue;
          }
        }
        const level = Math.min(hMatch[1].length, 4);
        out.push(`<h${level + 2} class="sol-md-h${level}">${formatSolInline(hMatch[2])}</h${level + 2}>`);
        i++;
        continue;
      }

      // Markdown Table
      if (trimmed.startsWith('|') && i + 1 < lines.length && /^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/.test(lines[i + 1])) {
        const parseRow = (rowStr) => {
          let s = rowStr.trim();
          if (s.startsWith('|')) s = s.slice(1);
          if (s.endsWith('|')) s = s.slice(0, -1);
          return s.split('|').map(c => c.trim());
        };
        const headers = parseRow(trimmed);
        i += 2; // skip header & separator
        const bodyRows = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          bodyRows.push(parseRow(lines[i]));
          i++;
        }

        const isFormulaBannerTable =
          bodyRows.length === 1 &&
          (headers.length === 3 || headers.length === 5) &&
          headers.every((h, idx) => (idx % 2 === 1 ? /^[\u2B05←◄→\u27A1]$/.test(h) : h.length > 0));
        if (isFormulaBannerTable) {
          const pairs = [];
          for (let idx = 0; idx < headers.length; idx += 2) {
            pairs.push({ ar: headers[idx], ur: bodyRows[0][idx] || '' });
          }
          out.push(renderFormulaHero(pairs));
          continue;
        }

        const arrowCols = new Set();
        headers.forEach((h, colIdx) => {
          if (h === '' && bodyRows.length > 0) {
            const hasArrow = bodyRows.some(r => /^[\u2B05←◄→\u27A1]$/.test(r[colIdx] || ''));
            const allValid = bodyRows.every(r => {
              const v = r[colIdx] || '';
              return v === '' || /^[\u2B05←◄→\u27A1]$/.test(v);
            });
            if (hasArrow && allValid) arrowCols.add(colIdx);
          }
        });

        const arHeaderCols = new Set();
        headers.forEach((h, colIdx) => {
          const cleanH = (h || '').replace(/\*\*|==/g, '').trim();
          if (/^(?:بغیر اعراب|نامکمل لفظ|حروف|حرف|عربی لفظ(?:\s*\([^)]+\))?|قطعہ)$/.test(cleanH)) {
            arHeaderCols.add(colIdx);
          }
        });

        const isAnswerCol = headers.map((_, colIdx) => {
          const nonEmpty = bodyRows.map(r => (r[colIdx] || '').trim()).filter(Boolean);
          if (nonEmpty.length === 0) return false;
          const braceCount = nonEmpty.filter(v => /^\{\{[\s\S]+\}\}$/.test(v)).length;
          if (braceCount === 0) return false;
          const ansCount = nonEmpty.filter(v => /^(?:\{\{[\s\S]+\}\}|«[^»]+»)$/.test(v)).length;
          return (ansCount / nonEmpty.length) >= 0.6;
        });

        let foldLeadCol = -1;
        let foldPairs = null;
        if (arrowCols.size === 0 && bodyRows.length > 0) {
          if (headers.length >= 4 && headers.length % 2 === 0) {
            const allOddAns = headers.every((_, idx) => (idx % 2 === 1) ? isAnswerCol[idx] : !isAnswerCol[idx]);
            if (allOddAns) {
              foldPairs = [];
              for (let c = 0; c < headers.length; c += 2) foldPairs.push([c, c + 1]);
            }
          } else if (headers.length >= 5 && headers.length % 2 === 1 && !isAnswerCol[0]) {
            const allEvenAns = headers.every((_, idx) => idx === 0 ? true : ((idx % 2 === 0) ? isAnswerCol[idx] : !isAnswerCol[idx]));
            if (allEvenAns) {
              foldLeadCol = 0;
              foldPairs = [];
              for (let c = 1; c < headers.length; c += 2) foldPairs.push([c, c + 1]);
            }
          }
        }

        if (foldPairs) {
          const foldedRowsHtml = bodyRows.map(row => {
            const cells = [];
            if (foldLeadCol === 0) {
              cells.push(`<td class="sol-row-num-col">${formatSolInline(row[0] || '')}</td>`);
            }
            foldPairs.forEach(([pCol, aCol]) => {
              const prompt = (row[pCol] || '').trim();
              const ans = (row[aCol] || '').trim();
              if (!prompt && !ans) {
                cells.push('<td></td>');
                return;
              }
              const isAr = (arHeaderCols.has(pCol) && prompt.indexOf('{{') === -1 && prompt.indexOf('«') === -1) || isArabicDominantCell(prompt);
              cells.push(`<td><div class="sol-cell-stack"><span${isAr ? ' class="sol-ar-cell"' : ''}>${formatSolInline(prompt)}</span>${ans ? `<span>${formatSolInline(ans)}</span>` : ''}</div></td>`);
            });
            return `<tr>${cells.join('')}</tr>`;
          }).join('');
          out.push(`<div class="sol-table-wrap"><table class="sol-table sol-md-table sol-folded-grid"><tbody>${foldedRowsHtml}</tbody></table></div>`);
          continue;
        }

        if (headers.length === 2 && !isAnswerCol[0] && isAnswerCol[1] && bodyRows.some(r => (r[0] || '').includes('﴿'))) {
          const stackedRowsHtml = bodyRows.map(row => {
            const prompt = (row[0] || '').trim();
            const ans = (row[1] || '').trim();
            return `<tr><td><div class="sol-cell-stack sol-ayah-stack"><span class="sol-ar-cell">${formatSolInline(prompt)}</span>${ans ? `<span>${formatSolInline(ans)}</span>` : ''}</div></td></tr>`;
          }).join('');
          out.push(`<div class="sol-table-wrap"><table class="sol-table sol-md-table sol-stacked-ayah-table"><tbody>${stackedRowsHtml}</tbody></table></div>`);
          continue;
        }

        const hasHeaderText = headers.some(h => h.length > 0);
        const theadHtml = hasHeaderText
          ? `<thead><tr>${headers.map((h, colIdx) => `<th${arrowCols.has(colIdx) ? ' class="sol-arrow-col"' : ''}>${formatSolInline(h)}</th>`).join('')}</tr></thead>`
          : '';
        const trHtml = bodyRows.map(row => {
          const tds = headers.map((_, colIdx) => {
            const cell = row[colIdx] !== undefined ? row[colIdx] : '';
            if (arrowCols.has(colIdx)) {
              return `<td class="sol-arrow-col">${cell ? '←' : ''}</td>`;
            }
            const stackMatch = cell.match(/^(.+?)\s+(\{\{[\s\S]+?\}\}|«[^»]+»)$/);
            if (stackMatch && stackMatch[1].trim().length > 0) {
              return `<td><div class="sol-cell-stack"><span>${formatSolInline(stackMatch[1].trim())}</span><span>${formatSolInline(stackMatch[2].trim())}</span></div></td>`;
            }
            const isArColCell = arHeaderCols.has(colIdx) && cell.trim().length > 0 && cell.indexOf('{{') === -1 && cell.indexOf('«') === -1;
            const arClass = (isArColCell || isArabicDominantCell(cell)) ? ' class="sol-ar-cell"' : '';
            return `<td${arClass}>${formatSolInline(cell)}</td>`;
          }).join('');
          return `<tr>${tds}</tr>`;
        }).join('');

        const twoColClass = headers.length === 2 ? ' is-two-col' : '';
        out.push(`<div class="sol-table-wrap"><table class="sol-table sol-md-table${twoColClass}">${theadHtml}<tbody>${trHtml}</tbody></table></div>`);
        continue;
      }

      // Bullet list
      if (/^(?:\*|-|•)\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^(?:\*|-|•)\s+/.test(lines[i].trim())) {
          const rawItem = lines[i].trim().replace(/^(?:\*|-|•)\s+/, '');
          if (!inExerciseCard && isBookOnlyLine(rawItem)) {
            items.push(`<li class="sol-book-only"><span class="sol-book-only-label">کتاب میں:</span>${formatSolInline(rawItem)}</li>`);
          } else if (isExplanatoryNoteLine(rawItem)) {
            items.push(`<li class="sol-quiz-exempt">${formatSolInline(rawItem)}</li>`);
          } else {
            items.push(`<li>${formatSolInline(rawItem)}</li>`);
          }
          i++;
        }
        out.push(`<ul class="sol-md-list">${items.join('')}</ul>`);
        continue;
      }

      // Paragraph (collect consecutive non-special lines)
      const pLines = [];
      const pRawLines = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (!cur || /^---+$/.test(cur) || cur.startsWith('```') || cur.startsWith('>') ||
            /^(?:#{1,5}\s*)?(?:\*\*)?سوال\s*[۰-۹0-9]+/.test(cur) ||
            /^#{1,5}\s+/.test(cur) || /^<\/?div[^>]*>$/i.test(cur) ||
            /^(?:\*|-|•)\s+/.test(cur) || (cur.startsWith('|') && i + 1 < lines.length && /^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/.test(lines[i + 1]))) {
          break;
        }
        pRawLines.push(cur);
        pLines.push(formatSolInline(cur));
        i++;
      }
      if (pLines.length > 0) {
        const pRawText = pRawLines.join(' ');
        if (!inExerciseCard && isBookOnlyLine(pRawText)) {
          out.push(`<p class="sol-md-p sol-book-only"><span class="sol-book-only-label">کتاب میں:</span>${pLines.join('<br>')}</p>`);
        } else if (isExplanatoryNoteLine(pRawText)) {
          out.push(`<p class="sol-md-p sol-quiz-exempt">${pLines.join('<br>')}</p>`);
        } else {
          out.push(`<p class="sol-md-p">${pLines.join('<br>')}</p>`);
        }
      }
    }

    closeExerciseCard();
    return out.join('');
  }

  function stepSolPage(delta) {
    const flat = getUnitFlatPages(activeSolUnit);
    if (flat.length === 0) return;
    const idx = flat.findIndex(p => p.key === activeSolPageKey);
    const nextIdx = idx + delta;
    if (nextIdx >= 0 && nextIdx < flat.length) {
      const target = flat[nextIdx];
      activeSolLesson = target.lesson;
      activeSolPageKey = target.key;
      renderSolutions();
      scrollToTopIfScrolled();
    }
  }

  function renderSolSearchResults() {
    if (!solutionsContent) return;
    const qRaw = solSearchQuery.trim();
    const qAr = normalizeArabic(qRaw);
    const flat = getUnitFlatPages(activeSolUnit);
    const hits = [];

    flat.forEach(pMeta => {
      const data = solutionsPagesMap[pMeta.key];
      if (!data) return;
      if (data.markdown) {
        data.markdown.split('\n').forEach(line => {
          const clean = line.trim();
          if (!clean || /^---+$/.test(clean) || /^\|\s*:?-/.test(clean)) return;
          if (clean.includes(qRaw) || (qAr && normalizeArabic(clean).includes(qAr))) {
            hits.push({ meta: pMeta, snippet: clean.replace(/\{\{|\}\}|==/g, '') });
          }
        });
        return;
      }
      if (!data.blocks) return;
      data.blocks.forEach(b => {
        const texts = [];
        if (b.items) b.items.forEach(it => texts.push(`${it.arabic || ''} ${it.urdu || ''} ${it.prompt || ''} ${it.answer || ''}`));
        if (b.rows) b.rows.forEach(r => texts.push(r.join(' ')));
        if (b.points) b.points.forEach(pt => texts.push(pt));
        texts.forEach(t => {
          if (t.includes(qRaw) || (qAr && normalizeArabic(t).includes(qAr))) {
            hits.push({ meta: pMeta, snippet: t });
          }
        });
      });
    });

    if (hits.length === 0) {
      solutionsContent.innerHTML = `
        <div class="sol-page-header">
          <div class="empty-state-text">یونٹ ${activeSolUnit} میں کوئی نتیجہ نہیں ملا</div>
          <div class="empty-state-hint">کسی دوسرے عربی یا اردو لفظ سے دوبارہ تلاش کریں۔</div>
        </div>
      `;
      return;
    }

    solutionsContent.innerHTML = hits.slice(0, 60).map(h => `
      <div class="sol-search-card" data-jump-key="${escapeHTML(h.meta.key)}" data-jump-lesson="${h.meta.lesson}">
        <div class="sol-search-meta">یونٹ ${h.meta.unit} · سبق ${h.meta.lesson} · کتاب صفحہ ${h.meta.bookPage}</div>
        <div class="sol-urdu-answer">${escapeHTML(h.snippet)}</div>
      </div>
    `).join('');
  }

  function renderSolutions() {
    if (!solutionsContent) return;

    if (solUnitBar) {
      solUnitBar.querySelectorAll('.rule-unit-pill').forEach(p => {
        const u = parseInt(p.getAttribute('data-unit'), 10);
        p.textContent = `یونٹ ${u}`;
        p.classList.toggle('active', u === activeSolUnit);
      });
    }

    attachDialSwipe(solLessonBar);
    attachDialSwipe(solPageBar);
    renderSolLessonBar();
    renderSolPageBar();

    const flat = getUnitFlatPages(activeSolUnit);
    const curIdx = flat.findIndex(p => p.key === activeSolPageKey);
    const curMeta = curIdx >= 0 ? flat[curIdx] : null;
    saveSolLastPos();

    const atStart = curIdx <= 0;
    const atEnd = curIdx < 0 || curIdx >= flat.length - 1;
    if (solPrevPageBtn) solPrevPageBtn.disabled = atStart;
    if (solNextPageBtn) solNextPageBtn.disabled = atEnd;
    if (solTopPrevBtn) solTopPrevBtn.disabled = atStart;
    if (solTopNextBtn) solTopNextBtn.disabled = atEnd;
    if (solStepperInfo && curMeta) {
      solStepperInfo.textContent = `صفحہ ${curMeta.bookPage}`;
    }

    if (!loadedSolUnits.has(activeSolUnit)) {
      const reqUnit = activeSolUnit;
      solutionsContent.innerHTML = `
        <article class="sol-book-page">
          <div class="trans-loading-state">یونٹ ${reqUnit} لوڈ ہو رہا ہے...</div>
        </article>
      `;
      updateSolQuizBanner();
      ensureSolutionsUnitLoaded(reqUnit)
        .then(() => {
          if (activeSolUnit === reqUnit) renderSolutions();
        })
        .catch(() => {
          if (activeSolUnit === reqUnit) {
            solutionsContent.innerHTML = `
              <article class="sol-book-page">
                <div class="trans-loading-state">یونٹ لوڈ نہیں ہو سکا۔</div>
              </article>
            `;
          }
        });
      return;
    }

    if (solSearchQuery.trim().length > 0) {
      renderSolSearchResults();
      updateSolQuizBanner();
      return;
    }

    if (!curMeta) {
      solutionsContent.innerHTML = '';
      updateSolQuizBanner();
      return;
    }

    const pageData = solutionsPagesMap[curMeta.key];
    const folioHtml = `
      <div class="sol-folio-bar">
        <span>یونٹ ${curMeta.unit} · سبق ${curMeta.lesson}</span>
        <div class="sol-folio-quiz" id="solFolioQuiz" style="display: none;"></div>
        <span>صفحہ ${curMeta.bookPage}</span>
      </div>
    `;

    if (!pageData || (!pageData.markdown && (!pageData.blocks || pageData.blocks.length === 0))) {
      solutionsContent.innerHTML = `
        <article class="sol-book-page">
          ${folioHtml}
          <div class="empty-state">
            <span class="under-construction-badge">دستیاب نہیں</span>
            <div class="empty-state-text">یونٹ ${curMeta.unit} · سبق ${curMeta.lesson} · صفحہ ${curMeta.bookPage}</div>
            <div class="empty-state-hint">اس صفحے کا اندراج فی الحال موجود نہیں۔</div>
          </div>
        </article>
      `;
      updateSolQuizBanner();
      return;
    }

    if (pageData.markdown) {
      solutionsContent.innerHTML = `<article class="sol-book-page">${folioHtml}${renderSolutionMarkdown(pageData.markdown)}</article>`;
      updateSolQuizBanner();
      return;
    }

    const blocksHtml = pageData.blocks.map(renderSolutionBlock).join('');
    solutionsContent.innerHTML = `<article class="sol-book-page">${folioHtml}${blocksHtml}</article>`;
    updateSolQuizBanner();
  }

  function updateSolQuizBanner() {
    const folioQuiz = solutionsContent ? solutionsContent.querySelector('#solFolioQuiz') : null;
    if (!folioQuiz) return;
    if (!solQuizMode || solSearchQuery.trim().length > 0) {
      folioQuiz.style.display = 'none';
      folioQuiz.innerHTML = '';
      return;
    }
    const quizSelector = '.sol-book-page .sol-urdu-answer, .sol-book-page .sol-book-given.sol-quiz-item';
    const allQuizItems = Array.from(solutionsContent.querySelectorAll(quizSelector)).filter(el => !el.closest('.sol-quiz-exempt'));
    const total = allQuizItems.length;
    const revealed = allQuizItems.filter(el => el.classList.contains('revealed')).length;
    folioQuiz.style.display = 'inline-flex';
    if (total === 0) {
      folioQuiz.innerHTML = '<span class="sol-quiz-hint">اس صفحے پر کوئی جواب نہیں</span>';
    } else {
      folioQuiz.innerHTML = `<span class="sol-quiz-hint">جوابات پوشیدہ ہیں</span><span class="sol-quiz-dot" aria-hidden="true">·</span><span class="sol-quiz-count">${revealed} / ${total}</span>${revealed > 0 ? '<button type="button" class="sol-quiz-reset-btn">سب چھپائیں</button>' : ''}`;
    }
  }

  function initSolutions() {
    if (!solUnitBar) return;
    loadSolLastPos();

    solUnitBar.querySelectorAll('.rule-unit-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        const u = parseInt(pill.getAttribute('data-unit'), 10);
        if (u && u !== activeSolUnit) {
          activeSolUnit = u;
          const uObj = getUnitManifest(u);
          activeSolLesson = uObj && uObj.lessons && uObj.lessons.length > 0 ? uObj.lessons[0].lesson : 1;
          activeSolPageKey = '';
          solSearchQuery = '';
          if (solSearchInput) solSearchInput.value = '';
          if (solClearSearchBtn) solClearSearchBtn.style.display = 'none';
          renderSolutions();
          scrollToTopIfScrolled();
        }
      });
    });

    if (solSearchToggleBtn && solSearchDrawer) {
      solSearchToggleBtn.addEventListener('click', () => {
        const isOpen = solSearchDrawer.style.display !== 'none';
        solSearchDrawer.style.display = isOpen ? 'none' : 'block';
        solSearchToggleBtn.classList.toggle('active', !isOpen);
        solSearchToggleBtn.setAttribute('aria-expanded', !isOpen ? 'true' : 'false');
        if (!isOpen && solSearchInput) {
          solSearchInput.focus();
        } else if (isOpen && solSearchQuery) {
          solSearchQuery = '';
          if (solSearchInput) solSearchInput.value = '';
          if (solClearSearchBtn) solClearSearchBtn.style.display = 'none';
          renderSolutions();
        }
      });
    }

    if (solSearchInput) {
      solSearchInput.addEventListener('input', (e) => {
        solSearchQuery = e.target.value;
        if (solClearSearchBtn) {
          solClearSearchBtn.style.display = solSearchQuery.length > 0 ? 'inline-flex' : 'none';
        }
        renderSolutions();
      });
    }

    if (solClearSearchBtn) {
      solClearSearchBtn.addEventListener('click', () => {
        solSearchQuery = '';
        if (solSearchInput) solSearchInput.value = '';
        solClearSearchBtn.style.display = 'none';
        renderSolutions();
      });
    }

    if (solQuizToggleBtn) {
      const eyeSvg = '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>';
      const eyeOffSvg = '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/>';
      solQuizToggleBtn.addEventListener('click', () => {
        solQuizMode = !solQuizMode;
        if (viewSolutions) viewSolutions.classList.toggle('sol-quiz-active', solQuizMode);
        solQuizToggleBtn.classList.toggle('active', solQuizMode);
        solQuizToggleBtn.setAttribute('aria-pressed', solQuizMode ? 'true' : 'false');
        if (solQuizToggleLabel) {
          solQuizToggleLabel.textContent = solQuizMode ? 'جوابات دکھائیں' : 'جوابات چھپائیں';
        }
        const iconEl = solQuizToggleBtn.querySelector('.sol-quiz-icon');
        if (iconEl) iconEl.innerHTML = solQuizMode ? eyeSvg : eyeOffSvg;
        if (!solQuizMode && solutionsContent) {
          solutionsContent.querySelectorAll('.sol-urdu-answer.revealed, .sol-book-given.sol-quiz-item.revealed').forEach(el => el.classList.remove('revealed'));
        }
        updateSolQuizBanner();
      });
    }

    if (solutionsContent) {
      solutionsContent.addEventListener('click', (e) => {
        const resetBtn = e.target.closest('.sol-quiz-reset-btn');
        if (resetBtn && solQuizMode) {
          solutionsContent.querySelectorAll('.sol-book-page .sol-urdu-answer.revealed, .sol-book-page .sol-book-given.sol-quiz-item.revealed').forEach(el => el.classList.remove('revealed'));
          updateSolQuizBanner();
          return;
        }
        const ans = e.target.closest('.sol-urdu-answer, .sol-book-given.sol-quiz-item');
        if (ans && solQuizMode && !e.target.closest('.sol-search-card') && !ans.closest('.sol-quiz-exempt')) {
          ans.classList.toggle('revealed');
          updateSolQuizBanner();
          return;
        }
        const jumpCard = e.target.closest('.sol-search-card');
        if (jumpCard) {
          const jKey = jumpCard.getAttribute('data-jump-key');
          const jLesson = parseInt(jumpCard.getAttribute('data-jump-lesson'), 10);
          if (jKey && jLesson) {
            activeSolLesson = jLesson;
            activeSolPageKey = jKey;
            solSearchQuery = '';
            if (solSearchInput) solSearchInput.value = '';
            if (solClearSearchBtn) solClearSearchBtn.style.display = 'none';
            renderSolutions();
            scrollToTopIfScrolled();
          }
        }
      });
    }

    if (solPrevPageBtn) solPrevPageBtn.addEventListener('click', () => stepSolPage(-1));
    if (solNextPageBtn) solNextPageBtn.addEventListener('click', () => stepSolPage(1));
    if (solTopPrevBtn) solTopPrevBtn.addEventListener('click', () => stepSolPage(-1));
    if (solTopNextBtn) solTopNextBtn.addEventListener('click', () => stepSolPage(1));
    if (solPrevLessonBtn) solPrevLessonBtn.addEventListener('click', () => stepSolLesson(-1));
    if (solNextLessonBtn) solNextLessonBtn.addEventListener('click', () => stepSolLesson(1));

    document.addEventListener('keydown', (e) => {
      if (activeTab !== 'solutions') return;
      if (feedbackModal && feedbackModal.classList.contains('is-open')) return;
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepSolPage(1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepSolPage(-1);
      } else if (e.code === 'Space' && solQuizToggleBtn) {
        e.preventDefault();
        solQuizToggleBtn.click();
      }
    });

    attachDialSwipe(solLessonBar);
    attachDialSwipe(solPageBar);
    renderSolLessonBar();
    renderSolPageBar();
  }

  // -------------------------------------------------------------
  // 16. Bootstrap Application
  // -------------------------------------------------------------
  const DEFAULT_TAB_KEY = 'lexicon_default_tab';

  function getSavedDefaultTab() {
    try {
      const saved = localStorage.getItem(DEFAULT_TAB_KEY);
      if (saved && TAB_ORDER.includes(saved)) return saved;
    } catch (e) {}
    return 'words';
  }

  function initDefaultTabPrefs() {
    const openBtn = document.getElementById('openPrefsBtn');
    const popover = document.getElementById('prefsPopover');
    if (!openBtn || !popover) return;

    const pills = popover.querySelectorAll('.prefs-tab-pill');
    const syncPills = (activeKey) => {
      pills.forEach(p => {
        p.classList.toggle('active', p.getAttribute('data-default-tab') === activeKey);
      });
    };

    syncPills(getSavedDefaultTab());

    const closePopover = () => {
      popover.hidden = true;
      openBtn.setAttribute('aria-expanded', 'false');
    };

    openBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = popover.hidden;
      popover.hidden = !willOpen;
      openBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      if (willOpen) syncPills(getSavedDefaultTab());
    });

    pills.forEach(pill => {
      pill.addEventListener('click', () => {
        const tab = pill.getAttribute('data-default-tab');
        if (!tab || !TAB_ORDER.includes(tab)) return;
        try { localStorage.setItem(DEFAULT_TAB_KEY, tab); } catch (e) {}
        syncPills(tab);
        switchTab(tab);
        closePopover();
      });
    });

    document.addEventListener('click', (e) => {
      if (!popover.hidden && !popover.contains(e.target) && e.target !== openBtn) {
        closePopover();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !popover.hidden) {
        closePopover();
      }
    });
  }

  function init() {
    try { localStorage.removeItem('mq_theme'); } catch(e) {}
    initLanguageToggles();
    initTabs();
    initSwipeGestures();
    initAlphabetBar();
    initRuleFilters();
    initAyahFilters();
    initTajweedSkipper();
    initSolutions();
    initSearchEvents();
    initAntiCopy();
    initMobileDesktopHint();
    initFeedbackModal();
    initDefaultTabPrefs();
    initBackToTop();
    switchTab(getSavedDefaultTab());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();




