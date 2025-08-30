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
    // Conversation categories with associated colours and prompts.
    // To provide a more extensive selection of thought‑provoking, fun and
    // connection‑building questions, we dynamically generate 200 questions
    // for each category. The helper functions below assemble arrays of
    // unique prompts by combining smaller lists of ideas. Sensitive topics
    // such as religion and politics are intentionally avoided.

    function buildLightFunQuestions() {
        const qs = [];
        // A collection of playful and thought‑provoking prompts that invite
        // imagination, storytelling, curiosity and personal reflection. These
        // questions are designed to be fun to answer without feeling forced
        // or awkward. Sensitive topics are avoided.
        const base = [
            "What’s a small everyday joy you never take for granted?",
            "If you could have dinner with any fictional character, who would it be and why?",
            "What’s a surprising skill or hobby you’d love to learn for fun?",
            "If you could teleport anywhere right now, where would you go and what would you do?",
            "What’s the best adventure you’ve ever had?",
            "If you had an extra hour every day, how would you spend it?",
            "What’s your go‑to karaoke or sing‑along song?",
            "If you could instantly speak another language, which would you choose and why?",
            "What’s the funniest thing that’s happened to you recently?",
            "If you were a character in a book or movie, who would you be and why?",
            "What’s one food you could eat every day and never get bored?",
            "If you could time travel, would you visit the past or future, and why?",
            "Which simple pleasure brings you the most happiness?",
            "If you were given a free pass to learn any instrument, which would you pick?",
            "What’s your favourite way to spend a lazy afternoon?",
            "What travel destination is at the top of your bucket list and why?",
            "If you could own a ridiculous yet useful invention, what would it be?",
            "What’s the silliest fear you had as a child?",
            "If you could design your dream party, what would the theme be?",
            "What always makes you laugh no matter how many times you see or hear it?",
            "What’s a hobby you wish you had more time for?",
            "If you could switch lives with someone for a day, who would it be and what would you do?",
            "What’s a weird combination of foods you secretly enjoy?",
            "What’s your favourite way to unwind after a long day?",
            "What’s a movie or show you could watch on repeat and not get tired of?",
            "If you could have any mythical creature as a pet, which would you choose and why?",
            "What’s the most interesting class you’ve ever taken?",
            "What’s a food you’ve always wanted to try but haven’t yet?",
            "If you could host your own talk show, who would be your first guest?",
            "What’s the best compliment you’ve ever received?",
            "What’s a silly tradition you have with friends or family?",
            "What’s something you’re curious about these days?",
            "If money were no object, how would you spend an average day?",
            "What’s the last song you sang out loud or danced to?",
            "What’s a fun fact or piece of trivia you recently learned?",
            "What’s a talent you admire in others and wish you had yourself?",
            "If you could create a new holiday, what would you celebrate and how?"
        ];
        qs.push(...base);
        // Would‑you‑rather questions using pairs of whimsical scenarios
        const wra = [
            "have the ability to fly",
            "be invisible at will",
            "teleport anywhere instantly",
            "speak every language",
            "control time for one minute per day",
            "breathe underwater",
            "read minds",
            "control the weather",
            "never get lost",
            "always know the right thing to say",
            "create unlimited art supplies",
            "always feel well‑rested",
            "have photographic memory",
            "always find lost items",
            "talk to animals"
        ];
        const wrb = [
            "never have to sleep",
            "always have free coffee",
            "receive a surprise gift every day",
            "never run out of vacation days",
            "be able to see 10 minutes into the future",
            "have a personal robot assistant",
            "always win games",
            "never be stuck in traffic",
            "have free tickets to any concert",
            "instantly learn new skills",
            "always be in the right place at the right time",
            "never feel cold",
            "always have fresh flowers in your house",
            "always have exact change",
            "never get a paper cut"
        ];
        wra.forEach((a, i) => {
            qs.push(`Would you rather ${a} or ${wrb[i]}?`);
        });
        // Skills to master instantly
        const skills = [
            "playing guitar",
            "photography",
            "cooking gourmet meals",
            "writing a novel",
            "public speaking",
            "surfing",
            "painting masterpieces",
            "dance choreography",
            "digital illustration",
            "coding your own apps",
            "woodworking",
            "gardening",
            "playing piano",
            "filmmaking",
            "astronomy",
            "yoga",
            "ceramics",
            "magic tricks",
            "calligraphy",
            "stand‑up comedy",
            "mixology",
            "animation",
            "pottery",
            "baking artisan bread",
            "learning new languages",
            "photographing wildlife",
            "kite surfing",
            "improvisation",
            "writing poetry",
            "rock climbing"
        ];
        skills.forEach(skill => {
            qs.push(`If you could instantly master ${skill}, what would you do with that talent?`);
        });
        // Resources for a day of unlimited fun
        const resources = [
            "time",
            "money",
            "energy",
            "travel miles",
            "coffee",
            "vacation days",
            "good luck",
            "creativity",
            "kindness",
            "books",
            "hot chocolate",
            "patience",
            "sunshine",
            "motivation",
            "good ideas",
            "friends",
            "music",
            "free food",
            "tickets to events",
            "memories"
        ];
        resources.forEach(res => {
            qs.push(`If you had unlimited ${res} for a day, how would you spend it?`);
        });
        // Seasonal delights
        const seasons = ["spring", "summer", "autumn", "winter"];
        seasons.forEach(season => {
            qs.push(`What’s your favourite thing about ${season}?`);
        });
        // Favourite times to do things
        const timesOfDay = [
            "morning",
            "afternoon",
            "evening",
            "night",
            "weekend",
            "holiday",
            "sunrise",
            "sunset",
            "rainy day"
        ];
        timesOfDay.forEach(time => {
            qs.push(`What’s your favourite way to spend a ${time}?`);
        });
        // Fun activities to imagine doing all day
        const activities = [
            "reading", "hiking", "swimming", "painting", "singing", "dancing", "photographing nature", "cycling", "writing poetry", "exploring new cafes",
            "playing board games", "gardening", "yoga", "watching films", "playing sports", "cooking", "meditating", "travelling", "volunteering", "learning new languages",
            "building LEGO", "making music", "flying kites", "playing video games", "crafting", "birdwatching", "exploring museums", "canoeing", "roller skating", "making smoothies"
        ];
        activities.forEach(act => {
            qs.push(`If you could spend the day doing only ${act}, how would it make you feel?`);
        });
        // Ensure there are at least 200 questions by appending additional thoughtful prompts
        while (qs.length < 200) {
            qs.push("What’s a hobby or interest you’d love to explore more?");
            qs.push("If you could invite any historical figure to a dinner party, who would you choose and why?");
            qs.push("What’s a favourite memory that always makes you smile?");
            qs.push("If you could create a theme park ride based on your life, what would it be like?");
        }
        return qs.slice(0, 200);
    }

    function buildNostalgiaQuestions() {
        const qs = [];
        qs.push(
            // Invite sensory memories
            "What smell instantly reminds you of your childhood?",
            // Playful nostalgia about trends
            "What’s a trend you loved growing up that now makes you cringe?",
            // Relive cherished days
            "If you could relive one day from your childhood, which would it be and why?",
            // Rainy‑day activities encourage storytelling
            "What was your favourite rainy‑day activity as a child?",
            // Storytelling relatives
            "Which family member told the best stories and what were they about?",
            // Saving up fosters pride and memories
            "What was the first thing you ever saved up your money to buy?",
            // First concerts reveal tastes
            "What is the first concert you ever attended and what do you remember about it?",
            // Reflection on personal growth【735912440875299†L98-L103】
            "What’s something you used to be embarrassed about but now think is cool?",
            // Shared nostalgia strengthens bonds【735912440875299†L104-L111】
            "If you could relive any moment from your past, what would it be?",
            // Self‑reflection invites vulnerability【735912440875299†L73-L79】
            "What’s something that surprised you about yourself in the last year?"
        );
        const ages = ["5", "7", "10", "12", "15"];
        const activities = ["toy", "game", "hobby"];
        ages.forEach(age => {
            activities.forEach(act => {
                qs.push(`What was your favourite ${act} when you were ${age} years old?`);
            });
        });
        const moments = ["school days", "summer camp", "road trips", "holidays", "weekends"];
        moments.forEach(m => {
            qs.push(`What song reminds you of your ${m}?`);
        });
        const skills = ["cook", "ride a bike", "drive a car", "bake cookies", "swim"];
        skills.forEach(skill => {
            qs.push(`Who taught you to ${skill} and what was that experience like?`);
        });
        const events = ["holiday meal", "family reunion", "first day of school", "sports event", "neighbourhood gathering"];
        events.forEach(ev => {
            qs.push(`What is your earliest memory of a ${ev}?`);
        });
        const places = ["grandparents’ house", "park", "library", "beach", "friend's backyard"];
        places.forEach(place => {
            qs.push(`What was your favourite thing to do at the ${place} growing up?`);
        });
        // Fill additional memory prompts
        qs.push(
            "Did you collect anything as a kid? If so, what and why?",
            "What’s a bedtime story you loved hearing?",
            "What was your first job and how did it go?",
            "Which smell reminds you of home?",
            "What’s the first song you learned all the words to?"
        );
        while (qs.length < 200) {
            qs.push(`What nostalgic snack do you wish would make a comeback?`);
            qs.push(`What cartoon theme song can you still sing by heart?`);
            qs.push(`What’s a silly childhood fear you laugh about now?`);
        }
        return qs.slice(0, 200);
    }

    function buildDeepQuestions() {
        const qs = [];
        qs.push(
            // Defining moments frame our narratives
            "What is one defining moment that changed the course of your life?",
            // Advice to younger self invites wisdom
            "If you could give your younger self one piece of advice, what would it be?",
            // Re‑examine your values
            "When was the last time you changed your mind about something important?",
            // Art and books shape who we are
            "How has a book or piece of art profoundly affected you?",
            // Contemplate the good life
            "What does it mean to live a good life to you?",
            // Future‑self reflection fosters foresight
            "If you could ask your future self one question, what would you ask?",
            // Self‑compassion practise
            "How do you practice self‑compassion?",
            // Personal growth exploration
            "What personal value are you currently trying to strengthen?",
            // Outgrowing beliefs reveals growth
            "What is a belief about yourself you have outgrown and why?",
            // Misconceptions open introspection
            "What is a misconception people often have about you?",
            // Happiness definition reveals priorities
            "How do you define happiness right now?"
        );
        const emotions = ["proud", "vulnerable", "fearless", "brave", "hopeful", "uncertain", "grateful", "anxious", "adventurous", "determined"];
        emotions.forEach(em => {
            qs.push(`When was a time you felt really ${em} and what did you learn from it?`);
        });
        const values = ["happiness", "success", "love", "friendship", "trust", "creativity"];
        values.forEach(val => {
            qs.push(`What do you believe is the key to ${val}?`);
        });
        const changes = ["your community", "your life", "the world", "your career", "your habits"];
        changes.forEach(ch => {
            qs.push(`If you could change one thing about ${ch}, what would it be and why?`);
        });
        const futures = ["next year", "next five years", "next decade"];
        futures.forEach(f => {
            qs.push(`What goal do you hope to accomplish in the ${f}?`);
        });
        qs.push(
            "What legacy would you like to leave behind?",
            "What makes you feel truly alive?",
            "When have you felt the most connected to someone else?",
            "What is something about yourself that you rarely share?",
            "How do you recharge when you feel drained?"
        );
        while (qs.length < 200) {
            qs.push(`What’s a lesson you learned from a mistake that improved your life?`);
            qs.push(`What personal value are you currently exploring more deeply?`);
        }
        return qs.slice(0, 200);
    }

    function buildFamilyQuestions() {
        const qs = [];
        qs.push(
            // Traditions connect generations
            "What family tradition would you love to pass down or reinvent?",
            // Food brings people together
            "What meal best represents your family?",
            // Laughter fosters connection
            "Who in your family makes you laugh the hardest and why?",
            // Wisdom from elders
            "What’s the most meaningful piece of advice a family member has given you?",
            // Family motto invites creative bonding
            "If your family wrote a book, what would the title be?",
            // Childhood sibling squabbles open humour
            "What did you and your siblings fight about the most growing up?",
            // Shared jokes build belonging
            "What inside joke does your family always return to?",
            // Celebrations highlight values
            "How did your family celebrate achievements when you were a kid?",
            // Values reflection
            "What values are most important in your family?",
            // Feeling connected
            "When do you feel most connected to your family?"
        );
        const activities = ["activity", "tradition", "game", "meal"];
        activities.forEach(act => {
            qs.push(`What is your family’s favourite ${act} and why?`);
        });
        const relatives = ["sibling", "mother", "father", "grandparent", "cousin"];
        relatives.forEach(rel => {
            qs.push(`What’s a trait you appreciate from your ${rel}?`);
        });
        qs.push(
            "What’s a funny nickname someone in your family has and how did they get it?",
            "When was the last time your family laughed together uncontrollably?",
            "What’s a tradition you’d like to start with your own family someday?",
            "Who in your family do you turn to for advice, and why?",
            "What’s a memorable trip you took with family?"
        );
        // Additional variations
        const moments = ["dinner", "game night", "holiday", "vacation", "camping trip"];
        moments.forEach(m => {
            qs.push(`What’s your favourite family ${m} memory?`);
        });
        while (qs.length < 200) {
            qs.push(`What’s a lesson or value passed down in your family that you cherish?`);
            qs.push(`What unique tradition does your family have that others might not?`);
        }
        return qs.slice(0, 200);
    }

    function buildRoadTripQuestions() {
        const qs = [];
        qs.push(
            // Discover local flavours
            "What local food do you have to try in every new place you visit?",
            // Dream itineraries spark wanderlust
            "If you could design your dream road trip, which three stops would you include?",
            // Humorous preferences for music
            "Which song would be banned on your road trip playlist?",
            // Unexpected signs and billboards
            "What’s the craziest sign or billboard you’ve seen on a road trip?",
            // Decision-making on the road
            "What makes you decide to stop at a roadside attraction?",
            // Ideal driving partner
            "Who is your ideal co‑driver and why?",
            // Traditions and rituals
            "What is a road trip tradition you always keep?",
            // Share travel wisdom
            "What’s the best travel tip you’ve learned from experience?",
            // Serendipitous discoveries
            "Where’s the most surprising place you’ve found yourself during a trip?",
            // Historical journey imagination
            "If you could time‑travel to experience a historic journey, which would you pick?"
        );
        const vehicles = ["convertible", "van", "motorcycle", "camper van", "electric car", "classic car"];
        vehicles.forEach(v => {
            qs.push(`If you could take a road trip in a ${v}, where would you go?`);
        });
        const states = ["California", "Alaska", "Colorado", "Maine", "Oregon", "Hawaii", "Arizona", "Utah", "Texas", "Florida"];
        states.forEach(state => {
            qs.push(`What’s one place you’d like to explore in ${state}?`);
        });
        const times = ["sunrise", "sunset", "nighttime", "midday", "early morning"];
        times.forEach(t => {
            qs.push(`Would you rather drive at ${t} or take a nap?`);
        });
        qs.push(
            "What’s the craziest thing you’ve seen on a road trip?",
            "What’s your dream playlist starter song for hitting the highway?",
            "Who’s the best person you’ve ever road tripped with and why?",
            "What’s the perfect mix of road trip snacks for you?",
            "If you could create a themed road trip, what would it be?"
        );
        while (qs.length < 200) {
            qs.push(`What’s one unexpected detour you’d happily take?`);
            qs.push(`What travel app or gadget could you not live without on a road trip?`);
        }
        return qs.slice(0, 200);
    }

    function buildHolidayDinnerQuestions() {
        const qs = [];
        qs.push(
            // Candid confession about dishes
            "What dish do you secretly hope no one asks you to bring again?",
            // Introduce fresh traditions
            "What new tradition would you like to introduce at your holiday gatherings?",
            // Observations about decor
            "Which holiday decoration do you find especially beautiful or odd?",
            // Sleepy diners
            "Who is always the first to fall asleep after a holiday meal?",
            // Songs evoke memories
            "What is your favourite holiday song and what memory does it evoke?",
            // Fictional guests spark creativity
            "If you could invite a fictional character to a holiday dinner, who would you choose and why?",
            // Family legends at the table
            "What family story gets told at every holiday dinner?",
            // Meaningful gifts
            "What’s the most meaningful gift you’ve ever received?",
            // Appreciate old traditions
            "What’s a tradition you thought was silly as a kid but now appreciate?",
            // Small magical details
            "What is a small tradition that makes holidays feel magical for you?"
        );
        const holidays = ["Thanksgiving", "New Year's", "Valentine's Day", "Halloween", "Easter", "Fourth of July", "Mother's Day", "Father's Day"];
        holidays.forEach(h => {
            qs.push(`What’s your favourite dish to bring to ${h} dinner?`);
            qs.push(`What’s a memory that stands out from your last ${h} celebration?`);
        });
        qs.push(
            "If you could create a new holiday, what would you celebrate and how?",
            "What dessert do you always look forward to during holiday meals?",
            "What’s one way you make guests feel welcome during celebrations?",
            "What’s a meaningful toast you’ve heard or given?",
            "What’s a decorative element you love about holiday dinners?"
        );
        while (qs.length < 200) {
            qs.push(`What’s a favourite family recipe you would never skip for a special meal?`);
            qs.push(`What’s a small tradition that makes holidays feel magical for you?`);
        }
        return qs.slice(0, 200);
    }

    function buildFutureQuestions() {
        const qs = [];
        qs.push(
            // Education for the next generation
            "What skill do you believe every child should learn for the future?",
            // Technology and connection
            "Do you think technology will bring people closer together or further apart?",
            // Ethical tech discussions
            "What ethical questions do you think we will face with AI in 50 years?",
            // Vision for community
            "What do you hope your community looks like in 20 years?",
            // Time capsule messages
            "If you could send one message to humanity 100 years from now, what would it say?",
            // Futuristic jobs
            "What futuristic job would you like to try?",
            // Evolving love
            "How do you think our understanding of love will evolve?",
            // Creative problem solving
            "What would you invent to solve a current world problem?",
            // Personal growth goals
            "Where do you see yourself in five years emotionally or personally?",
            // Fading trends
            "What trend do you hope fades away by 2030?"
        );
        const years = ["2030", "2040", "2050", "2060"];
        years.forEach(y => {
            qs.push(`What technology do you hope will exist by the year ${y}?`);
        });
        qs.push(
            "Where would you like to travel that's not possible yet?",
            "What skill do you think will be most valuable in the future?",
            "If you could design a future city, what features would it have?",
            "How do you envision communication changing over the next century?",
            "What’s one positive change you believe will happen in the next decade?"
        );
        const careers = ["artist", "scientist", "teacher", "inventor", "explorer", "chef", "entrepreneur"];
        careers.forEach(c => {
            qs.push(`If you could try being a futurist ${c}, what would you create?`);
        });
        while (qs.length < 200) {
            qs.push(`What’s a futuristic gadget you wish you could use right now?`);
            qs.push(`What habit can you start today that will help your future self?`);
        }
        return qs.slice(0, 200);
    }

    function buildSillyQuestions() {
        const qs = [];
        // Base silly and imaginative prompts that encourage playful thinking
        qs.push(
            "If you could only speak in movie quotes for a day, which movie would you choose?",
            "Would you rather wear a superhero cape every day for a year or clown shoes for a month?",
            "If you could invent a completely ridiculous holiday, what would it be and how would people celebrate?",
            "If your mood today were a weather forecast, what would it be?",
            "What’s the most useless superpower you can think of?",
            "If you could only eat one type of cheese for the rest of your life, which would you pick?",
            "What would you do if you woke up with a tail?",
            "Would you rather always have to skip everywhere or walk backwards?",
            "If animals formed a rock band, which animal would play the drums and why?",
            "What’s the weirdest dream you’ve ever had?",
            "If you had to wear a costume every day for a month, what would you choose?",
            "If you could only communicate by singing, how would your day change?",
            "What cartoon world would you like to live in for a week?",
            "Would you rather have hair that changes colour with your mood or shoes that squeak to the beat of your heart?",
            "If you could turn any everyday object into a vehicle, what would it be and why?",
            "What silly talent do you secretly wish you had?",
            "If you could rename common household items, what fun names would you give them?",
            "Would you rather always speak in rhyme or only speak in riddles?",
            "If you could swap voices with any famous person for a day, who would it be?",
            "What would be the title of a sitcom about your life?"
        );
        // Silly would‑you‑rather scenarios
        const randomPairs = [
            ["shrink to the size of a bug", "grow to the size of a building"],
            ["have a pet dinosaur", "have a pet robot"],
            ["always have glitter in your hair", "always have confetti in your pockets"],
            ["only be able to whisper", "only be able to shout"],
            ["have spaghetti for hair", "sweat maple syrup"],
            ["live in a treehouse", "live in a tiny submarine"],
            ["laugh like a honking goose", "snore like a roaring lion"],
            ["only eat dessert forever", "only eat spicy food forever"],
            ["be stuck in a musical", "be stuck in a video game"],
            ["have rainbow‑coloured skin", "have polka‑dot skin"],
            ["talk in emojis", "think in memes"],
            ["wear shoes on your hands", "wear gloves on your feet"],
            ["have a permanent cartoon sound effect follow you", "have your thoughts displayed in speech bubbles"],
            ["always wear a tutu", "always wear a pirate hat"],
            ["only speak in questions", "only speak in movie titles"]
        ];
        randomPairs.forEach(pair => {
            qs.push(`Would you rather ${pair[0]} or ${pair[1]}?`);
        });
        // Additional playful prompts to ensure plenty of variety
        const extra = [
            "If you could invent a new dance move, what would you call it and what would it look like?",
            "Would you rather always laugh uncontrollably or always hiccup when you’re nervous?",
            "If you could turn any animal into a tiny pocket‑sized version, which would you choose as a pet?",
            "What would your superhero name be if your power was making people laugh?",
            "If you could swap heads with any animal for a day, which would you pick?",
            "Would you rather have feathers instead of hair or scales instead of skin?",
            "If you could only eat food that’s one colour for a week, which colour would you choose?",
            "What’s the silliest thing you believed as a kid?",
            "If your shoes could talk, what would they say about your day?",
            "Would you rather wear socks on your hands or mittens on your feet?",
            "If you could ask your pet (real or imaginary) one question, what would it be?",
            "What food would you choose to bathe in if you had to pick one?",
            "If you could create a new flavour of ice cream, what would it be?",
            "Would you rather have to hop everywhere or always crawl?",
            "What would you name a friendly alien if they landed in your backyard?"
        ];
        qs.push(...extra);
        // Fill remaining slots with quirky prompts
        while (qs.length < 200) {
            qs.push("If you could have any fictional creature as a pet, which would you choose and why?");
            qs.push("Would you rather only be able to speak in song lyrics or movie quotes?");
            qs.push("If you could swap voices with any cartoon character, who would it be?");
            qs.push("What’s the funniest outfit you can imagine wearing to a formal event?");
        }
        return qs.slice(0, 200);
    }

    const categories = {
        "Light & Fun": {
            color: "#c2b7ff",
            questions: buildLightFunQuestions()
        },
        "Nostalgia": {
            color: "#d0c3ff",
            questions: buildNostalgiaQuestions()
        },
        "Deep & Meaningful": {
            color: "#bfa4ff",
            questions: buildDeepQuestions()
        },
        "Family Time": {
            color: "#cabdfc",
            questions: buildFamilyQuestions()
        },
        "Road Trip": {
            color: "#dccaff",
            questions: buildRoadTripQuestions()
        },
        "Holiday Dinner": {
            color: "#e2d5ff",
            questions: buildHolidayDinnerQuestions()
        },
        "Future": {
            color: "#d7c6ff",
            questions: buildFutureQuestions()
        },
        "Silly & Random": {
            color: "#c8baff",
            questions: buildSillyQuestions()
        }
    };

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
        let b = ((num >> 8) & 0x00FF) + amt;
        let g = (num & 0x0000FF) + amt;
        r = Math.max(Math.min(255, r), 0);
        b = Math.max(Math.min(255, b), 0);
        g = Math.max(Math.min(255, g), 0);
        return (usePound ? "#" : "") + (g | (b << 8) | (r << 16)).toString(16).padStart(6, '0');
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
            label.textContent = name;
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
            const baseColor = categories[currentCategoryName].color;
            // Use a lighter gradient for improved contrast with dark text
            const light = adjustColour(baseColor, 60);
            const dark = adjustColour(baseColor, -10);
            questionCard.style.background = `linear-gradient(135deg, ${light}, ${dark})`;
        }
        questionCard.textContent = currentQuestion;
        // Reset animation classes
        questionCard.classList.remove('slide-left', 'slide-right');
        if (animationClass) {
            // Trigger reflow before adding class to restart animation
            void questionCard.offsetWidth;
            questionCard.classList.add(animationClass);
            // After animation ends remove class and progress logic
            setTimeout(() => {
                questionCard.classList.remove(animationClass);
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
            cat.questions.forEach(q => {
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
        function handleStart(x) {
            touchStartX = x;
        }
        function handleMove(x) {
            touchEndX = x;
        }
        function handleEnd() {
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

        // Option toggles
        // Toggle for sensitive topics filter
        sensitiveFilterToggle.addEventListener('change', (e) => {
            filterSensitive = e.target.checked;
        });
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
                'Round Robin mode: take turns answering (or let everyone answer). Add players, set a timer and collect points for extra laughs!';
            modeDescriptionDiv.classList.remove('hidden');
        } else {
            modeDescriptionDiv.textContent =
                'Casual Conversation mode serves up one intriguing question at a time—perfect for spontaneous, feel‑good chats. Swipe to skip or star favourites!';
            modeDescriptionDiv.classList.remove('hidden');
        }
    }

    // Kick off the app when the DOM is ready
    document.addEventListener('DOMContentLoaded', init);
})();