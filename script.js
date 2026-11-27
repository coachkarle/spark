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
    // Flags for additional options
    let filterSensitive = false;
    let roundBoth = false;
    // Categories come from questions.js (SPARK_QUESTIONS). Each has a colour,
    // everyday questions, and a separate list of sensitive questions that the
    // "Filter sensitive topics" toggle removes from the deck.
    const categories = SPARK_QUESTIONS;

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
    // Stored favourites loaded from localStorage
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
    const sensitiveFilterToggle = document.getElementById('sensitiveFilterToggle');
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
        createCategoryButtons();
        loadFavorites();
        attachListeners();
        // Set the initial mode description based on the default mode (casual)
        updateModeDescription();
    }

    /**
     * Create category buttons based on the categories object. Selecting a
     * category will initialise the question session for the chosen mode.
     */
    function createCategoryButtons() {
        categoryContainer.innerHTML = '';
        // Build each category as a dropdown item with a checkbox. This allows
        // multiple categories to be selected simultaneously via the dropdown
        Object.keys(categories).forEach(name => {
            const item = document.createElement('div');
            item.classList.add('category-item');
            item.dataset.category = name;
            // Checkbox for toggling selection
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            // Use an ID derived from the category name for the label
            checkbox.id = `cat-${name.replace(/\s+/g, '-')}`;
            // Initialise checkbox state based on selectedCategories
            checkbox.checked = selectedCategories.includes(name);
            checkbox.addEventListener('change', () => {
                selectCategory(name);
            });
            // Label displays the category name
            const label = document.createElement('label');
            label.htmlFor = checkbox.id;
            const dot = document.createElement('span');
            dot.className = 'category-dot';
            dot.style.background = categories[name].color;
            label.appendChild(dot);
            label.appendChild(document.createTextNode(name));
            item.appendChild(checkbox);
            item.appendChild(label);
            categoryContainer.appendChild(item);
        });
    }

    /**
     * Handle category selection. Highlight the selected button and start
     * the session for the current mode. Changing categories resets the
     * deck and resets round state if necessary.
     *
     * @param {string} name Category name
     */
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
        // Update the toggle button text to reflect the selection count or names
        if (categoryToggleBtn) {
            if (selectedCategories.length === 0) {
                categoryToggleBtn.textContent = 'Choose categories ▾';
            } else if (selectedCategories.length === 1) {
                categoryToggleBtn.textContent = `${selectedCategories[0]} ▾`;
            } else {
                categoryToggleBtn.textContent = `${selectedCategories.length} selected ▾`;
            }
        }
        // Rebuild the deck when categories change
        buildDeck();
        // Start casual session or hide question area based on selection and mode
        if (!isRoundMode) {
            if (selectedCategories.length > 0) {
                startCasualSession();
            } else {
                questionArea.classList.add('hidden');
                favoritesSection.classList.add('hidden');
                infoLabel.classList.add('hidden');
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
            favoritesSection.classList.add('hidden');
            return;
        }
        roundSetup.classList.add('hidden');
        roundInfo.classList.add('hidden');
        favoritesSection.classList.remove('hidden');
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
        if (!selectedCategories || selectedCategories.length === 0) {
            alert('Please select at least one category first.');
            return;
        }
        if (players.length === 0) {
            alert('Add at least one player.');
            return;
        }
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
        const entry = currentDeck[deckIndex++];
        currentCategoryName = entry.category;
        currentQuestion = entry.question;
        updateCard();
    }

    /**
     * Update the question card content and styling. Applies a gradient
     * derived from the selected category colour. Animations are used to
     * smoothly transition the card when skipping or saving.
     *
     * @param {string|null} animationClass Optional CSS class for animation
     */
    function updateCard(animationClass = null) {
        // Compute gradient colours from the current category
        if (currentCategoryName) {
            // Expose the category colour to CSS; the stylesheet decides how to use it
            const baseColor = categories[currentCategoryName].color;
            questionCard.style.setProperty('--cat', baseColor);
            questionCard.style.setProperty('--cat-light', adjustColour(baseColor, 60));
            questionCard.style.setProperty('--cat-dark', adjustColour(baseColor, -40));
        }
        questionCard.textContent = '';
        if (currentCategoryName) {
            const tag = document.createElement('span');
            tag.className = 'card-category';
            tag.textContent = currentCategoryName;
            questionCard.appendChild(tag);
        }
        const text = document.createElement('span');
        text.className = 'card-text';
        text.textContent = currentQuestion;
        questionCard.appendChild(text);
        // Layered paper-cut scene (generated SVG, contains no user text)
        if (currentCategoryName && window.SparkScene) {
            const theme = document.documentElement.dataset.theme;
            const dark = theme ? theme === 'dark'
                : !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
            questionCard.insertAdjacentHTML('beforeend',
                window.SparkScene.render(currentCategoryName, categories[currentCategoryName].color, currentQuestion, dark));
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
            const cat = categories[name];
            if (!cat || !Array.isArray(cat.questions)) return;
            const pool = filterSensitive
                ? cat.questions
                : cat.questions.concat(cat.sensitive || []);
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
        if (!favorites.includes(currentQuestion)) {
            favorites.push(currentQuestion);
            persistFavorites();
            renderFavorites();
        }
    }

    /**
     * Render the favourites list in the DOM.
     */
    function renderFavorites() {
        favoritesList.innerHTML = '';
        favorites.forEach((q, index) => {
            const li = document.createElement('li');
            // span for the question text
            const textSpan = document.createElement('span');
            textSpan.textContent = q;
            li.appendChild(textSpan);
            // delete button
            const delBtn = document.createElement('button');
            delBtn.classList.add('delete-fav-btn');
            delBtn.textContent = '✕';
            delBtn.title = 'Remove from favorites';
            delBtn.addEventListener('click', () => {
                favorites.splice(index, 1);
                persistFavorites();
                renderFavorites();
            });
            li.appendChild(delBtn);
            favoritesList.appendChild(li);
        });
    }

    /**
     * Persist the favourites array to localStorage.
     */
    function persistFavorites() {
        try {
            localStorage.setItem('sparkFavorites', JSON.stringify(favorites));
        } catch (e) {
            console.warn('Unable to persist favorites:', e);
        }
    }

    /**
     * Load favourites from localStorage into the favourites array.
     */
    function loadFavorites() {
        try {
            const saved = JSON.parse(localStorage.getItem('sparkFavorites'));
            if (Array.isArray(saved)) {
                favorites = saved;
            }
        } catch (e) {
            console.warn('Unable to load favorites:', e);
        }
        renderFavorites();
    }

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
                favoritesSection.classList.remove('hidden');
                // Stop any running timer
                if (timerId) {
                    clearInterval(timerId);
                    timerId = null;
                }
                timerDisplay.textContent = '';
                // Start casual session if categories selected
                if (selectedCategories.length > 0) startCasualSession();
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
            // Save then load next question or advance player
            updateCard('slide-right');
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

        // Clear favourites button: remove all saved questions
        if (clearFavoritesBtn) {
            clearFavoritesBtn.addEventListener('click', () => {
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
                if (favoritesList.classList.contains('collapsed')) {
                    favoritesToggleBtn.textContent = '▼';
                } else {
                    favoritesToggleBtn.textContent = '▲';
                }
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
            questionCard.dataset.hint = dx > threshold ? 'save' : dx < -threshold ? 'skip' : '';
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
        questionCard.addEventListener('touchstart', e => handleStart(e.touches[0].clientX));
        questionCard.addEventListener('touchmove', e => handleMove(e.touches[0].clientX));
        questionCard.addEventListener('touchend', handleEnd);
        // Mouse events (for desktop)
        questionCard.addEventListener('mousedown', e => handleStart(e.clientX));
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

        // Share the current question (native share sheet on phones, clipboard elsewhere)
        const shareBtn = document.getElementById('shareBtn');
        if (shareBtn) {
            shareBtn.addEventListener('click', async () => {
                if (!currentQuestion) return;
                const text = `${currentQuestion}\n\n(from Spark)`;
                try {
                    if (navigator.share) {
                        try {
                            await navigator.share({ text });
                            return;
                        } catch (shareErr) {
                            if (shareErr && shareErr.name === 'AbortError') return;
                            // Share sheet unavailable: fall through to copying
                        }
                    }
                    await navigator.clipboard.writeText(text);
                    shareBtn.textContent = 'Copied!';
                } catch (err) {
                    if (err && err.name === 'AbortError') return; // user closed share sheet
                    shareBtn.textContent = 'Couldn’t copy';
                }
                setTimeout(() => { shareBtn.textContent = 'Share'; }, 1500);
            });
        }

        // Option toggles
        // Toggle for sensitive topics filter
        sensitiveFilterToggle.addEventListener('change', (e) => {
            filterSensitive = e.target.checked;
            try { localStorage.setItem('sparkFilterSensitive', filterSensitive ? '1' : '0'); } catch (err) {}
            // Rebuild the deck so the change applies from the next question on
            currentDeck = [];
            deckIndex = 0;
        });
        try {
            filterSensitive = localStorage.getItem('sparkFilterSensitive') === '1';
            sensitiveFilterToggle.checked = filterSensitive;
        } catch (err) {}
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
            if (categoryContainer && !categoryContainer.contains(e.target) && e.target !== categoryToggleBtn) {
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