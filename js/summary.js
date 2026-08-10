


function initAISummary() {
    const btnGenerate = document.getElementById('btn-generate-summary');
    
    btnGenerate?.addEventListener('click', () => {
        if (!btnGenerate.disabled) {
            generateLessonSummary(window.lessonTranscript);
        }
    });
}

function initLessonActions() {
    document.getElementById('btn-action-save')?.addEventListener('click', saveSummary);
    document.getElementById('btn-action-print')?.addEventListener('click', printSummary);
    document.getElementById('btn-action-share')?.addEventListener('click', shareSummary);
    
    if (typeof restoreSummary === 'function') {
        restoreSummary();
    }
}

function toggleActionButtons(enabled) {
    const buttons = [
        document.getElementById('btn-action-save'),
        document.getElementById('btn-action-print'),
        document.getElementById('btn-action-share')
    ];
    buttons.forEach(btn => {
        if (btn) btn.disabled = !enabled;
    });
}

function checkSummaryAvailability() {
    const btnGenerate = document.getElementById('btn-generate-summary');
    if (!btnGenerate) return;
    if (window.lessonTranscript && window.lessonTranscript.trim().length > 30) {
        btnGenerate.disabled = false;
    } else {
        btnGenerate.disabled = true;
    }
}

function showSummaryLoading() {
    document.getElementById('summary-empty-state')?.classList.add('hidden');
    document.getElementById('summary-result-state')?.classList.add('hidden');
    
    const loadingState = document.getElementById('summary-loading-state');
    loadingState?.classList.remove('hidden');
    loadingState?.classList.add('flex');
    
    const btn = document.getElementById('btn-generate-summary');
    if (btn) btn.disabled = true;
    toggleActionButtons(false);
}

function clearSummary() {
    document.getElementById('summary-loading-state')?.classList.add('hidden');
    document.getElementById('summary-loading-state')?.classList.remove('flex');
    document.getElementById('summary-result-state')?.classList.add('hidden');
    const resultState = document.getElementById('summary-result-state');
    if (resultState) resultState.innerHTML = '';
    document.getElementById('summary-empty-state')?.classList.remove('hidden');
    toggleActionButtons(false);
}

function showSummaryError(message) {
    const resultState = document.getElementById('summary-result-state');
    if (resultState) resultState.innerHTML = `<p class="text-red-500 dark:text-red-400 font-medium text-center m-auto">${message}</p>`;
    document.getElementById('summary-loading-state')?.classList.add('hidden');
    document.getElementById('summary-loading-state')?.classList.remove('flex');
    resultState?.classList.remove('hidden');
    resultState?.classList.add('flex');
    const btn = document.getElementById('btn-generate-summary');
    if (btn) btn.disabled = false;
    toggleActionButtons(false);
}

function renderLessonSummary(markdownText) {
    const resultState = document.getElementById('summary-result-state');
    const htmlContent = parseMarkdownToHTML(markdownText);
    
    window.currentSummaryMarkdown = markdownText;
    window.currentSummaryHTML = htmlContent;

    if (resultState) resultState.innerHTML = `<div class="w-full flex-1 overflow-y-auto pr-2 custom-scrollbar">${htmlContent}</div>`;
    
    document.getElementById('summary-loading-state')?.classList.add('hidden');
    document.getElementById('summary-loading-state')?.classList.remove('flex');
    document.getElementById('summary-empty-state')?.classList.add('hidden');
    resultState?.classList.remove('hidden');
    resultState?.classList.add('flex');
    
    const btn = document.getElementById('btn-generate-summary');
    if (btn) btn.disabled = false;
    toggleActionButtons(true);
}

async function callGroqSummary(transcript) {
    try {
        const response = await fetch("/api/summarize", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ transcript })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error?.message || "Failed to generate summary");
        }

        if (data.summary) {
            return data.summary;
        } else {
            throw new Error("Invalid response received from server.");
        }
    } catch (error) {
        console.error("Summary API Error:", error);
        throw new Error(error.message || "Network error while calling summary API.");
    }
}

async function generateLessonSummary(transcript) {
    showSummaryLoading();

    if (!transcript || transcript.trim().length < 30) {
        showSummaryError("No classroom transcript available. Transcript must be longer than 30 characters.");
        return;
    }

    try {
        const markdownText = await callGroqSummary(transcript);
        renderLessonSummary(markdownText);
        showToast("Lesson summary generated successfully.");
    } catch (error) {
        showSummaryError(`API Error: ${error.message}`);
        showToast("Failed to generate summary.", "error");
    }
}

function printSummary() {
    if (!window.currentSummaryHTML) {
        showToast("No lesson summary available.", "error");
        return;
    }
    window.print();
}

async function shareSummary() {
    if (!window.currentSummaryMarkdown) {
        showToast("No lesson summary available to share.", "error");
        return;
    }
    
    const shareTitle = 'SignBridge AI Lesson Summary';
    
    if (navigator.share) {
        try {
            await navigator.share({
                title: shareTitle,
                text: window.currentSummaryMarkdown
            });
        } catch (err) {
            console.log("Share canceled or failed", err);
        }
    } else {
        navigator.clipboard.writeText(window.currentSummaryMarkdown).then(() => {
            showToast("Lesson Summary copied to clipboard.");
        }).catch(() => {
            showToast("Failed to copy to clipboard.", "error");
        });
    }
}
