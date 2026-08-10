


window.currentRecognitionLang = localStorage.getItem('signbridge_speech_lang') || 'id-ID';
window.speechRecognitionInstance = null;
window.isSpeechRecognizing = false;
window.speechShouldRestart = false;
window.recognitionSilenceTimer = null;
window.consecutiveLowQualityCount = 0;
window.lastLanguageSwitchTime = 0;
window.lastFinalTranscriptChunk = "";

const voiceFeedbackMap = {
    "Raise Hand": "Excuse me, I have a question.",
    "Understand": "I understand.",
    "Don't Understand": "I don't understand.",
    "Repeat Please": "Could you repeat that, please?",
    "Yes": "Yes.",
    "No": "No.",
    "Borrow Pencil": "May I borrow a pencil?",
    "Need Help": "I need some help.",
    "Present": "I'm here.",
    "Bathroom": "Excuse me, may I go to the restroom?",
    "Speak Slower": "Could you speak a little slower, please?",
    "Page Number": "What page are we on?",
    "Thank You": "Thank you.",
    "Finished": "I have finished.",
    "Not Feeling Well": "I'm not feeling well."
};
window.voiceFeedbackMap = voiceFeedbackMap;

function updateLanguageIndicator(lang) {
    const langTextEl = document.getElementById('teacher-current-lang-text');
    const targetLang = lang || window.currentRecognitionLang || 'id-ID';

    if (langTextEl) {
        if (targetLang.startsWith('id')) {
            langTextEl.innerHTML = `🇮🇩 Indonesian`;
        } else {
            langTextEl.innerHTML = `🇺🇸 English`;
        }
    }
}

function appendFinalTranscript(finalTranscript) {
    if (!finalTranscript) return;
    const cleanText = finalTranscript.trim();
    if (!cleanText) return;

    
    if (window.lastFinalTranscriptChunk === cleanText) return;

    const finalTextSpan = document.getElementById('final-text');
    if (finalTextSpan) {
        const existingText = finalTextSpan.textContent.trim();
        if (existingText.endsWith(cleanText)) return;

        const newText = existingText ? `${existingText} ${cleanText}` : cleanText;
        finalTextSpan.textContent = newText;
        window.lessonTranscript = newText;
        window.lastFinalTranscriptChunk = cleanText;

        
        window.consecutiveLowQualityCount = 0;

        
        if (typeof syncTranscript === 'function') {
            syncTranscript(window.lessonTranscript);
        } else if (typeof broadcastSubtitle === 'function') {
            broadcastSubtitle(window.lessonTranscript);
        }
    }
}

function switchRecognitionLanguage(newLang) {
    const now = Date.now();
    
    if (now - window.lastLanguageSwitchTime < 3000) return;

    let targetLang = newLang;
    if (!targetLang) {
        targetLang = window.currentRecognitionLang.startsWith('id') ? 'en-US' : 'id-ID';
    }

    window.currentRecognitionLang = targetLang;
    window.lastLanguageSwitchTime = now;
    window.consecutiveLowQualityCount = 0;
    localStorage.setItem('signbridge_speech_lang', targetLang);
    updateLanguageIndicator(targetLang);

    if (window.speechRecognitionInstance) {
        window.speechRecognitionInstance.lang = targetLang;
        if (window.isSpeechRecognizing) {
            try {
                window.speechRecognitionInstance.stop();
            } catch (e) {
                console.warn("[Speech switch exception]:", e);
            }
        }
    }
}

function restartRecognition() {
    if (!window.speechShouldRestart) return;

    const statusBadge = document.getElementById('caption-status-badge');
    if (statusBadge) statusBadge.innerHTML = "🟡 Starting...";

    setTimeout(() => {
        if (window.speechRecognitionInstance && window.speechShouldRestart && !window.isSpeechRecognizing) {
            try {
                window.speechRecognitionInstance.lang = window.currentRecognitionLang || 'id-ID';
                window.speechRecognitionInstance.start();
            } catch (e) {
                console.warn("[Speech restart warning]:", e);
            }
        }
    }, 150);
}

