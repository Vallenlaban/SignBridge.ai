

function normalizeLandmarks(landmarks) {
    const wrist = landmarks[0];
    const translated = landmarks.map(lm => ({ x: lm.x - wrist.x, y: lm.y - wrist.y, z: lm.z - wrist.z }));
    let maxDist = Math.max(...translated.map(lm => Math.sqrt(lm.x**2 + lm.y**2 + lm.z**2)));
    if (maxDist === 0) maxDist = 1;
    return translated.map(lm => ({ x: lm.x / maxDist, y: lm.y / maxDist, z: lm.z / maxDist }));
}

function getFingerState(normLandmarks) {
    const dist = (p1, p2) => Math.sqrt((p1.x - p2.x)**2 + (p1.y - p2.y)**2 + (p1.z - p2.z)**2);
    
    const thumbTipDist = dist(normLandmarks[4], normLandmarks[17]);
    const thumbMcpDist = dist(normLandmarks[2], normLandmarks[17]);
    const wristDist = (idx) => dist(normLandmarks[idx], normLandmarks[0]);
    
    return {
        t: thumbTipDist > thumbMcpDist + 0.05,
        i: wristDist(8) > wristDist(6),
        m: wristDist(12) > wristDist(10),
        r: wristDist(16) > wristDist(14),
        p: wristDist(20) > wristDist(18),
        touch: dist(normLandmarks[4], normLandmarks[8]) < 0.15
    };
}

function getHandOrientation(normLandmarks) {
    const mcp9 = normLandmarks[9];
    if (Math.abs(mcp9.x) > Math.abs(mcp9.y) * 1.5) return 'HORIZONTAL';
    else if (mcp9.y < -0.3) return 'UP';
    else if (mcp9.y > 0.3) return 'DOWN';
    return 'UP'; 
}

function classifyStaticGesture(state) {
    const rules = [
        { name: "Raise Hand",       t:1, i:1, m:1, r:1, p:1, touch:0, orient:'UP' },
        { name: "Speak Slower",     t:1, i:1, m:1, r:1, p:1, touch:0, orient:'HORIZONTAL' },
        { name: "Understand",       t:1, i:0, m:0, r:0, p:0, touch:0, orient:'UP' },
        { name: "Don't Understand", t:1, i:0, m:0, r:0, p:0, touch:0, orient:'DOWN' },
        { name: "Repeat Please",    t:0, i:1, m:0, r:0, p:0, touch:0 },
        { name: "Yes",              t:0, i:0, m:0, r:0, p:0, touch:0 },
        { name: "Borrow Pencil",    m:1, r:1, p:1, touch:1 }, 
        { name: "Need Help",        t:0, i:1, m:1, r:1, p:1, touch:0 },
        { name: "Present",          t:1, i:1, m:0, r:0, p:1, touch:0 },
        { name: "Bathroom",         t:1, i:0, m:0, r:0, p:1, touch:0 },
        { name: "Page Number",      t:0, i:1, m:1, r:1, p:0, touch:0 },
        { name: "Thank You",        t:0, i:0, m:1, r:1, p:0, touch:0 },
        { name: "Finished",         t:0, i:0, m:0, r:0, p:1, touch:0 }, 
        { name: "No",               t:0, i:1, m:1, r:0, p:0, touch:0 }, 
        { name: "Not Feeling Well", t:1, i:1, m:0, r:0, p:0, touch:0 } 
    ];

    let bestMatch = { name: "Searching...", confidence: 0 };
    
    for (let rule of rules) {
        let keys = Object.keys(rule).filter(k => k !== 'name');
        let matchCount = 0;
        keys.forEach(k => {
            if (k === 'orient') {
                if (state.orient === rule[k]) matchCount++;
            } else {
                if (state[k] === !!rule[k]) matchCount++;
            }
        });
        
        let conf = Math.round((matchCount / keys.length) * 100);
        if (conf > bestMatch.confidence) {
            bestMatch = { name: rule.name, confidence: conf };
        }
    }
    
    if (bestMatch.confidence < 80) return { name: "Searching...", confidence: 0 };
    return bestMatch;
}

let gestureHistory = [];
const STABILIZATION_MS = 1000;

function processStabilization(rawGesture) {
    const now = Date.now();
    gestureHistory.push({ name: rawGesture.name, confidence: rawGesture.confidence, time: now });
    gestureHistory = gestureHistory.filter(g => now - g.time <= STABILIZATION_MS);
    
    const historySpan = gestureHistory.length > 0 ? now - gestureHistory[0].time : 0;
    
    if (historySpan >= 900) { 
        let counts = {};
        gestureHistory.forEach(g => { counts[g.name] = (counts[g.name] || 0) + 1; });
        
        for (let name in counts) {
            if (counts[name] / gestureHistory.length >= 0.8) {
                const confs = gestureHistory.filter(g => g.name === name).map(g => g.confidence);
                const avgConf = confs.reduce((a,b)=>a+b, 0) / confs.length;
                return { name: name, confidence: Math.round(avgConf), locked: true };
            }
        }
    }
    return { name: "Unstable", confidence: 0, locked: false };
}

