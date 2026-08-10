

function saveSummary() {
    if (!window.currentSummaryMarkdown) {
        showToast("No lesson summary available to save.", "error");
        return;
    }
    try {
        localStorage.setItem('signbridge_saved_summary', window.currentSummaryMarkdown);
        showToast("Lesson Summary Saved Successfully.");
    } catch (e) {
        showToast("Failed to save summary to local storage.", "error");
    }
}

function restoreSummary() {
    try {
        const saved = localStorage.getItem('signbridge_saved_summary');
        if (saved) {
            renderLessonSummary(saved);
            showToast("Restored saved lesson summary.");
        }
    } catch (e) {
        console.log("No saved summary or storage error.");
    }
}