function handleRecognitionError(event) {
    const errorType = event ? (event.error || event) : 'unknown';
    console.warn("[Speech Recognition Error]:", errorType);

    if (errorType === 'not-allowed' || errorType === 'service-not-allowed') {
        window.speechShouldRestart = false;
        if (typeof showToast === 'function') showToast("Microphone access denied.");
    } else if (errorType === 'no-speech') {
        window.consecutiveLowQualityCount++;
        
        if (window.consecutiveLowQualityCount >= 3) {
            console.log("[Auto-Language Strategy]: Repeated no-speech/poor recognition. Switching language...");
            switchRecognitionLanguage();
        }
    } else if (errorType === 'network' || errorType === 'aborted') {
        if (window.speechShouldRestart) {
            restartRecognition();
        }
    }
}

function initializeRecognitionManager() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const btnStart = document.getElementById('btn-start-caption');
    const btnStop = document.getElementById('btn-stop-caption');
    const btnReset = document.getElementById('btn-reset-caption');
    
    const statusBadge = document.getElementById('caption-status-badge');
    const placeholder = document.getElementById('transcript-placeholder');
    const activeArea = document.getElementById('active-transcript-area');
    const finalTextSpan = document.getElementById('final-text');
    const interimTextSpan = document.getElementById('interim-text');
    const container = document.getElementById('transcript-container');
    const micIcon = document.getElementById('mic-icon');

    updateLanguageIndicator(window.currentRecognitionLang);

    finalTextSpan?.addEventListener('input', (e) => {
        window.lessonTranscript = e.target.textContent.trim();
        if (typeof syncTranscript === 'function') syncTranscript(window.lessonTranscript);
    });

    btnReset?.addEventListener('click', () => {
        window.lessonTranscript = "";
        window.lastFinalTranscriptChunk = "";
        if (finalTextSpan) finalTextSpan.textContent = "";
        if (interimTextSpan) interimTextSpan.textContent = "";
        if (typeof clearLiveTranscript === 'function') clearLiveTranscript();
        if (statusBadge && statusBadge.innerHTML.includes("Stopped")) {
            if (placeholder) placeholder.style.display = 'block';
            activeArea?.classList.add('hidden');
            activeArea?.classList.remove('block');
        }
        if (typeof checkSummaryAvailability === 'function') checkSummaryAvailability();
        if (typeof clearSummary === 'function') clearSummary();
    });

    if (!SpeechRecognition) {
        if (placeholder) {
            placeholder.textContent = "Speech Recognition is not supported in this browser.";
            placeholder.classList.remove('italic', 'text-gray-400', 'dark:text-gray-500');
            placeholder.classList.add('text-red-500', 'font-bold');
        }
        return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = window.currentRecognitionLang || "id-ID";
    window.speechRecognitionInstance = recognition;

    function resetSilenceTimer() {
        clearTimeout(window.recognitionSilenceTimer);
        if (window.speechShouldRestart) {
            window.recognitionSilenceTimer = setTimeout(() => {
                if (window.isSpeechRecognizing) recognition.stop();
            }, 8000); 
        }
    }

    recognition.onstart = () => {
        window.isSpeechRecognizing = true;
        if (statusBadge) statusBadge.innerHTML = "🟢 Listening";
        micIcon?.classList.add('animate-pulse', 'text-red-500');
        if (placeholder) placeholder.style.display = 'none';
        activeArea?.classList.remove('hidden');
        activeArea?.classList.add('block');
        resetSilenceTimer();
        
        
        if (typeof broadcastTeacherState === 'function') broadcastTeacherState('listening');
        if (typeof broadcastSystemMessage === 'function') broadcastSystemMessage('Teacher started live captioning.');
    };

    recognition.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
                finalTranscript += transcript + ' ';
            } else {
                interimTranscript += transcript;
            }
        }

        if (finalTranscript.trim()) {
            appendFinalTranscript(finalTranscript);
        }

        if (interimTextSpan) interimTextSpan.textContent = interimTranscript;
        if (container) container.scrollTop = container.scrollHeight;
        resetSilenceTimer();
    };

    recognition.onerror = (event) => {
        handleRecognitionError(event);
    };

    recognition.onend = () => {
        window.isSpeechRecognizing = false;
        clearTimeout(window.recognitionSilenceTimer);

        if (window.speechShouldRestart) {
            restartRecognition();
        } else {
            if (statusBadge) statusBadge.innerHTML = "🔴 Stopped";
            micIcon?.classList.remove('animate-pulse', 'text-red-500');
            if (typeof checkSummaryAvailability === 'function') checkSummaryAvailability();
            
            if (typeof broadcastTeacherState === 'function') broadcastTeacherState('stopped');
            if (typeof broadcastSystemMessage === 'function') broadcastSystemMessage('Teacher stopped live captioning.');
        }
    };

    btnStart?.addEventListener('click', () => {
        startSpeechRecognition();
    });

    btnStop?.addEventListener('click', () => { 
        stopSpeechRecognition();
    });
}

