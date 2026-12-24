/*
 * Spark conversation starter app logic
 *
 * This file defines the data model for conversation prompts and implements
 * the user interface behaviour. The app supports two conversation modes
 * (casual and round robin), two draw modes (quick and deck), multiple
 * themed categories with unique colours, swipe gestures for saving or
 * skipping questions, and a simple scoring mechanism in round robin.
 */

(() => {
    // Heavier questions (grief, conflict, regret...) are left out unless the
    // viewer opts in from the category menu.
    let includeHeavy = false;
    let roundBoth = false;
    // Categories come from questions.js (SPARK_QUESTIONS). Each has a colour,
    // everyday questions, and a separate list of heavier ("sensitive") ones.
    const categories = SPARK_QUESTIONS;

    // Special decks
    const FAV = 'Favorites';
    const MYQ = 'My Questions';
    const FAV_COLOUR = '#d2452a';
    // The viewer's own questions, stored on this device
    let customQuestions = [];
    // The built-in categories ("All categories" means these)
    const BUILT_IN = Object.keys(categories);
    categories[MYQ] = { color: '#a48a68', questions: customQuestions, sensitive: [] };
    const ALL = 'All categories';
    const allSelected = () => BUILT_IN.every(n => selectedCategories.includes(n));

    // Cards already shown, so Back can return to them
    let cardHistory = [];

    // Small storage helpers: storage can be missing or blocked, so never throw
    function store(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* not saved */ }
    }
    function canRemember() {
        try {
            localStorage.setItem('sparkProbe', '1');
            const ok = localStorage.getItem('sparkProbe') === '1';
            localStorage.removeItem('sparkProbe');
            return ok;
        } catch (e) {
            return false;
        }
    }
    function recall(key, fallback) {
        try {
            const v = JSON.parse(localStorage.getItem(key));
            return v === null || v === undefined ? fallback : v;
        } catch (e) {
            return fallback;
        }
    }

    /**
     * Utility: lighten or darken a colour by a percentage. Accepts hex in
     * short or full format. Returns a 6‑char hex string with a leading #.
     */
    function adjustColour(col, amt) {
        let usePound = false;
        let color = col;
        if (color[0] === "#") {
            color = color.slice(1);
            usePound = true;
        }
        // Expand shorthand (#abc) to full form (#aabbcc)
        if (color.length === 3) {
            color = color.split('').map(c => c + c).join('');
        }
        let num = parseInt(color, 16);
        let r = (num >> 16) + amt;
        let g = ((num >> 8) & 0x00FF) + amt;
        let b = (num & 0x0000FF) + amt;
        r = Math.max(Math.min(255, r), 0);
        b = Math.max(Math.min(255, b), 0);
        g = Math.max(Math.min(255, g), 0);
        return (usePound ? "#" : "") + (b | (g << 8) | (r << 16)).toString(16).padStart(6, '0');
    }

    // Application state
    // A set of selected category names; multiple categories can be active
    let selectedCategories = [];
    // The name of the category from which the current question was drawn
    let currentCategoryName = null;
    // The current question text
    let currentQuestion = '';
    // Saved cards: [{ question, category }]
    let favorites = [];

    // Round robin state
    let isRoundMode = false;
    let players = [];
    let scores = {};
    let currentPlayerIndex = 0;
    let timerId = null;
    let remainingTime = 0;

    // Track how many players have answered the current question in Everyone answers mode
    let playersAnsweredForQuestion = 0;

    // Deck of questions drawn from selected categories. Each deck entry is an object
    // with a `category` and `question` property. The deck is shuffled and iterated
    // sequentially to avoid repeating questions until all have been shown. When the
    // deck is exhausted, a new one is built using the current selected categories.
    let currentDeck = [];
    let deckIndex = 0;

    // DOM elements
    const categoryContainer = document.getElementById('categoryContainer');
    // Button that toggles the category dropdown menu. This button displays the current
    // selection state (e.g. "Choose categories" or "2 categories selected") and opens
    // the category menu when clicked.
    const categoryToggleBtn = document.getElementById('categoryToggleBtn');
    const questionArea = document.getElementById('questionArea');
    const questionCard = document.getElementById('questionCard');
    const favoritesSection = document.getElementById('favoritesSection');
    const favoritesList = document.getElementById('favoritesList');
    const prevBtn = document.getElementById('prevBtn');
    const saveBtn = document.getElementById('saveBtn');
    const casualBtn = document.getElementById('casualModeBtn');
    const roundBtn = document.getElementById('roundRobinModeBtn');
    const roundSetup = document.getElementById('roundSetup');
    const roundInfo = document.getElementById('roundInfo');
    const currentPlayerLabel = document.getElementById('currentPlayer');
    const timerDisplay = document.getElementById('timerDisplay');
    const startTimerBtn = document.getElementById('startTimerBtn');
    const addPointBtn = document.getElementById('addPointBtn');
    const scoreboardDiv = document.getElementById('scoreboard');
    const playerNameInput = document.getElementById('playerNameInput');
    const addPlayerBtn = document.getElementById('addPlayerBtn');
    const playerListDiv = document.getElementById('playerList');
    const timerMinusBtn = document.getElementById('timerMinus');
    const timerPlusBtn = document.getElementById('timerPlus');
    const timerValueSpan = document.getElementById('timerValue');
    const startRoundBtn = document.getElementById('startRoundBtn');

    // New elements for favourites controls
    const clearFavoritesBtn = document.getElementById('clearFavoritesBtn');
    const favoritesToggleBtn = document.getElementById('favoritesToggle');

    // Everyone answers control buttons (Next player and New question)
    const nextPlayerBtn = document.getElementById('nextPlayerBtn');
    const newQuestionBtn = document.getElementById('newQuestionBtn');
    const everyoneControlsDiv = document.getElementById('everyoneControls');

    // Additional elements for toggles and info label
    // No casual both toggle: everyone answers is only available in round mode
    const roundBothToggle = document.getElementById('roundBothToggle');
    const infoLabel = document.getElementById('infoLabel');
    // Description element displayed when a mode is selected
    const modeDescriptionDiv = document.getElementById('modeDescription');

    // Timer value in minutes for round mode
    let roundMinutes = 1;

    /**
     * Initialise the application. Create category buttons, load favourites
     * from localStorage and attach event listeners.
     */
    function init() {
        includeHeavy = recall('sparkIncludeHeavy', false) === true;
        customQuestions = recall('sparkMyQuestions', []).filter(q => typeof q === 'string' && q.trim());
        categories[MYQ].questions = customQuestions;
        loadFavorites();
        // Come back to the categories used last time. On a first visit, start
        // with Light & Fun so there's a card to look at straight away.
        // Only offer the tour automatically when this browser can remember
        // it was shown. Where storage doesn't stick (private tabs, some
        // previews) it would otherwise appear on every visit.
        const firstVisit = canRemember() && recall('sparkVisited', false) !== true;
        const saved = recall('sparkCategories', null);
        selectedCategories = (Array.isArray(saved) ? saved : BUILT_IN.slice())
            .filter(n => (n === FAV ? favorites.length > 0 : !!categories[n]));
        // Big Ideas was added later: anyone who had every category on gets it
        // too (once, so turning it off afterwards sticks).
        if (recall('sparkBigIdeasAdded', false) !== true) {
            if (!selectedCategories.includes('Big Ideas') &&
                BUILT_IN.every(n => n === 'Big Ideas' || selectedCategories.includes(n))) {
                selectedCategories.push('Big Ideas');
                store('sparkCategories', selectedCategories);
            }
            store('sparkBigIdeasAdded', true);
        }
        createCategoryButtons();
        updateCategoryLabel();
        attachListeners();
        updateModeDescription();
        if (selectedCategories.length > 0) startCasualSession();
        updateFavoritesVisibility();
        if (isInstalled()) document.body.classList.add('installed');
        feedbackQueue = recall('sparkFeedbackQueue', []);
        if (!Array.isArray(feedbackQueue)) feedbackQueue = [];
        setTimeout(sendFeedback, 3000);
        window.addEventListener('online', sendFeedback);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sendFeedback(); });
        if (location.hash.startsWith('#deck=')) {
            // Someone opened a shared deck: show that instead of the tour
            if (canRemember()) store('sparkVisited', true);
            checkForSharedDeck();
        } else if (firstVisit) {
            store('sparkVisited', true);
            setTimeout(() => startTour(), 700);
        }
    }

    /**
     * Create category buttons based on the categories object. Selecting a
     * category will initialise the question session for the chosen mode.
     */
    function createCategoryButtons() {
        categoryContainer.innerHTML = '';
        // Favorites deck first (only once something is saved), then the
        // categories, then "My Questions" if the viewer wrote any.
        const names = [ALL];
        if (favorites.length > 0) names.push(FAV);
        Object.keys(categories).forEach(n => {
            if (n === MYQ && customQuestions.length === 0) return;
            names.push(n);
        });
        names.forEach(name => {
            const item = document.createElement('div');
            item.classList.add('category-item');
            item.dataset.category = name;
            const isOn = name === ALL ? allSelected() : selectedCategories.includes(name);
            item.classList.toggle('selected', isOn);
            if (name === ALL) item.classList.add('category-all');
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.id = `cat-${name.replace(/\s+/g, '-')}`;
            checkbox.checked = isOn;
            checkbox.addEventListener('change', () => (name === ALL ? selectAll(checkbox.checked) : selectCategory(name)));
            const label = document.createElement('label');
            label.htmlFor = checkbox.id;
            const dot = document.createElement('span');
            dot.className = 'category-dot' + (name === FAV ? ' is-fav' : '') + (name === ALL ? ' is-all' : '');
            if (name !== ALL) dot.style.background = name === FAV ? FAV_COLOUR : categories[name].color;
            label.appendChild(dot);
            label.appendChild(document.createTextNode(
                name === FAV ? `Favorites (${favorites.length})` : name));
            item.appendChild(checkbox);
            item.appendChild(label);
            categoryContainer.appendChild(item);
        });

        // Menu footer: heavier questions opt-in, and writing your own
        const foot = document.createElement('div');
        foot.className = 'category-foot';
        const heavy = document.createElement('label');
        heavy.className = 'toggle';
        heavy.htmlFor = 'includeHeavyToggle';
        heavy.innerHTML = '<input type="checkbox" id="includeHeavyToggle"><span>Include heavier questions</span>';
        foot.appendChild(heavy);
        const heavyNote = document.createElement('p');
        heavyNote.className = 'category-note';
        heavyNote.textContent = 'Loss, regret, family conflict. Off by default.';
        foot.appendChild(heavyNote);
        const write = document.createElement('button');
        write.type = 'button';
        write.id = 'writeOwnBtn';
        write.className = 'text-btn';
        write.textContent = customQuestions.length ? 'Edit your own questions' : 'Write your own questions';
        foot.appendChild(write);
        categoryContainer.appendChild(foot);

        const heavyBox = foot.querySelector('#includeHeavyToggle');
        heavyBox.checked = includeHeavy;
        heavyBox.addEventListener('change', () => {
            includeHeavy = heavyBox.checked;
            store('sparkIncludeHeavy', includeHeavy);
            // Applies from the next card on
            currentDeck = [];
            deckIndex = 0;
        });
        write.addEventListener('click', () => {
            categoryContainer.classList.add('hidden');
            openMyQuestions();
        });
    }

    function updateCategoryLabel() {
        if (!categoryToggleBtn) return;
        if (selectedCategories.length === 0) {
            categoryToggleBtn.textContent = 'Choose categories ▾';
        } else if (allSelected()) {
            const extra = selectedCategories.length - BUILT_IN.length;
            categoryToggleBtn.textContent = extra ? `All categories + ${extra} ▾` : 'All categories ▾';
        } else if (selectedCategories.length === 1) {
            categoryToggleBtn.textContent = `${selectedCategories[0]} ▾`;
        } else {
            categoryToggleBtn.textContent = `${selectedCategories.length} selected ▾`;
        }
    }

    /**
     * Handle category selection. Highlight the selected button and start
     * the session for the current mode. Changing categories resets the
     * deck and resets round state if necessary.
     *
     * @param {string} name Category name
     */
    function selectAll(on) {
        const others = selectedCategories.filter(n => !BUILT_IN.includes(n));
        selectedCategories = on ? BUILT_IN.concat(others) : others;
        createCategoryButtons();
        afterCategoryChange();
    }

    function selectCategory(name) {
        // Toggle category selection: add if not present, remove if present
        const idx = selectedCategories.indexOf(name);
        if (idx >= 0) {
            selectedCategories.splice(idx, 1);
        } else {
            selectedCategories.push(name);
        }
        // Update the checkbox and selected class for each category item
        document.querySelectorAll('#categoryContainer .category-item').forEach(item => {
            const cname = item.dataset.category;
            // Highlight the item if selected. We avoid manually toggling the checkbox
            // state here because programmatically changing `checked` can retrigger
            // the change event in some browsers and cause duplicate toggles.
            item.classList.toggle('selected', selectedCategories.includes(cname));
        });
        const allBox = document.getElementById('cat-All-categories');
        if (allBox) {
            allBox.checked = allSelected();
            allBox.closest('.category-item').classList.toggle('selected', allBox.checked);
        }
        afterCategoryChange();
    }

    function afterCategoryChange() {
        updateCategoryLabel();
        store('sparkCategories', selectedCategories);
        // Rebuild the deck when categories change
        buildDeck();
        // Start casual session or hide question area based on selection and mode
        if (!isRoundMode) {
            if (selectedCategories.length > 0) {
                startCasualSession();
            } else {
                questionArea.classList.add('hidden');
                infoLabel.classList.add('hidden');
                updateFavoritesVisibility();
            }
        }
    }

    /**
     * Start a casual conversation session. Displays the question area and
     * hides round‑specific controls. If no category is selected yet,
     * nothing happens. Otherwise loads the first question.
     */
    function startCasualSession() {
        // Casual mode only runs when there are selected categories
        if (!selectedCategories || selectedCategories.length === 0) {
            questionArea.classList.add('hidden');
            updateFavoritesVisibility();
            return;
        }
        roundSetup.classList.add('hidden');
        roundInfo.classList.add('hidden');
        updateFavoritesVisibility();
        questionArea.classList.remove('hidden');
        // Build a fresh deck and load the first question
        buildDeck();
        loadNextQuestion();
        updateInfoLabel();
    }

    /**
     * Start a round robin session. Requires at least one player and a
     * selected category. Initializes scores, resets deck and timer, and
     * reveals the round info panel.
     */
    function startRoundSession() {
        const err = document.getElementById('roundError');
        const fail = msg => { err.textContent = msg; err.classList.remove('hidden'); };
        if (!selectedCategories || selectedCategories.length === 0) {
            return fail('Choose at least one category first.');
        }
        if (players.length === 0) {
            return fail('Add at least one player.');
        }
        err.classList.add('hidden');
        // Initialise scores and state
        scores = {};
        players.forEach(p => { scores[p] = 0; });
        currentPlayerIndex = 0;
        // Reset the per‑question answer count for Everyone answers mode
        playersAnsweredForQuestion = 0;
        // Hide setup and show panels
        roundSetup.classList.add('hidden');
        favoritesSection.classList.add('hidden');
        questionArea.classList.remove('hidden');
        roundInfo.classList.remove('hidden');
        // Build a fresh deck for the selected categories
        buildDeck();
        // Load first question and update UI
        loadNextQuestion();
        updateCurrentPlayerLabel();
        updateScoreboard();
        updateInfoLabel();
        // Reset timer display
        timerDisplay.textContent = '';
        if (timerId) {
            clearInterval(timerId);
            timerId = null;
        }
    }

    /**
     * Load the next question based on the draw mode. In quick mode a
     * random question is selected each time. In deck mode a shuffled deck
     * of unique questions is built on first use and iterated until
     * exhausted. The card background colour gradient is updated to match
     * the selected category.
     */
    function loadNextQuestion() {
        // If there are no selected categories, do nothing
        if (!selectedCategories || selectedCategories.length === 0) {
            return;
        }
        // If deck is exhausted or uninitialised, build a new one
        if (currentDeck.length === 0 || deckIndex >= currentDeck.length) {
            buildDeck();
        }
        // If deck is still empty after attempting to build it, bail out
        if (currentDeck.length === 0) {
            return;
        }
        // Grab the next question from the deck and advance the index
        showEntry(currentDeck[deckIndex++]);
    }

    /**
     * Put a card on top of the deck. The card it replaces goes into history so
     * Back can bring it back.
     */
    function showEntry(entry, { remember = true } = {}) {
        if (remember && currentQuestion) {
            cardHistory.push({ category: currentCategoryName, question: currentQuestion });
            if (cardHistory.length > 50) cardHistory.shift();
        }
        currentCategoryName = categories[entry.category] ? entry.category : 'Light & Fun';
        currentQuestion = entry.question;
        updateCard();
        updateBackButton();
    }

    function goBack() {
        if (cardHistory.length === 0) return;
        showEntry(cardHistory.pop(), { remember: false });
        questionCard.classList.add('no-anim', 'entering-back');
        requestAnimationFrame(() => {
            void questionCard.offsetWidth;
            questionCard.classList.remove('no-anim');
            requestAnimationFrame(() => questionCard.classList.remove('entering-back'));
        });
    }

    function isSaved(q) {
        return favorites.some(f => f.question === q);
    }
    function updateStar() {
        const saved = !!currentQuestion && isSaved(currentQuestion);
        saveBtn.classList.toggle('is-saved', saved);
        saveBtn.setAttribute('aria-pressed', saved ? 'true' : 'false');
        saveBtn.setAttribute('aria-label', saved ? 'Remove from favorites' : 'Save to favorites');
        saveBtn.title = saved ? 'In Favorites. Tap to remove' : 'Save to favorites (Swipe right)';
    }

    function updateBackButton() {
        const back = document.getElementById('backBtn');
        if (back) back.disabled = cardHistory.length === 0;
    }

    /**
     * Update the question card content and styling. Applies a gradient
     * derived from the selected category colour. Animations are used to
     * smoothly transition the card when skipping or saving.
     *
     * @param {string|null} animationClass Optional CSS class for animation
     */
    function isDark() {
        const theme = document.documentElement.dataset.theme;
        return theme ? theme === 'dark'
            : !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    }

    /**
     * Draw a card (label, question, paper scene) into an element.
     * Skips the work if that element already shows exactly this card.
     */
    function renderCardInto(el, categoryName, question) {
        const key = categoryName + '|' + question + '|' + (isDark() ? 'd' : 'l');
        if (el.dataset.key === key) return;
        el.dataset.key = key;
        el.textContent = '';
        if (!categoryName || !question) return;
        const baseColor = categories[categoryName].color;
        el.style.setProperty('--cat', baseColor);
        const tag = document.createElement('span');
        tag.className = 'card-category';
        tag.textContent = categoryName;
        el.appendChild(tag);
        // Thumbs up/down for the built-in questions (not ones people wrote)
        if (categoryName !== MYQ) {
            el.insertAdjacentHTML('beforeend', RATE_HTML);
        }
        const text = document.createElement('span');
        text.className = 'card-text';
        text.textContent = question;
        el.appendChild(text);
        // Layered paper-cut scene (generated markup, contains no user text)
        if (window.SparkScene) {
            el.insertAdjacentHTML('beforeend',
                window.SparkScene.render(categoryName, baseColor, question, isDark()));
        }
    }

    const THUMB = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 10.5v9H4.2v-9H7Zm2.2 9h7.6a2 2 0 0 0 2-1.6l1.2-6a2 2 0 0 0-2-2.4h-4.3l.7-3.5a1.7 1.7 0 0 0-3.1-1.2L9.2 10.5v9Z"/></svg>';
    const RATE_HTML = '<div class="card-rate">' +
        '<button type="button" class="rate-btn" data-vote="up" aria-label="I like this question" aria-pressed="false">' + THUMB + '</button>' +
        '<button type="button" class="rate-btn rate-down" data-vote="down" aria-label="Not a good question" aria-pressed="false">' + THUMB + '</button>' +
        '</div>';

    // ---------- Anonymous feedback ----------
    /*
     * Thumbs up/down and favorites are counted to improve the questions.
     * Each event sends only: the date, the action, the category and the
     * question text. No names, device details, location or IDs, and never
     * questions people wrote themselves. Events wait on the device until
     * they can be sent (e.g. no signal) and go out in small batches.
     *
     * FEEDBACK_URL is the Google Apps Script web app that writes rows into
     * the Spark feedback sheet (see feedback/SETUP.md). Empty = off.
     */
    const FEEDBACK_URL = 'https://script.google.com/macros/s/AKfycbwWG5Drk1Jp11C8uZHv2gYgGczCQ8jTvZ7cnJDU8XYaFv-BeZRA9zbX9wcWlBHKpVR4/exec';
    let feedbackQueue = [];
    let feedbackTimer = null;

    function isBuiltInQuestion(category, question) {
        const cat = categories[category];
        return category !== MYQ && !!cat &&
            (cat.questions.includes(question) || (cat.sensitive || []).includes(question));
    }
    function track(action, category, question) {
        if (!FEEDBACK_URL || window.self !== window.top) return;   // off, or inside a preview
        if (!isBuiltInQuestion(category, question)) return;      // never send people's own words
        const d = new Date();
        const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        feedbackQueue.push({ d: day, a: action, c: category, q: question });
        if (feedbackQueue.length > 300) feedbackQueue = feedbackQueue.slice(-300);
        store('sparkFeedbackQueue', feedbackQueue);
        clearTimeout(feedbackTimer);
        feedbackTimer = setTimeout(sendFeedback, 4000);
    }
    function sendFeedback() {
        if (!FEEDBACK_URL || !feedbackQueue.length) return;
        if (navigator.onLine === false) return;                  // try again next time
        const batch = feedbackQueue.slice(0, 50);
        const body = JSON.stringify(batch);
        let sent = false;
        try {
            if (navigator.sendBeacon) sent = navigator.sendBeacon(FEEDBACK_URL, new Blob([body], { type: 'text/plain;charset=utf-8' }));
        } catch (e) { sent = false; }
        const done = () => {
            feedbackQueue = feedbackQueue.slice(batch.length);
            store('sparkFeedbackQueue', feedbackQueue);
            if (feedbackQueue.length) feedbackTimer = setTimeout(sendFeedback, 1000);
        };
        if (sent) return done();
        fetch(FEEDBACK_URL, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body })
            .then(done)
            .catch(() => { /* stays queued */ });
    }

    // Thumbs: remembered on this device so the buttons show your choice
    function updateRateButtons() {
        const votes = recall('sparkVotes', {});
        const mine = votes[currentQuestion];
        questionCard.querySelectorAll('[data-vote]').forEach(b => {
            const on = b.dataset.vote === mine;
            b.classList.toggle('is-on', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }
    function vote(dir) {
        if (!currentQuestion) return;
        const votes = recall('sparkVotes', {});
        const prev = votes[currentQuestion];
        if (prev === dir) {
            delete votes[currentQuestion];
            track('un' + dir, currentCategoryName, currentQuestion);
            toast('Vote removed');
        } else {
            if (prev) track('un' + prev, currentCategoryName, currentQuestion);
            votes[currentQuestion] = dir;
            track(dir, currentCategoryName, currentQuestion);
            toast(dir === 'up' ? 'Thanks! Glad that one works' : 'Thanks. That helps improve the questions');
        }
        store('sparkVotes', votes);
        updateRateButtons();
    }

    // ---------- The next card, drawn ahead of time ----------
    // The card peeking out under the top card is the real next question,
    // already drawn, so a swipe reveals it instantly.
    const nextCardEl = document.getElementById('nextCard');
    let nextCardTimer = null;
    function peekNextEntry() {
        if (!selectedCategories.length) return null;
        if (deckIndex >= currentDeck.length) buildDeck();
        return currentDeck[deckIndex] || null;
    }
    function prepareNextCard() {
        if (!nextCardEl) return;
        const e = peekNextEntry();
        if (e) renderCardInto(nextCardEl, categories[e.category] ? e.category : 'Light & Fun', e.question);
        else renderCardInto(nextCardEl, null, null);
    }
    function scheduleNextCard() {
        clearTimeout(nextCardTimer);
        // After the incoming card has settled, so it doesn't compete with the animation
        nextCardTimer = setTimeout(() => {
            if (window.requestIdleCallback) requestIdleCallback(prepareNextCard, { timeout: 600 });
            else prepareNextCard();
        }, 380);
    }

    function updateCard(animationClass = null) {
        if (!animationClass) {
            renderCardInto(questionCard, currentCategoryName, currentQuestion);
            updateStar();
            updateRateButtons();
            scheduleShareImage();
            scheduleNextCard();
        } else {
            // Make sure the card underneath is the one that's coming next.
            // (Everyone Answers keeps the same question after a save.)
            clearTimeout(nextCardTimer);
            if (animationClass === 'slide-right' && isRoundMode && roundBoth) {
                renderCardInto(nextCardEl, currentCategoryName, currentQuestion);
            } else {
                prepareNextCard();
            }
        }
        // Reset animation classes
        questionCard.classList.remove('slide-left', 'slide-right');
        if (animationClass) {
            // Trigger reflow before adding class to restart animation
            void questionCard.offsetWidth;
            questionCard.classList.add(animationClass);
            // After animation ends remove class and progress logic
            setTimeout(() => {
                // Jump the card (no animation) to "underneath the deck", then let it rise
                questionCard.classList.add('no-anim', 'entering');
                questionCard.classList.remove(animationClass);
                requestAnimationFrame(() => {
                    void questionCard.offsetWidth;
                    questionCard.classList.remove('no-anim');
                    requestAnimationFrame(() => questionCard.classList.remove('entering'));
                });
                if (animationClass === 'slide-left') {
                    // Skip/back action
                    if (isRoundMode && roundBoth) {
                        // In Everyone Answers, treat skip as requesting a new question
                        playersAnsweredForQuestion = 0;
                        // Rotate starting player for fairness
                        advancePlayer();
                        loadNextQuestion();
                    } else {
                        // In casual or standard round, skip loads a new question
                        if (isRoundMode && !roundBoth) {
                            advancePlayer();
                        }
                        loadNextQuestion();
                    }
                }
                if (animationClass === 'slide-right') {
                    // Save favourite action
                    saveCurrentQuestion();
                    if (isRoundMode && roundBoth) {
                        // In Everyone Answers, saving does not load a new question
                        // Keep current question; do nothing else
                    } else {
                        // In casual or standard round, save then load new question
                        if (isRoundMode && !roundBoth) {
                            advancePlayer();
                        }
                        loadNextQuestion();
                    }
                }
            }, 300);
        }
    }

    /**
     * Shuffle an array using the Fisher–Yates algorithm.
     * @param {Array} array
     * @returns {Array}
     */
    function shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }

    /**
     * Build a new deck of questions based on the currently selected categories.
     * Each entry in the deck contains the category name and question text. The
     * deck is shuffled to randomise the order. This function resets the
     * deckIndex to 0 so that subsequent calls to loadNextQuestion will draw
     * from the start of the new deck. If no categories are selected the deck
     * will be empty.
     */
    function buildDeck() {
        // Reset deck state
        currentDeck = [];
        deckIndex = 0;
        // Only build when categories are selected
        if (!selectedCategories || selectedCategories.length === 0) return;
        /*
         * To avoid seeing the same question repeatedly across sessions or
         * categories, we deduplicate questions. Some categories include
         * filler prompts repeated to reach 200 items. Without filtering,
         * these duplicates might appear back‑to‑back even after shuffling.
         * We track a set of question strings and only include each unique
         * question once in the deck. This ensures that after you’ve passed
         * a particular prompt, it won’t resurface until all others have
         * been exhausted and the deck is rebuilt.
         */
        const seen = new Set();
        selectedCategories.forEach(name => {
            if (name === FAV) {
                // Favorites keep their own category, scene and colour
                favorites.forEach(f => {
                    if (seen.has(f.question)) return;
                    seen.add(f.question);
                    currentDeck.push({ category: f.category, question: f.question });
                });
                return;
            }
            const cat = categories[name];
            if (!cat || !Array.isArray(cat.questions)) return;
            const pool = includeHeavy
                ? cat.questions.concat(cat.sensitive || [])
                : cat.questions;
            pool.forEach(q => {
                // Skip duplicates
                if (seen.has(q)) return;
                seen.add(q);
                currentDeck.push({ category: name, question: q });
            });
        });
        // Shuffle the deck to randomise order and distribute categories
        currentDeck = shuffleArray(currentDeck.slice());
    }

    /**
     * Save the current question into the favourites list if it isn’t
     * already present. Updates localStorage and the UI list.
     */
    function saveCurrentQuestion() {
        if (!currentQuestion) return;
        if (!favorites.some(f => f.question === currentQuestion)) {
            favorites.push({ question: currentQuestion, category: currentCategoryName });
            persistFavorites();
            renderFavorites();
            track('fav', currentCategoryName, currentQuestion);
            toast(`Saved to Favorites (${favorites.length})`);
            askToKeepData();
        } else {
            toast('Already in Favorites');
        }
    }

    // Ask the browser not to clear Spark's saved data on its own.
    // (People can still clear it themselves; deck links cover that.)
    function askToKeepData() {
        if (recall('sparkAskedPersist', false) === true) return;
        store('sparkAskedPersist', true);
        try {
            if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
        } catch (e) { /* not supported */ }
    }

    let toastTimer = null;
    function toast(msg) {
        const t = document.getElementById('toast');
        if (!t) return;
        t.textContent = msg;
        t.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
    }

    /**
     * Render the favourites list. Tapping a saved question shows its card.
     */
    function renderFavorites() {
        favoritesList.innerHTML = '';
        favorites.forEach((f, index) => {
            const li = document.createElement('li');
            const open = document.createElement('button');
            open.type = 'button';
            open.className = 'fav-open';
            open.title = 'Show this card';
            const dot = document.createElement('span');
            dot.className = 'category-dot';
            dot.style.background = (categories[f.category] || categories['Light & Fun']).color;
            open.appendChild(dot);
            open.appendChild(document.createTextNode(f.question));
            open.addEventListener('click', () => openFavorite(f));
            li.appendChild(open);
            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.classList.add('delete-fav-btn');
            delBtn.textContent = '✕';
            delBtn.title = 'Remove from favorites';
            delBtn.setAttribute('aria-label', 'Remove from favorites');
            delBtn.addEventListener('click', () => {
                track('unfav', f.category, f.question);
                favorites.splice(index, 1);
                persistFavorites();
                renderFavorites();
            });
            li.appendChild(delBtn);
            favoritesList.appendChild(li);
        });
        const play = document.getElementById('playFavoritesBtn');
        if (play) play.disabled = favorites.length === 0;
        const count = document.getElementById('favCount');
        if (count) count.textContent = favorites.length ? `(${favorites.length})` : '';
        const deckBtn = document.getElementById('deckLinkBtn');
        if (deckBtn) deckBtn.disabled = favorites.length === 0 && customQuestions.length === 0;
        const warn = document.getElementById('storageWarn');
        if (warn) warn.classList.toggle('hidden', favorites.length === 0 || canRemember());
        const nudge = document.getElementById('homeNudge');
        if (nudge) nudge.classList.toggle('hidden', !(favorites.length >= 3 && platform() === 'ios' && !isInstalled()));
        const clear = document.getElementById('clearFavoritesBtn');
        if (clear) clear.classList.toggle('hidden', favorites.length === 0);
        // The Favorites deck appears in the menu once there's something in it
        if (favorites.length === 0 && selectedCategories.includes(FAV)) {
            selectedCategories = selectedCategories.filter(n => n !== FAV);
            store('sparkCategories', selectedCategories);
            updateCategoryLabel();
        }
        createCategoryButtons();
        updateFavoritesVisibility();
        if (typeof saveBtn !== 'undefined' && saveBtn) updateStar();
    }

    function updateFavoritesVisibility() {
        // Favorites live with casual play; show them whenever there's a card
        // on screen or something saved to come back to.
        const show = !isRoundMode && (favorites.length > 0 || selectedCategories.length > 0);
        favoritesSection.classList.toggle('hidden', !show);
    }

    function openFavorite(f) {
        questionArea.classList.remove('hidden');
        showEntry({ category: f.category, question: f.question });
        questionArea.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    function playFavorites() {
        if (favorites.length === 0) return;
        selectedCategories = [FAV];
        store('sparkCategories', selectedCategories);
        updateCategoryLabel();
        createCategoryButtons();
        if (isRoundMode) {
            buildDeck();
        } else {
            startCasualSession();
            questionArea.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }

    function persistFavorites() {
        store('sparkFavorites', favorites);
    }

    /**
     * Load favourites. Older versions saved plain strings; those are matched
     * back to their category.
     */
    function loadFavorites() {
        const saved = recall('sparkFavorites', []);
        const findCategory = q => Object.keys(categories).find(n =>
            categories[n].questions.includes(q) || (categories[n].sensitive || []).includes(q)) || 'Light & Fun';
        favorites = (Array.isArray(saved) ? saved : []).map(f =>
            typeof f === 'string' ? { question: f, category: findCategory(f) } : f
        ).filter(f => f && typeof f.question === 'string');
        // Save the upgraded format straight away
        if (Array.isArray(saved) && saved.some(f => typeof f === 'string')) persistFavorites();
        renderFavorites();
    }

    // ---------- Your own questions ----------
    const sheet = () => document.getElementById('myQuestionsSheet');
    function openMyQuestions() {
        renderMyQuestions();
        sheet().classList.remove('hidden');
        setTimeout(() => document.getElementById('myQuestionInput').focus(), 50);
    }
    function closeMyQuestions() {
        sheet().classList.add('hidden');
        createCategoryButtons();
    }
    function saveMyQuestions() {
        categories[MYQ].questions = customQuestions;
        store('sparkMyQuestions', customQuestions);
        currentDeck = [];
        deckIndex = 0;
        if (customQuestions.length === 0 && selectedCategories.includes(MYQ)) {
            selectedCategories = selectedCategories.filter(n => n !== MYQ);
            store('sparkCategories', selectedCategories);
            updateCategoryLabel();
        }
    }
    function renderMyQuestions() {
        const list = document.getElementById('myQuestionsList');
        list.innerHTML = '';
        if (customQuestions.length === 0) {
            const li = document.createElement('li');
            li.className = 'empty';
            li.textContent = 'No questions yet. Try one your group would love, like an inside joke.';
            list.appendChild(li);
            return;
        }
        customQuestions.forEach((q, i) => {
            const li = document.createElement('li');
            const t = document.createElement('span');
            t.textContent = q;
            const del = document.createElement('button');
            del.type = 'button';
            del.className = 'delete-fav-btn';
            del.textContent = '✕';
            del.setAttribute('aria-label', 'Delete question');
            del.addEventListener('click', () => {
                customQuestions.splice(i, 1);
                saveMyQuestions();
                renderMyQuestions();
            });
            li.appendChild(t);
            li.appendChild(del);
            list.appendChild(li);
        });
    }

    // ---------- Share as an image ----------
    // The image is drawn ahead of time so tapping Share can open the share
    // sheet immediately (phones only allow it right after a tap).
    let shareImage = { key: '', blob: null, pending: null };
    let shareTimer = null;
    function scheduleShareImage() {
        clearTimeout(shareTimer);
        shareTimer = setTimeout(() => {
            if (window.requestIdleCallback) requestIdleCallback(prepareShareImage, { timeout: 2000 });
            else prepareShareImage();
        }, 1500);
    }
    function prepareShareImage() {
        if (!currentQuestion || !window.SparkShareImage) return null;
        const key = currentCategoryName + '|' + currentQuestion;
        if (shareImage.key === key && (shareImage.blob || shareImage.pending)) return shareImage.pending;
        const card = { category: currentCategoryName, color: categories[currentCategoryName].color, question: currentQuestion };
        shareImage = { key, blob: null, pending: null };
        shareImage.pending = window.SparkShareImage.render(card)
            .then(blob => {
                if (shareImage.key === key) shareImage.blob = blob;
                return blob;
            })
            .catch(() => null);
        return shareImage.pending;
    }
    function fileName(q) {
        return 'spark-' + q.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) + '.png';
    }
    async function shareCurrentCard(btn) {
        if (!currentQuestion) return;
        const text = `${currentQuestion}\n\n(from Spark)`;
        const flash = msg => {
            btn.textContent = msg;
            setTimeout(() => { btn.textContent = 'Share'; }, 1800);
        };
        const key = currentCategoryName + '|' + currentQuestion;
        let blob = shareImage.key === key ? shareImage.blob : null;
        if (!blob) {
            btn.textContent = 'Making image…';
            blob = await prepareShareImage();
            btn.textContent = 'Share';
        }
        if (blob) {
            const file = new File([blob], fileName(currentQuestion), { type: 'image/png' });
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                try {
                    await navigator.share({ files: [file], text: currentQuestion });
                    return;
                } catch (e) {
                    if (e && e.name === 'AbortError') return;
                    // Fall through: download instead
                }
            }
            // Computers (and phones without file sharing): save the picture.
            // Inside an embedded preview (like Claude's), downloads are blocked,
            // so skip straight to copying the text there.
            const embedded = window.self !== window.top;
            if (!embedded) try {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = file.name;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 4000);
                flash('Image saved');
                return;
            } catch (e) { /* fall through to text */ }
        }
        try {
            if (navigator.share) {
                await navigator.share({ text });
                return;
            }
        } catch (e) {
            if (e && e.name === 'AbortError') return;
        }
        try {
            await navigator.clipboard.writeText(text);
            flash('Copied!');
        } catch (e) {
            flash('Couldn’t share');
        }
    }

    // ---------- Deck links ----------
    // A deck (favorites + your own questions) packed into a link. Nothing is
    // stored online: the questions travel inside the link itself.
    const SITE_URL = 'https://coachkarle.github.io/spark/';
    const CODES = {
        'Light & Fun': 'L', 'Nostalgia': 'N', 'Deep & Meaningful': 'D', 'Family Time': 'F',
        'Connection': 'C', 'Road Trip': 'R', 'Holiday Dinner': 'H', 'Future': 'U', 'Big Ideas': 'B',
        'Silly & Random': 'S', 'My Questions': 'M'
    };
    const FROM_CODE = Object.fromEntries(Object.entries(CODES).map(([k, v]) => [v, k]));

    function toB64url(bytes) {
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    function fromB64url(str) {
        const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
        return Uint8Array.from(bin, c => c.charCodeAt(0));
    }
    async function pipe(bytes, stream) {
        const out = new Blob([bytes]).stream().pipeThrough(stream);
        return new Uint8Array(await new Response(out).arrayBuffer());
    }
    async function encodeDeck() {
        const data = {
            v: 1,
            f: favorites.map(f => [CODES[f.category] || 'L', f.question]),
            m: customQuestions
        };
        const bytes = new TextEncoder().encode(JSON.stringify(data));
        if (window.CompressionStream) {
            try { return 'z' + toB64url(await pipe(bytes, new CompressionStream('deflate-raw'))); } catch (e) { /* fall back */ }
        }
        return 'j' + toB64url(bytes);
    }
    async function decodeDeck(code) {
        let bytes = fromB64url(code.slice(1));
        if (code[0] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
        const data = JSON.parse(new TextDecoder().decode(bytes));
        const favs = (Array.isArray(data.f) ? data.f : [])
            .filter(x => Array.isArray(x) && typeof x[1] === 'string' && x[1].trim())
            .map(x => ({ category: FROM_CODE[x[0]] || 'Light & Fun', question: x[1].trim().slice(0, 300) }));
        const mine = (Array.isArray(data.m) ? data.m : [])
            .filter(q => typeof q === 'string' && q.trim()).map(q => q.trim().slice(0, 200));
        return { favs, mine };
    }
    function deckBaseUrl() {
        const embedded = window.self !== window.top;
        return (!embedded && location.protocol.startsWith('http'))
            ? location.origin + location.pathname
            : SITE_URL;
    }
    const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

    async function openDeckSheet() {
        const link = deckBaseUrl() + '#deck=' + await encodeDeck();
        const sheetEl = document.getElementById('deckSheet');
        const parts = [];
        if (favorites.length) parts.push(plural(favorites.length, 'favorite'));
        if (customQuestions.length) parts.push(plural(customQuestions.length, 'question') + ' you wrote');
        document.getElementById('deckSummary').textContent = 'This link holds ' + parts.join(' and ') + '.';
        document.getElementById('deckLinkField').value = link;
        document.getElementById('deckShareBtn').classList.toggle('hidden', !navigator.share);
        sheetEl.dataset.link = link;
        sheetEl.classList.remove('hidden');
    }
    async function copyDeckLink(btn) {
        const field = document.getElementById('deckLinkField');
        try {
            await navigator.clipboard.writeText(field.value);
            btn.textContent = 'Copied!';
        } catch (e) {
            field.focus();
            field.select();
            btn.textContent = 'Selected, now copy';
        }
        setTimeout(() => { btn.textContent = 'Copy link'; }, 2000);
    }
    async function shareDeckLink() {
        const link = document.getElementById('deckSheet').dataset.link;
        try {
            await navigator.share({ title: 'A Spark deck', text: 'Here are some conversation questions for us:', url: link });
        } catch (e) { /* closed or unavailable */ }
    }

    // Opening a deck link
    let pendingImport = null;
    async function checkForSharedDeck() {
        const m = location.hash.match(/^#deck=([zj][A-Za-z0-9_-]+)$/);
        if (!m) return;
        // Take the deck out of the address bar (so a refresh doesn't ask again).
        // Done after the page finishes loading; earlier, browsers can put it back.
        const clearAddress = () => {
            try { window.history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* fine */ }
        };
        if (document.readyState === 'complete') clearAddress();
        else window.addEventListener('load', () => setTimeout(clearAddress, 0), { once: true });
        try {
            pendingImport = await decodeDeck(m[1]);
        } catch (e) {
            toast('That deck link looks incomplete');
            return;
        }
        const { favs, mine } = pendingImport;
        if (!favs.length && !mine.length) return;
        const parts = [];
        if (favs.length) parts.push(plural(favs.length, 'card'));
        if (mine.length) parts.push(plural(mine.length, 'question') + ' they wrote');
        document.getElementById('importSummary').textContent = `This deck has ${parts.join(' and ')}.`;
        const prev = document.getElementById('importPreview');
        prev.innerHTML = '';
        favs.slice(0, 4).forEach(f => {
            const li = document.createElement('li');
            const t = document.createElement('span');
            t.textContent = f.question;
            li.appendChild(t);
            prev.appendChild(li);
        });
        if (favs.length > 4) {
            const li = document.createElement('li');
            li.className = 'empty';
            li.textContent = `and ${favs.length - 4} more`;
            prev.appendChild(li);
        }
        document.getElementById('importSheet').classList.remove('hidden');
    }
    function acceptImport(play) {
        if (!pendingImport) return;
        const { favs, mine } = pendingImport;
        let added = 0;
        mine.forEach(q => { if (!customQuestions.includes(q)) customQuestions.push(q); });
        if (mine.length) saveMyQuestions();
        favs.forEach(f => {
            if (!favorites.some(x => x.question === f.question)) {
                favorites.push(f);
                added++;
            }
        });
        persistFavorites();
        renderFavorites();
        pendingImport = null;
        document.getElementById('importSheet').classList.add('hidden');
        toast(added ? `Added ${plural(added, 'card')} to Favorites` : 'You already had these');
        if (play) playFavorites();
    }

    // ---------- Home screen ----------
    let installEvent = null;
    window.addEventListener('beforeinstallprompt', e => {
        e.preventDefault();
        installEvent = e;
        const b = document.getElementById('installBtn');
        if (b) b.classList.remove('hidden');
    });
    function platform() {
        const ua = navigator.userAgent || '';
        if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
        if (/Android/.test(ua)) return 'android';
        return 'desktop';
    }
    function isInstalled() {
        return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    }
    function openHomeSheet() {
        const sheetEl = document.getElementById('homeSheet');
        const mine = platform();
        sheetEl.querySelectorAll('[data-platform]').forEach(sec => {
            sec.classList.toggle('is-yours', sec.dataset.platform === mine);
        });
        document.getElementById('homeEmbeddedNote').hidden = window.self === window.top;
        sheetEl.classList.remove('hidden');
    }

    // ---------- Full screen ----------
    let wakeLock = null;
    let usedRealFullscreen = false;
    function isPresenting() { return document.body.classList.contains('present'); }
    async function enterPresent() {
        if (isPresenting()) return;
        if (questionArea.classList.contains('hidden')) {
            if (selectedCategories.length === 0) {
                selectedCategories = BUILT_IN.slice();
                createCategoryButtons();
                updateCategoryLabel();
            }
            if (!isRoundMode) startCasualSession();
        }
        document.body.classList.add('present');
        usedRealFullscreen = false;
        try {
            if (document.fullscreenEnabled && !document.fullscreenElement) {
                await document.documentElement.requestFullscreen();
                usedRealFullscreen = true;
            }
        } catch (e) { /* phones without it still get the full-window view */ }
        try {
            if (navigator.wakeLock) wakeLock = await navigator.wakeLock.request('screen');
        } catch (e) { /* screen may dim; that's fine */ }
    }
    function exitPresent() {
        if (!isPresenting()) return;
        document.body.classList.remove('present');
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
    }
    document.addEventListener('fullscreenchange', () => {
        // Esc in real fullscreen leaves fullscreen; leave the big view too
        if (!document.fullscreenElement && usedRealFullscreen) {
            usedRealFullscreen = false;
            exitPresent();
        }
    });
    document.addEventListener('visibilitychange', async () => {
        if (isPresenting() && document.visibilityState === 'visible' && navigator.wakeLock && !wakeLock) {
            try { wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* fine */ }
        }
    });

    // ---------- Help tour ----------
    const TOUR = [
        { el: '#categoryToggleBtn', text: 'Pick one or more categories.' },
        { el: '#cardContainer', text: 'Swipe left to skip, swipe right to save. The buttons below do the same.' },
        { el: '.actions', text: 'Went past a good one? The arrow brings it back. Share turns the card into a picture you can text or save.' },
        { el: '#roundRobinModeBtn', text: 'With a group? Round Robin takes turns, with a timer and points.' },
        { el: '#favoritesSection', text: 'Saved cards land here. Tap one to see it, or press Play to use your favorites as a deck. Handy for picking questions before a get-together.' }
    ];
    let tourStep = -1;
    function startTour() {
        if (isRoundMode) casualBtn.click();
        if (selectedCategories.length === 0) {
            selectedCategories = BUILT_IN.slice();
            createCategoryButtons();
            updateCategoryLabel();
            startCasualSession();
        }
        favoritesSection.classList.remove('hidden');
        tourStep = 0;
        showTourStep();
    }
    function endTour() {
        tourStep = -1;
        const t = document.getElementById('tour');
        if (t) t.remove();
        updateFavoritesVisibility();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    function showTourStep() {
        let t = document.getElementById('tour');
        if (!t) {
            t = document.createElement('div');
            t.id = 'tour';
            t.className = 'tour';
            t.innerHTML = '<div class="tour-spot"></div><div class="tour-tip" role="dialog" aria-live="polite">' +
                '<p class="tour-text"></p><div class="tour-row"><span class="tour-count"></span>' +
                '<button type="button" class="text-btn tour-skip">Skip</button>' +
                '<button type="button" class="small-btn tour-next">Next</button></div></div>';
            document.body.appendChild(t);
            t.querySelector('.tour-skip').addEventListener('click', endTour);
            t.querySelector('.tour-next').addEventListener('click', () => {
                tourStep++;
                if (tourStep >= TOUR.length) endTour();
                else showTourStep();
            });
            t.addEventListener('click', e => { if (e.target === t) endTour(); });
        }
        const step = TOUR[tourStep];
        const target = document.querySelector(step.el);
        if (!target || target.offsetParent === null) {
            tourStep++;
            return tourStep >= TOUR.length ? endTour() : showTourStep();
        }
        target.scrollIntoView({ block: 'center', behavior: 'instant' in document.documentElement.style ? 'instant' : 'auto' });
        t.querySelector('.tour-text').textContent = step.text;
        t.querySelector('.tour-count').textContent = `${tourStep + 1} of ${TOUR.length}`;
        t.querySelector('.tour-next').textContent = tourStep === TOUR.length - 1 ? 'Done' : 'Next';
        requestAnimationFrame(() => positionTour(target));
    }
    function positionTour(target) {
        const t = document.getElementById('tour');
        if (!t || tourStep < 0) return;
        const r = target.getBoundingClientRect();
        const pad = 8;
        const spot = t.querySelector('.tour-spot');
        spot.style.left = (r.left - pad) + 'px';
        spot.style.top = (r.top - pad) + 'px';
        spot.style.width = (r.width + pad * 2) + 'px';
        spot.style.height = (r.height + pad * 2) + 'px';
        const tip = t.querySelector('.tour-tip');
        const vh = window.innerHeight;
        const below = r.bottom + pad + 12;
        const tipH = tip.offsetHeight || 140;
        tip.style.top = (below + tipH < vh ? below : Math.max(12, r.top - pad - 12 - tipH)) + 'px';
    }
    window.addEventListener('resize', () => {
        if (tourStep >= 0) {
            const target = document.querySelector(TOUR[tourStep].el);
            if (target) positionTour(target);
        }
    });

    /**
     * Advance to the next player in the round robin. Wraps around
     * automatically and updates the display. Timer is reset.
     */
    function advancePlayer() {
        if (!isRoundMode) return;
        currentPlayerIndex = (currentPlayerIndex + 1) % players.length;
        updateCurrentPlayerLabel();
        // Reset timer display and stop any running timer
        if (timerId) {
            clearInterval(timerId);
            timerId = null;
        }
        timerDisplay.textContent = '';
    }

    /**
     * Update the current player label to reflect whose turn it is.
     */
    function updateCurrentPlayerLabel() {
        // Show whose turn it is. In Everyone Answers mode the same question stays for each player
        if (roundBoth) {
            currentPlayerLabel.textContent = `Now answering: ${players[currentPlayerIndex]}`;
        } else {
            currentPlayerLabel.textContent = `Current Player: ${players[currentPlayerIndex]}`;
        }
    }

    /**
     * Update the scoreboard display.
     */
    function updateScoreboard() {
        scoreboardDiv.innerHTML = '';
        Object.keys(scores).forEach(name => {
            const span = document.createElement('span');
            span.textContent = `${name}: ${scores[name]}`;
            // In this version, points are awarded via the Give Point button only.
            scoreboardDiv.appendChild(span);
        });
    }

    /**
     * Start the countdown timer for the current round. Reads the value
     * entered in the roundTimerInput. When the timer reaches zero a
     * simple beep is played and the timer display flashes.
     */
    function startTimer() {
        if (timerId) return; // Prevent multiple timers
        // Determine total seconds from the selected minutes
        const seconds = roundMinutes * 60;
        if (isNaN(seconds) || seconds <= 0) return;
        remainingTime = seconds;
        updateTimerDisplay();
        timerId = setInterval(() => {
            remainingTime--;
            updateTimerDisplay();
            if (remainingTime <= 0) {
                clearInterval(timerId);
                timerId = null;
                timerDisplay.textContent = "Time's up!";
                playBeep();
            }
        }, 1000);
    }

    /**
     * Update the timer display with the remaining time.
     */
    function updateTimerDisplay() {
        const mins = Math.floor(remainingTime / 60);
        const secs = remainingTime % 60;
        const formatted = `${mins}:${secs.toString().padStart(2, '0')}`;
        timerDisplay.textContent = `Time left: ${formatted}`;
    }

    /**
     * Play a short beep using the Web Audio API. Creates an oscillator
     * and stops it after a fraction of a second to make a fun notification.
     */
    function playBeep() {
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = ctx.createOscillator();
            oscillator.type = 'square';
            oscillator.frequency.setValueAtTime(880, ctx.currentTime);
            oscillator.connect(ctx.destination);
            oscillator.start();
            oscillator.stop(ctx.currentTime + 0.3);
        } catch (e) {
            // Fallback: vibrate if supported
            if (navigator.vibrate) {
                navigator.vibrate(200);
            }
        }
    }

    /**
     * Attach all event listeners to DOM elements.
     */
    function attachListeners() {
        // Mode buttons
        casualBtn.addEventListener('click', () => {
            if (isRoundMode) {
                isRoundMode = false;
                casualBtn.classList.add('active');
                roundBtn.classList.remove('active');
                roundSetup.classList.add('hidden');
                roundInfo.classList.add('hidden');
                // Show favourites again when exiting round mode
                // Stop any running timer
                if (timerId) {
                    clearInterval(timerId);
                    timerId = null;
                }
                timerDisplay.textContent = '';
                // Start casual session if categories selected
                if (selectedCategories.length > 0) startCasualSession();
                updateFavoritesVisibility();
                updateInfoLabel();
                updateModeDescription();
            }
        });
        roundBtn.addEventListener('click', () => {
            if (!isRoundMode) {
                isRoundMode = true;
                roundBtn.classList.add('active');
                casualBtn.classList.remove('active');
                // Show setup panel and hide favorites
                roundSetup.classList.remove('hidden');
                favoritesSection.classList.add('hidden');
                // Hide question area until round starts
                questionArea.classList.add('hidden');
                // Reset players and UI
                players = [];
                scores = {};
                currentPlayerIndex = 0;
                playerListDiv.innerHTML = '';
                // Update label to reflect new mode
                updateInfoLabel();
                updateModeDescription();
            }
        });
        // Timer adjustment buttons
        timerMinusBtn.addEventListener('click', () => {
            if (roundMinutes > 1) {
                roundMinutes--;
                timerValueSpan.textContent = roundMinutes;
            }
        });
        timerPlusBtn.addEventListener('click', () => {
            if (roundMinutes < 120) {
                roundMinutes++;
                timerValueSpan.textContent = roundMinutes;
            }
        });
        // Navigation buttons
        prevBtn.addEventListener('click', () => {
            // For both modes we treat left button as skip to next question
            updateCard('slide-left');
        });
        saveBtn.addEventListener('click', () => {
            if (!currentQuestion) return;
            if (isSaved(currentQuestion)) {
                // Filled star: take it out of Favorites and stay on this card
                track('unfav', currentCategoryName, currentQuestion);
                favorites = favorites.filter(f => f.question !== currentQuestion);
                persistFavorites();
                renderFavorites();
                toast('Removed from Favorites');
                return;
            }
            // Fill the star straight away, then save and move on
            saveBtn.classList.add('is-saved', 'pop');
            setTimeout(() => saveBtn.classList.remove('pop'), 350);
            updateCard('slide-right');
        });
        document.getElementById('backBtn').addEventListener('click', goBack);
        document.getElementById('playFavoritesBtn').addEventListener('click', playFavorites);
        // "?" opens quick tips; the tour is optional from there
        const helpSheet = document.getElementById('helpSheet');
        const closeHelp = () => helpSheet.classList.add('hidden');
        document.getElementById('helpBtn').addEventListener('click', () => helpSheet.classList.remove('hidden'));
        document.getElementById('helpCloseBtn').addEventListener('click', closeHelp);
        document.getElementById('helpTourBtn').addEventListener('click', () => { closeHelp(); startTour(); });
        helpSheet.addEventListener('click', e => { if (e.target === helpSheet) closeHelp(); });
        document.addEventListener('keydown', e => { if (e.key === 'Escape') closeHelp(); });
        // Your own questions
        document.getElementById('myQuestionForm').addEventListener('submit', e => {
            e.preventDefault();
            const input = document.getElementById('myQuestionInput');
            let q = input.value.trim().replace(/\s+/g, ' ');
            if (!q) return;
            if (!/[?.!]$/.test(q)) q += '?';
            if (!customQuestions.includes(q)) customQuestions.push(q);
            input.value = '';
            saveMyQuestions();
            renderMyQuestions();
            input.focus();
        });
        document.getElementById('myQuestionsDone').addEventListener('click', closeMyQuestions);

        // Deck links
        const deckSheetEl = document.getElementById('deckSheet');
        document.getElementById('deckLinkBtn').addEventListener('click', openDeckSheet);
        document.getElementById('deckCopyBtn').addEventListener('click', e => copyDeckLink(e.currentTarget));
        document.getElementById('deckShareBtn').addEventListener('click', shareDeckLink);
        document.getElementById('deckCloseBtn').addEventListener('click', () => deckSheetEl.classList.add('hidden'));
        deckSheetEl.addEventListener('click', e => { if (e.target === deckSheetEl) deckSheetEl.classList.add('hidden'); });
        document.getElementById('deckLinkField').addEventListener('focus', e => e.target.select());
        const importEl = document.getElementById('importSheet');
        document.getElementById('importPlayBtn').addEventListener('click', () => acceptImport(true));
        document.getElementById('importAddBtn').addEventListener('click', () => acceptImport(false));
        document.getElementById('importCancelBtn').addEventListener('click', () => { pendingImport = null; importEl.classList.add('hidden'); });

        // Home screen
        const homeEl = document.getElementById('homeSheet');
        document.getElementById('homeScreenBtn').addEventListener('click', openHomeSheet);
        document.querySelectorAll('[data-open-home]').forEach(b => b.addEventListener('click', openHomeSheet));
        document.getElementById('homeCloseBtn').addEventListener('click', () => homeEl.classList.add('hidden'));
        homeEl.addEventListener('click', e => { if (e.target === homeEl) homeEl.classList.add('hidden'); });
        document.getElementById('installBtn').addEventListener('click', async () => {
            if (!installEvent) return;
            installEvent.prompt();
            try { await installEvent.userChoice; } catch (e) { /* fine */ }
            installEvent = null;
            document.getElementById('installBtn').classList.add('hidden');
            homeEl.classList.add('hidden');
        });

        // Full screen
        document.getElementById('fullscreenBtn').addEventListener('click', enterPresent);
        document.getElementById('exitPresentBtn').addEventListener('click', exitPresent);

        // Keyboard: arrows/space move between cards, S saves, F full screen
        document.addEventListener('keydown', e => {
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            const tag = (e.target.tagName || '').toLowerCase();
            if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable) return;
            const sheetOpen = [...document.querySelectorAll('.sheet-backdrop')].some(el => !el.classList.contains('hidden'));
            if (sheetOpen || tourStep >= 0) return;
            if (e.key === 'Escape' && isPresenting()) { exitPresent(); return; }
            if (questionArea.classList.contains('hidden')) {
                if (e.key === 'f' || e.key === 'F') enterPresent();
                return;
            }
            if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
                if (e.key === ' ' && tag === 'button') return;
                e.preventDefault();
                prevBtn.click();
            } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
                e.preventDefault();
                goBack();
            } else if (e.key === 's' || e.key === 'S') {
                saveBtn.click();
            } else if (e.key === 'f' || e.key === 'F') {
                isPresenting() ? exitPresent() : enterPresent();
            }
        });
        sheet().addEventListener('click', e => { if (e.target === sheet()) closeMyQuestions(); });
        document.addEventListener('keydown', e => {
            if (e.key !== 'Escape') return;
            if (!sheet().classList.contains('hidden')) closeMyQuestions();
            if (tourStep >= 0) endTour();
        });
        // Add player button
        addPlayerBtn.addEventListener('click', () => {
            const name = playerNameInput.value.trim();
            if (name && !players.includes(name)) {
                players.push(name);
                playerNameInput.value = '';
                renderPlayerList();
            }
        });
        // Pressing Enter in player input adds player
        playerNameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                addPlayerBtn.click();
            }
        });
        // Start round button
        startRoundBtn.addEventListener('click', startRoundSession);
        // Start timer button
        startTimerBtn.addEventListener('click', startTimer);
        // Add point button
        addPointBtn.addEventListener('click', () => {
            // Award the point to the current player. Do not automatically
            // change the question or advance to the next player when
            // Everyone Answers mode is active. In normal round mode, the
            // current player will rotate on skip/save or via the Next button.
            if (!isRoundMode) return;
            const player = players[currentPlayerIndex];
            scores[player] = (scores[player] || 0) + 1;
            updateScoreboard();
        });

        // Next button: in Everyone Answers mode, manually advance to the next player
        if (nextPlayerBtn) {
            nextPlayerBtn.addEventListener('click', () => {
                if (!isRoundMode || !roundBoth) return;
                // Increment the count of players who have answered this question
                playersAnsweredForQuestion++;
                // Advance to the next player. Wrap around automatically.
                advancePlayer();
            });
        }

        // New Question button: in Everyone Answers mode, rotate starting player
        // and load a new question. Reset playersAnsweredForQuestion counter.
        if (newQuestionBtn) {
            newQuestionBtn.addEventListener('click', () => {
                if (!isRoundMode) return;
                playersAnsweredForQuestion = 0;
                // Rotate starting player to keep the order fair
                if (roundBoth) {
                    advancePlayer();
                }
                loadNextQuestion();
            });
        }

        // Clear favourites: asks once more before removing everything
        if (clearFavoritesBtn) {
            let armed = null;
            clearFavoritesBtn.addEventListener('click', () => {
                if (!armed) {
                    clearFavoritesBtn.textContent = `Tap again to remove all ${favorites.length}`;
                    clearFavoritesBtn.classList.add('armed');
                    armed = setTimeout(() => {
                        armed = null;
                        clearFavoritesBtn.textContent = 'Clear all favorites';
                        clearFavoritesBtn.classList.remove('armed');
                    }, 3500);
                    return;
                }
                clearTimeout(armed);
                armed = null;
                clearFavoritesBtn.textContent = 'Clear all favorites';
                clearFavoritesBtn.classList.remove('armed');
                favorites = [];
                persistFavorites();
                renderFavorites();
            });
        }
        // Favourites dropdown toggle
        if (favoritesToggleBtn) {
            favoritesToggleBtn.addEventListener('click', () => {
                favoritesList.classList.toggle('collapsed');
                // Toggle arrow direction
                favoritesToggleBtn.textContent = favoritesList.classList.contains('collapsed') ? '▼' : '▲';
            });
        }
        // Touch and mouse events for swipe detection on the card
        let touchStartX = 0;
        let touchEndX = 0;
        const threshold = 50; // pixels required to trigger action
        let dragging = false;
        function handleStart(x) {
            touchStartX = x;
            touchEndX = x;
            dragging = true;
            questionCard.classList.add('dragging');
        }
        function handleMove(x) {
            if (!dragging) return;
            touchEndX = x;
            // The card follows the finger and tilts like a held piece of paper
            const dx = touchEndX - touchStartX;
            questionCard.style.transform = `translateX(${dx}px) rotate(${dx / 16}deg)`;
            questionCard.dataset.hint = dx > threshold ? 'save' : '';
        }
        function handleEnd() {
            if (!dragging) return;
            dragging = false;
            questionCard.classList.remove('dragging');
            questionCard.style.transform = '';
            questionCard.dataset.hint = '';
            const dx = touchEndX - touchStartX;
            if (Math.abs(dx) > threshold) {
                if (dx > 0) {
                    // Swipe right: save
                    updateCard('slide-right');
                } else {
                    // Swipe left: next
                    updateCard('slide-left');
                }
            }
        }
        // Touch events
        const onRate = e => !!(e.target.closest && e.target.closest('.card-rate'));
        questionCard.addEventListener('touchstart', e => { if (!onRate(e)) handleStart(e.touches[0].clientX); });
        questionCard.addEventListener('touchmove', e => handleMove(e.touches[0].clientX));
        questionCard.addEventListener('touchend', handleEnd);
        // Mouse events (for desktop)
        questionCard.addEventListener('mousedown', e => { if (!onRate(e)) handleStart(e.clientX); });
        questionCard.addEventListener('click', e => {
            const b = e.target.closest && e.target.closest('[data-vote]');
            if (b) vote(b.dataset.vote);
        });
        questionCard.addEventListener('mousemove', e => {
            if (e.buttons === 1) handleMove(e.clientX);
        });
        questionCard.addEventListener('mouseup', handleEnd);
        questionCard.addEventListener('mouseleave', handleEnd);
        questionCard.addEventListener('touchcancel', handleEnd);
        // Re-cut the scene in the right colours if the phone switches light/dark
        if (window.matchMedia) {
            matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
                if (currentQuestion) updateCard();
            });
        }
        new MutationObserver(() => { if (currentQuestion) updateCard(); })
            .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

        // Share the current card as a picture (share sheet on phones, download elsewhere)
        const shareBtn = document.getElementById('shareBtn');
        if (shareBtn) shareBtn.addEventListener('click', () => shareCurrentCard(shareBtn));

        // Toggle for everyone answers in round mode
        roundBothToggle.addEventListener('change', (e) => {
            roundBoth = e.target.checked;
            updateCurrentPlayerLabel();
            updateScoreboard();
            updateInfoLabel();
            // Show or hide the extra controls for Everyone Answers
            if (everyoneControlsDiv) {
                if (roundBoth) {
                    everyoneControlsDiv.classList.remove('hidden');
                } else {
                    everyoneControlsDiv.classList.add('hidden');
                }
            }
        });

        // Category dropdown toggle: show or hide the list of categories
        if (categoryToggleBtn) {
            categoryToggleBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const wasHidden = categoryContainer.classList.contains('hidden');
                categoryContainer.classList.toggle('hidden');
                // If the menu was visible and is now hidden, and we are in casual mode with selected categories,
                // trigger starting the session to show a question. This ensures a question appears after selecting categories.
                if (!wasHidden && !isRoundMode && selectedCategories.length > 0) {
                    startCasualSession();
                }
            });
        }
        // Hide the category menu when clicking outside of it
        document.addEventListener('click', (e) => {
            if (categoryContainer && !categoryContainer.contains(e.target) && e.target !== categoryToggleBtn
                && !sheet().contains(e.target)) {
                const wasVisible = !categoryContainer.classList.contains('hidden');
                categoryContainer.classList.add('hidden');
                // If the menu was visible and is now hidden, start the casual session if appropriate
                if (wasVisible && !isRoundMode && selectedCategories.length > 0) {
                    startCasualSession();
                }
            }
        });
    }

    /**
     * Render the list of players in the round setup panel.
     */
    function renderPlayerList() {
        playerListDiv.innerHTML = '';
        players.forEach(name => {
            const span = document.createElement('span');
            span.textContent = name;
            playerListDiv.appendChild(span);
        });
    }

    /**
     * Update the informational label shown below the card. Indicates when
     * Everyone Answers mode is active and adjusts point button text accordingly.
     */
    function updateInfoLabel() {
        if (isRoundMode) {
            if (roundBoth) {
                infoLabel.textContent = "Everyone answers this question!";
                infoLabel.classList.remove('hidden');
                // Show Everyone Answers controls
                if (everyoneControlsDiv) everyoneControlsDiv.classList.remove('hidden');
            } else {
                infoLabel.classList.add('hidden');
                // Hide controls when not in Everyone Answers
                if (everyoneControlsDiv) everyoneControlsDiv.classList.add('hidden');
            }
            // Ensure the Give Point button is visible in round mode
            addPointBtn.classList.remove('hidden');
        } else {
            // Hide label and point button in casual mode
            infoLabel.classList.add('hidden');
            addPointBtn.classList.add('hidden');
            // Hide controls outside round mode
            if (everyoneControlsDiv) everyoneControlsDiv.classList.add('hidden');
        }
    }

    /**
     * Update the mode description text displayed below the mode buttons.
     * Provides a playful one‑ or two‑sentence overview of the selected mode.
     */
    function updateModeDescription() {
        if (isRoundMode) {
            modeDescriptionDiv.textContent =
                'Take turns answering, or let everyone answer. Add players, set a timer, hand out points.';
            modeDescriptionDiv.classList.remove('hidden');
        } else {
            modeDescriptionDiv.textContent =
                'One question at a time. Swipe left to skip, right to save.';
            modeDescriptionDiv.classList.remove('hidden');
        }
    }

    // Kick off the app when the DOM is ready
    document.addEventListener('DOMContentLoaded', init);

    // Offline support: cache the app so it works without signal (e.g. road trips)
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('sw.js').catch(() => {});
        });
    }
})();