function initMediaPipe() {
    const videoElement = document.getElementById('webcam-video');
    const canvasElement = document.getElementById('output-canvas');
    if (!videoElement || !canvasElement) return;
    const canvasCtx = canvasElement.getContext('2d');
    
    const btnToggleCamera = document.getElementById('btn-toggle-camera');
    const toggleCameraIcon = document.getElementById('toggle-camera-icon');
    const toggleCameraText = document.getElementById('toggle-camera-text');
    
    const cameraOverlay = document.getElementById('camera-overlay');
    const cameraStatusText = document.getElementById('camera-status-text');
    const cameraIcon = document.getElementById('camera-icon');
    
    const handStatusBadge = document.getElementById('hand-status-badge');
    const handsCountBadge = document.getElementById('hands-count-badge');
    
    const inCameraStatus = document.getElementById('in-camera-status');
    const inCameraDot = document.getElementById('in-camera-dot');
    const inCameraText = document.getElementById('in-camera-text');
    
    const gestureOverlay = document.getElementById('gesture-result-overlay');
    const gestureNameDisplay = document.getElementById('gesture-name-display');
    const gestureConfidenceBar = document.getElementById('gesture-confidence-bar');
    const gestureConfidenceText = document.getElementById('gesture-confidence-text');
    
    const debugContainer = document.getElementById('debug-landmarks-container');
    const debugContent = document.getElementById('debug-landmarks-content');

    const developerMode = false;
    if (developerMode && debugContainer) debugContainer.style.display = 'block';

    let mpCamera = null;
    let mediaStream = null;
    let isCameraRunning = false;

    if (typeof Hands === 'undefined') return;

    const hands = new Hands({locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`});
    hands.setOptions({ maxNumHands: 1, modelComplexity: 1, minDetectionConfidence: 0.7, minTrackingConfidence: 0.7 });

    function updateGestureOverlayUI(name, confidence, onlyUpdateBar = false) {
        if (!gestureNameDisplay || !gestureConfidenceBar || !gestureConfidenceText) return;
        if (onlyUpdateBar) {
            gestureConfidenceBar.style.width = `${confidence}%`;
            gestureConfidenceText.textContent = `Confidence: ${confidence}%`;
            return;
        }

        gestureNameDisplay.style.opacity = 0;
        
        setTimeout(() => {
            gestureNameDisplay.textContent = name;
            gestureNameDisplay.style.opacity = 1;
            
            if (name !== "Searching...") {
                gestureNameDisplay.className = "text-xl font-bold text-primary dark:text-blue-400 mb-3 text-center leading-tight transition-opacity duration-200";
                gestureConfidenceBar.style.width = `${confidence}%`;
                gestureConfidenceBar.className = "bg-accent h-2 rounded-full transition-all duration-300 ease-out";
                gestureConfidenceText.textContent = `Confidence: ${confidence}%`;
            } else {
                gestureNameDisplay.className = "text-lg font-bold text-gray-500 dark:text-gray-400 mb-3 text-center leading-tight transition-opacity duration-200";
                gestureConfidenceBar.style.width = "0%";
                gestureConfidenceBar.className = "bg-gray-400 h-2 rounded-full transition-all duration-300 ease-out";
                gestureConfidenceText.textContent = `Confidence: 0%`;
            }
        }, 200);
    }

    function updateHandStatusBadge(text, type) {
        if (handStatusBadge) handStatusBadge.innerHTML = text;
        if (inCameraText) inCameraText.textContent = text.replace(/🟢|🟡|⚪/g, '').trim();
        if (inCameraDot) inCameraDot.className = `w-2 h-2 rounded-full transition-colors ${type === 'green' ? 'bg-accent' : type === 'yellow' ? 'bg-yellow-400' : 'bg-gray-400'}`;
    }

    function highlightInteractiveGuide(lockedName) {
        if (typeof gesturesList === 'undefined') return;
        gesturesList.forEach(g => {
            const safeName = g.name.replace(/\s+/g, '-').replace(/'/g, '');
            const card = document.getElementById(`guide-card-${safeName}`);
            const badge = document.getElementById(`badge-${safeName}`);
            if (!card || !badge) return;

            if (g.name === lockedName && lockedName !== "Searching...") {
                card.classList.add('ring-2', 'ring-accent', 'bg-green-50', 'dark:bg-green-900/20');
                card.classList.remove('bg-bgBase', 'dark:bg-darkBase', 'border-gray-100', 'dark:border-darkBorder');
                badge.classList.remove('opacity-0');
                badge.classList.add('opacity-100');
            } else {
                card.classList.remove('ring-2', 'ring-accent', 'bg-green-50', 'dark:bg-green-900/20');
                card.classList.add('bg-bgBase', 'dark:bg-darkBase', 'border-gray-100', 'dark:border-darkBorder');
                badge.classList.add('opacity-0');
                badge.classList.remove('opacity-100');
            }
        });
    }

    hands.onResults((results) => {
        canvasElement.width = videoElement.videoWidth;
        canvasElement.height = videoElement.videoHeight;
        canvasCtx.save();
        canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
        canvasCtx.drawImage(results.image, 0, 0, canvasElement.width, canvasElement.height);

        if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
            window.currentHandLandmarks = results.multiHandLandmarks[0];
            if (handsCountBadge) handsCountBadge.innerHTML = "1";
            
            const normMarks = normalizeLandmarks(window.currentHandLandmarks);
            const fingerState = getFingerState(normMarks);
            fingerState.orient = getHandOrientation(normMarks); 
            
            const rawGesture = classifyStaticGesture(fingerState);
            const stableResult = processStabilization(rawGesture);

            if (stableResult.locked) {
                if (window.gestureLocked !== stableResult.name) {
                    window.gestureLocked = stableResult.name;
                    window.currentGesture = stableResult.name;
                    window.currentConfidence = stableResult.confidence;
                    
                    updateGestureOverlayUI(stableResult.name, stableResult.confidence);
                    highlightInteractiveGuide(stableResult.name);
                    updateHandStatusBadge(stableResult.name === "Searching..." ? "🟡 Detecting Gesture..." : "🟢 Gesture Confirmed", stableResult.name === "Searching..." ? "yellow" : "green");
                    
                    if (stableResult.name !== "Searching...") {
                        if (typeof speakDetectedGesture === 'function') speakDetectedGesture(stableResult.name);
                        // STEP 9B: Broadcast confirmed gesture to classroom sync layer
                        if (typeof broadcastGesture === 'function') broadcastGesture(stableResult.name, stableResult.confidence);
                    }
                } else {
                    window.currentConfidence = stableResult.confidence;
                    updateGestureOverlayUI(stableResult.name, stableResult.confidence, true);
                }
            } else {
                if (window.gestureLocked === "None" || window.gestureLocked === "Searching...") {
                    updateHandStatusBadge("🟡 Detecting Gesture...", "yellow");
                    if (gestureNameDisplay && gestureNameDisplay.textContent !== "Searching...") updateGestureOverlayUI("Searching...", 0);
                    highlightInteractiveGuide("None");
                    window.lastSpokenGesture = "None"; 
                    window.lastUploadedGesture = "None";
                } else {
                    updateHandStatusBadge("🟡 Detecting Gesture...", "yellow");
                }
            }

            gestureOverlay?.classList.remove('opacity-0', 'translate-y-4');
            gestureOverlay?.classList.add('opacity-100', 'translate-y-0');

            for (const landmarks of results.multiHandLandmarks) {
                if (typeof drawConnectors === 'function' && typeof HAND_CONNECTIONS !== 'undefined') {
                    drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, {color: '#22C55E', lineWidth: 4});
                }
                if (typeof drawLandmarks === 'function') {
                    drawLandmarks(canvasCtx, landmarks, {color: '#2563EB', lineWidth: 2, radius: 4});
                }
            }

            if (developerMode && debugContent) {
                let debugHTML = "";
                window.currentHandLandmarks.forEach((lm, index) => {
                    debugHTML += `<div class="mb-2"><span class="text-white font-bold">Landmark ${index}</span><br>x: ${lm.x.toFixed(4)}<br>y: ${lm.y.toFixed(4)}<br>z: ${lm.z.toFixed(4)}</div>`;
                });
                debugContent.innerHTML = debugHTML;
            }
        } else {
            window.currentHandLandmarks = null;
            window.currentGesture = "None";
            window.currentConfidence = 0;
            window.gestureLocked = "None";
            window.lastSpokenGesture = "None"; 
            window.lastUploadedGesture = "None";
            gestureHistory = []; 
            
            gestureOverlay?.classList.remove('opacity-100', 'translate-y-0');
            gestureOverlay?.classList.add('opacity-0', 'translate-y-4');
            if (handsCountBadge) handsCountBadge.innerHTML = "0";
            updateHandStatusBadge("⚪ Waiting for Hand", "gray");
            highlightInteractiveGuide("None");
        }
        canvasCtx.restore();
    });

    function startCamera() {
        if (isCameraRunning) return;
        
        btnToggleCamera?.classList.remove('bg-primary', 'hover:bg-primaryHover', 'text-white', 'border-transparent');
        btnToggleCamera?.classList.add('bg-white', 'dark:bg-darkSurface', 'text-gray-700', 'dark:text-gray-300', 'border-gray-200', 'dark:border-darkBorder', 'hover:bg-gray-50', 'dark:hover:bg-darkBorder');
        if (toggleCameraText) toggleCameraText.textContent = "Stop Camera";
        toggleCameraIcon?.setAttribute('data-lucide', 'video-off');
        
        cameraOverlay?.classList.remove('hidden');
        cameraIcon?.setAttribute('data-lucide', 'video');
        cameraIcon?.classList.add('animate-pulse', 'text-primary');
        cameraIcon?.classList.remove('text-gray-500');
        if (cameraStatusText) cameraStatusText.textContent = "Requesting camera permission...";
        if (typeof lucide !== 'undefined') lucide.createIcons();

        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
            navigator.mediaDevices.getUserMedia({ video: true })
                .then((stream) => {
                    mediaStream = stream;
                    videoElement.srcObject = stream;
                    videoElement.onloadedmetadata = () => {
                        videoElement.play();
                        cameraOverlay?.classList.add('hidden');
                        inCameraStatus?.classList.remove('hidden');
                        updateHandStatusBadge("⚪ Waiting for Hand", "gray");
                        
                        if (typeof Camera !== 'undefined') {
                            mpCamera = new Camera(videoElement, { onFrame: async () => { await hands.send({image: videoElement}); }, width: 1280, height: 720 });
                            mpCamera.start();
                        }
                        isCameraRunning = true;
                    };
                })
                .catch((err) => {
                    console.error("Camera access denied:", err);
                    if (cameraStatusText) {
                        cameraStatusText.innerHTML = "Camera permission denied.<br><span class='text-xs text-gray-400 dark:text-gray-500 font-normal mt-1 block'>Please allow camera access in your browser or enable camera permissions in AI Studio settings.</span>";
                    }
                    cameraIcon?.setAttribute('data-lucide', 'video-off');
                    cameraIcon?.classList.remove('animate-pulse', 'text-primary');
                    cameraIcon?.classList.add('text-red-500');
                    if (typeof showToast === 'function') showToast("Camera access denied. Please allow camera permissions.", "error");
                    if (typeof lucide !== 'undefined') lucide.createIcons();
                    revertToggleButton();
                });
        } else {
            if (cameraStatusText) cameraStatusText.textContent = "Camera API not supported in this browser.";
            revertToggleButton();
        }
    }

    function stopCamera() {
        if (!isCameraRunning) return;
        
        if (mpCamera) { mpCamera.stop(); mpCamera = null; }
        if (mediaStream) { mediaStream.getTracks().forEach(t => t.stop()); mediaStream = null; }
        videoElement.srcObject = null;
        isCameraRunning = false;
        canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
        
        window.currentHandLandmarks = null;
        window.currentGesture = "None";
        window.currentConfidence = 0;
        window.gestureLocked = "None";
        window.lastSpokenGesture = "None";
        gestureHistory = [];
        
        revertToggleButton();
        
        cameraOverlay?.classList.remove('hidden');
        cameraIcon?.setAttribute('data-lucide', 'video-off');
        cameraIcon?.classList.remove('animate-pulse', 'text-primary', 'text-red-500');
        cameraIcon?.classList.add('text-gray-500');
        if (cameraStatusText) cameraStatusText.textContent = "Camera is Off";
        
        inCameraStatus?.classList.add('hidden');
        gestureOverlay?.classList.remove('opacity-100', 'translate-y-0');
        gestureOverlay?.classList.add('opacity-0', 'translate-y-4');
        if (handsCountBadge) handsCountBadge.innerHTML = "0";
        updateHandStatusBadge("⚪ Camera Off", "gray");
        highlightInteractiveGuide("None");
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    function revertToggleButton() {
        btnToggleCamera?.classList.add('bg-primary', 'hover:bg-primaryHover', 'text-white', 'border-transparent');
        btnToggleCamera?.classList.remove('bg-white', 'dark:bg-darkSurface', 'text-gray-700', 'dark:text-gray-300', 'border-gray-200', 'dark:border-darkBorder', 'hover:bg-gray-50', 'dark:hover:bg-darkBorder');
        if (toggleCameraText) toggleCameraText.textContent = "Start Camera";
        toggleCameraIcon?.setAttribute('data-lucide', 'video');
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    btnToggleCamera?.addEventListener('click', () => {
        if (isCameraRunning) stopCamera();
        else startCamera();
    });

}
