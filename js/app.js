


window.lessonTranscript = "";
window.currentHandLandmarks = null;
window.currentGesture = "None";
window.currentConfidence = 0;
window.gestureLocked = "None";
window.lastSpokenGesture = "None";
window.selectedVoice = null;
window.currentSummaryMarkdown = null;
window.currentSummaryHTML = null;

document.addEventListener("DOMContentLoaded", () => {
    initUI();
    initSpeechRecognition();
    initMediaPipe();
    initAISummary();
    initLessonActions();
    updateWorkspaceClassroomBar();
});