function startSpeechRecognition() {
    if (!window.speechRecognitionInstance) {
        initializeRecognitionManager();
    }

    if (!window.isSpeechRecognizing) {
        window.speechShouldRestart = true;
        const statusBadge = document.getElementById('caption-status-badge');
        if (statusBadge) statusBadge.innerHTML = "🟡 Starting...";
        try {
            if (window.speechRecognitionInstance) {
                window.speechRecognitionInstance.lang = window.currentRecognitionLang || 'id-ID';
                window.speechRecognitionInstance.start();
            }
        } catch(e) {
            console.warn("[startSpeechRecognition warning]:", e);
        }
    }
}

function stopSpeechRecognition() {
    window.speechShouldRestart = false; 
    if (window.isSpeechRecognizing && window.speechRecognitionInstance) {
        try {
            window.speechRecognitionInstance.stop(); 
        } catch(e) {
            console.warn("[stopSpeechRecognition warning]:", e);
        }
    } else {
        if (typeof checkSummaryAvailability === 'function') checkSummaryAvailability();
    }
}

function initSpeechRecognition() {
    initializeRecognitionManager();
}


window.initializeRecognitionManager = initializeRecognitionManager;
window.switchRecognitionLanguage = switchRecognitionLanguage;
window.restartRecognition = restartRecognition;
window.updateLanguageIndicator = updateLanguageIndicator;
window.appendFinalTranscript = appendFinalTranscript;
window.handleRecognitionError = handleRecognitionError;
window.startSpeechRecognition = startSpeechRecognition;
window.stopSpeechRecognition = stopSpeechRecognition;

function initVoicePersonality() {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const voices = synth.getVoices();
    if (voices.length === 0) return; 

    const preferredNames = [
        "Google US English Male",
        "Microsoft David",
        "Microsoft Guy",
        "Microsoft Ryan"
    ];

    for (let name of preferredNames) {
        const found = voices.find(v => v.name.includes(name));
        if (found) {
            window.selectedVoice = found;
            return;
        }
    }

    const englishMale = voices.find(v => v.lang.startsWith('en-') && 
        (v.name.toLowerCase().includes('male') || v.name.includes('David') || 
         v.name.includes('Guy') || v.name.includes('Ryan') || 
         v.name.includes('Brian') || v.name.includes('George')));
    
    if (englishMale) {
        window.selectedVoice = englishMale;
        return;
    }

    const englishVoice = voices.find(v => v.lang.startsWith('en-'));
    if (englishVoice) {
        window.selectedVoice = englishVoice;
        return;
    }

    window.selectedVoice = voices[0];
}

if (window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = initVoicePersonality;
    initVoicePersonality(); 
}

function speakDetectedGesture(gestureName) {
    if (!voiceFeedbackMap[gestureName]) return;
    if (window.lastSpokenGesture === gestureName) return;

    window.lastSpokenGesture = gestureName;

    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel(); 

    const utterance = new SpeechSynthesisUtterance(voiceFeedbackMap[gestureName]);
    utterance.rate = 0.90; 
    utterance.pitch = 0.95; 
    utterance.volume = 1.0;

    if (window.selectedVoice) {
        utterance.voice = window.selectedVoice;
    }

    const speakingBadge = document.getElementById('speaking-badge');

    utterance.onstart = () => {
        speakingBadge?.classList.remove('hidden');
        speakingBadge?.classList.add('inline-flex');
    };

    utterance.onend = () => {
        speakingBadge?.classList.add('hidden');
        speakingBadge?.classList.remove('inline-flex');
    };

    utterance.onerror = () => {
        speakingBadge?.classList.add('hidden');
        speakingBadge?.classList.remove('inline-flex');
    };

    synth.speak(utterance);
}

window.speakDetectedGesture = speakDetectedGesture;




