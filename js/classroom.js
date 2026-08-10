

window.currentClassCode = null;
window.classroomTimer = null;

window.classroom = {
    mode: 'teacher',     
    classCode: null,     
    status: 'Waiting',   
    connected: false,
    teacher: true,
    student: false,
    studentJoined: false,
    durationSeconds: 0,
    connectedStudentsCount: 0
};

window.classroomSync = {
    listeners: [],

    subscribe(callback) {
        if (typeof callback === 'function') {
            this.listeners.push(callback);
        }
    },

    unsubscribe(callback) {
        this.listeners = this.listeners.filter(cb => cb !== callback);
    },

    broadcastSubtitle(text) {
        const event = {
            type: "subtitle",
            text: text || "",
            timestamp: Date.now()
        };
        this.receive(event);
    },

    broadcastGesture(gesture, confidence = 100) {
        const event = {
            type: "gesture",
            gesture: gesture || "None",
            confidence: confidence,
            timestamp: Date.now()
        };
        this.receive(event);
    },

    broadcastTeacherState(status) {
        const event = {
            type: "teacher",
            status: status, 
            timestamp: Date.now()
        };
        this.receive(event);
    },

    broadcastClassEvent(eventData) {
        const event = {
            type: "class_event",
            data: eventData,
            timestamp: Date.now()
        };
        this.receive(event);
    },

    broadcastSystemMessage(message) {
        const event = {
            type: "system",
            message: message,
            timestamp: Date.now()
        };
        this.receive(event);
    },

    receive(eventObj) {
        console.log("[ClassroomSync Local Broadcast Received]", eventObj);
        dispatchClassroomEvent(eventObj);
        this.listeners.forEach(cb => {
            try { cb(eventObj); } catch(e) { console.error("ClassroomSync Listener Error:", e); }
        });
    }
};


function broadcastSubtitle(text) {
    if (window.classroomSync && typeof window.classroomSync.broadcastSubtitle === 'function') {
        window.classroomSync.broadcastSubtitle(text);
    }
}

function broadcastGesture(gesture, confidence = 100) {
    if (!gesture || gesture === "Searching..." || gesture === "None") return;
    if (confidence < 80) return;

    
    if (window.lastUploadedGesture === gesture) {
        return;
    }
    window.lastUploadedGesture = gesture;

    const iconMap = {
        "Raise Hand": "✋",
        "Speak Slower": "🐢",
        "Understand": "💡",
        "Don't Understand": "❓",
        "Repeat Please": "🔁",
        "Yes": "✅",
        "No": "❌",
        "Borrow Pencil": "✏️",
        "Need Help": "🆘",
        "Present": "🙋",
        "Bathroom": "🚻",
        "Page Number": "📖",
        "Thank You": "🙏",
        "Finished": "🏁",
        "Not Feeling Well": "🤒"
    };
    const icon = iconMap[gesture] || "🖐️";

    const elIcon = document.getElementById('student-gesture-icon');
    const elName = document.getElementById('student-latest-gesture');
    const elConf = document.getElementById('student-gesture-confidence');

    if (elIcon) elIcon.textContent = icon;
    if (elName) elName.textContent = gesture;
    if (elConf) elConf.textContent = `Confidence: ${confidence}%`;

    if (window.classroomSync && typeof window.classroomSync.broadcastGesture === 'function') {
        window.classroomSync.broadcastGesture(gesture, confidence);
    }

    
    if (window.currentClassCode && window.firebaseService && typeof window.firebaseService.publishGesture === 'function') {
        window.firebaseService.publishGesture(window.currentClassCode, gesture, confidence);
    }
}

function broadcastTeacherState(status) {
    if (window.classroomSync && typeof window.classroomSync.broadcastTeacherState === 'function') {
        window.classroomSync.broadcastTeacherState(status);
    }
}

function broadcastSystemMessage(message) {
    if (window.classroomSync && typeof window.classroomSync.broadcastSystemMessage === 'function') {
        window.classroomSync.broadcastSystemMessage(message);
    }
}







function saveSubject(subjectName) {
    const cleanSubject = (subjectName && subjectName.trim()) ? subjectName.trim() : "General";
    window.currentSubject = cleanSubject;
    window.classroom.subject = cleanSubject;

    const teacherSubjDisplay = document.getElementById('teacher-subject-display');
    if (teacherSubjDisplay) teacherSubjDisplay.textContent = cleanSubject;

    const teacherSessionSubj = document.getElementById('teacher-session-subject');
    if (teacherSessionSubj) teacherSessionSubj.textContent = cleanSubject;

    const studentSubjHighlight = document.getElementById('student-subject-highlight');
    if (studentSubjHighlight) studentSubjHighlight.textContent = cleanSubject;

    return cleanSubject;
}

function saveStudentName(name) {
    const cleanName = (name && name.trim()) ? name.trim().substring(0, 30) : "";
    if (cleanName) {
        window.studentName = cleanName;
        window.classroom.studentName = cleanName;
        try {
            localStorage.setItem('signbridge_student_name', cleanName);
        } catch (e) { }
    }
    return cleanName;
}

function getConnectedStudents() {
    return window.connectedStudentsList || [];
}

function generateClassCode(subjectInput) {
    const subject = subjectInput || (document.getElementById('teacher-subject-input')?.value) || window.currentSubject || "General";
    saveSubject(subject);

    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let code = "";
    for (let i = 0; i < 5; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    window.currentClassCode = code;
    window.classroom.classCode = code;

    updateClassCodeDisplays(code);

    
    if (window.firebaseService) {
        window.firebaseService.createClassroomInFirebase(code, "en-US", window.currentSubject).then(() => {
            console.log("[Classroom] Firebase document created for code:", code, "Subject:", window.currentSubject);
            
            window.firebaseService.listenToTeacherClassroom(code, (data) => {
                if (data && data.studentsConnected !== undefined) {
                    window.classroom.connectedStudentsCount = data.studentsConnected;
                    updateStudentsCountDisplay();
                }
            });
            
            listenStudentGestures(code, (gestureData) => {
                handleTeacherReceivedGesture(gestureData);
            });
        }).catch(err => console.error("Firebase Create Error:", err));
    }

    
    return code;
}

function updateClassCodeDisplays(code) {
    const ids = [
        'teacher-session-code',
        'teacher-code-highlight',
        'workspace-classroom-code',
        'student-code-highlight'
    ];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.textContent = code || "-----";
        }
    });
}

function createClassroom(subjectInput) {
    const subject = subjectInput || (document.getElementById('teacher-subject-input')?.value) || window.currentSubject || "General";
    saveSubject(subject);

    if (!window.currentClassCode) {
        generateClassCode(subject);
    }
    window.classroom.status = 'Waiting';
    window.classroom.connected = true;
    window.classroom.teacher = true;
    window.classroom.student = false;
    window.classroom.studentJoined = false;

    updateStatusDisplays('Waiting');
    updateWorkspaceClassroomBar();
    broadcastTeacherState('idle');
    broadcastSystemMessage(`Classroom session created: ${window.currentClassCode} (${window.currentSubject})`);
    showTeacherDashboard();
    return window.currentClassCode;
}

function handleCreateClassroom() {
    const subjInput = document.getElementById('teacher-subject-input');
    const subject = subjInput ? subjInput.value.trim() : '';
    return createClassroom(subject);
}

function startClass() {
    if (!window.currentClassCode) {
        generateClassCode();
    }

    window.classroom.status = 'Class Active';
    window.classroom.durationSeconds = 0;

    if (window.classroomTimer) {
        clearInterval(window.classroomTimer);
    }
    window.classroomTimer = setInterval(updateTimer, 1000);
    updateTimerUI();

    updateStatusDisplays('Class Active');
    updateWorkspaceClassroomBar();

    
    if (window.firebaseService && window.currentClassCode) {
        window.firebaseService.startClassroomInFirebase(window.currentClassCode);
    }

    broadcastTeacherState('teaching');
    broadcastSystemMessage(`Class Active. Class code: ${window.currentClassCode}`);
    if (typeof showToast === 'function') showToast("Class Session Started!");
}

function updateTimer() {
    window.classroom.durationSeconds = (window.classroom.durationSeconds || 0) + 1;
    updateTimerUI();
}

function updateTimerUI() {
    const sec = window.classroom.durationSeconds || 0;
    const hrs = Math.floor(sec / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const secs = sec % 60;

    const formatted = (hrs > 0 ? String(hrs).padStart(2, '0') + ':' : '') + 
                      String(mins).padStart(2, '0') + ':' + 
                      String(secs).padStart(2, '0');

    const teacherTimer = document.getElementById('teacher-timer-display');
    if (teacherTimer) teacherTimer.textContent = formatted;

    const workspaceTimer = document.getElementById('workspace-timer-display');
    if (workspaceTimer) workspaceTimer.textContent = formatted;
}

function showEndConfirmation() {
    const modal = document.getElementById('end-classroom-confirm-modal');
    if (modal) {
        modal.classList.remove('opacity-0', 'pointer-events-none');
        modal.firstElementChild?.classList.remove('scale-95');
    }
}

function hideEndConfirmation() {
    const modal = document.getElementById('end-classroom-confirm-modal');
    if (modal) {
        modal.classList.add('opacity-0', 'pointer-events-none');
        modal.firstElementChild?.classList.add('scale-95');
    }
}

function endClassroom() {
    hideEndConfirmation();

    if (window.classroomTimer) {
        clearInterval(window.classroomTimer);
        window.classroomTimer = null;
    }

    const seconds = window.classroom.durationSeconds || 0;
    const totalMins = Math.ceil(seconds / 60) || 1;
    const durationStr = totalMins + (totalMins === 1 ? " Minute" : " Minutes");
    window.classFinalDurationStr = durationStr;

    window.classroom.status = 'ended';
    updateStatusDisplays('Class Finished');

    
    const teacherTimer = document.getElementById('teacher-timer-display');
    if (teacherTimer) teacherTimer.textContent = durationStr;

    
    if (window.firebaseService && window.currentClassCode) {
        window.firebaseService.endClassroomInFirebase(window.currentClassCode, durationStr);
    }

    
    const btnIds = [
        'btn-start-caption',
        'btn-stop-caption',
        'btn-generate-summary',
        'btn-action-print',
        'btn-action-save',
        'btn-action-share'
    ];
    btnIds.forEach(id => {
        const btn = document.getElementById(id);
        if (btn) {
            btn.disabled = true;
            btn.classList.add('opacity-50', 'pointer-events-none', 'cursor-not-allowed');
        }
    });

    
    if (typeof stopGestureRecognition === 'function') stopGestureRecognition();
    if (typeof stopSpeechRecognition === 'function') stopSpeechRecognition();
    if (typeof stopCamera === 'function') stopCamera();

    
    clearNotificationHistory();

    
    if (window.classroomSync && typeof window.classroomSync.broadcastClassEvent === 'function') {
        window.classroomSync.broadcastClassEvent({
            event: 'class_ended',
            duration: durationStr
        });
    }
    if (typeof broadcastTeacherState === 'function') broadcastTeacherState('stopped');
    if (typeof broadcastSystemMessage === 'function') broadcastSystemMessage(`Classroom Session Ended. Total Duration: ${durationStr}`);

    if (typeof showToast === 'function') showToast(`Class Finished (${durationStr})`);

    
    const subjectEl = document.getElementById('ended-teacher-subject');
    if (subjectEl) subjectEl.textContent = window.classroom.subject || window.currentSubject || "General";

    const durationEl = document.getElementById('ended-teacher-duration');
    if (durationEl) durationEl.textContent = durationStr;

    const studentsEl = document.getElementById('ended-teacher-students');
    const connectedCount = document.getElementById('teacher-students-count')?.textContent || "0";
    if (studentsEl) studentsEl.textContent = connectedCount;

    const teacherModal = document.getElementById('teacher-class-ended-modal');
    if (teacherModal) {
        teacherModal.classList.remove('opacity-0', 'pointer-events-none');
        teacherModal.firstElementChild?.classList.remove('scale-95');
    }
}

function endClass() {
    showEndConfirmation();
}

async function joinClass(code, studentName) {
    const inputCode = code || document.getElementById('student-code-input')?.value || '';
    const inputName = studentName || document.getElementById('student-name-input')?.value || window.studentName || '';

    const cleanCode = inputCode ? inputCode.trim().toUpperCase() : '';
    const cleanName = inputName ? inputName.trim() : '';

    const validationMsg = document.getElementById('student-validation-msg');

    
    if (!cleanName) {
        if (validationMsg) {
            validationMsg.textContent = "Please enter your Student Name.";
            validationMsg.className = "text-xs font-semibold text-red-500 mt-2 text-center block";
            validationMsg.classList.remove('hidden');
        }
        if (typeof showToast === 'function') showToast("Please enter your Student Name.");
        return false;
    }

    if (!cleanCode) {
        if (validationMsg) {
            validationMsg.textContent = "Please enter a 5-character Class Code.";
            validationMsg.className = "text-xs font-semibold text-red-500 mt-2 text-center block";
            validationMsg.classList.remove('hidden');
        }
        if (typeof showToast === 'function') showToast("Please enter Class Code.");
        return false;
    }

    saveStudentName(cleanName);

    if (validationMsg) {
        validationMsg.textContent = "Connecting to Classroom...";
        validationMsg.className = "text-xs font-semibold text-blue-600 dark:text-blue-400 mt-2 text-center block";
        validationMsg.classList.remove('hidden');
    }

    if (window.firebaseService) {
        const result = await window.firebaseService.joinClassroomInFirebase(cleanCode, cleanName);
        if (!result.success) {
            if (validationMsg) {
                validationMsg.textContent = result.reason === "Classroom Not Found" ? "Classroom not found. Please check code." : result.reason;
                validationMsg.className = "text-xs font-semibold text-red-600 dark:text-red-400 mt-2 text-center block";
                validationMsg.classList.remove('hidden');
            }
            if (typeof showToast === 'function') showToast(result.reason || "Classroom not found.");
            return false;
        }

        if (result.classroom && result.classroom.subject) {
            saveSubject(result.classroom.subject);
        }

        if (validationMsg) validationMsg.classList.add('hidden');

        window.currentClassCode = cleanCode;
        window.classroom.mode = 'student';
        window.classroom.classCode = cleanCode;
        window.classroom.connected = true;
        window.classroom.student = true;
        window.classroom.studentJoined = true;
        window.classroom.teacher = false;

        const joinForm = document.getElementById('student-join-form');
        const joinedSuccess = document.getElementById('student-joined-success');
        if (joinForm) joinForm.classList.add('hidden');
        if (joinedSuccess) joinedSuccess.classList.remove('hidden');

        const welcomeMsg = document.getElementById('student-welcome-msg');
        if (welcomeMsg) welcomeMsg.textContent = `Welcome, ${cleanName}! Connected to Classroom`;

        updateWorkspaceClassroomBar();
        toggleStudentMode();

        
        window.firebaseService.listenToStudentClassroom(cleanCode, (data) => {
            if (!data) return;
            console.log("[Student Realtime Update]:", data);
            if (data.subject) saveSubject(data.subject);

            
            const transcript = data.liveTranscript !== undefined ? data.liveTranscript : (data.lessonTranscript || "");
            if (data.status === 'ended' || data.classStatus === 'ended' || data.status === 'finished') {
                const finishedText = (transcript && transcript.trim()) ? `${transcript}\n\n[Class Finished. Thank you for attending today's lesson.]` : "Class Finished. Thank you for attending today's lesson.";
                renderStudentSubtitle(finishedText);
                handleClassEnded(data);
            } else {
                renderStudentSubtitle(transcript);
            }

            const studentStatusBadge = document.getElementById('student-teacher-status-badge');
            if (studentStatusBadge) {
                if (data.status === 'active' || data.teacherStatus === 'teaching') {
                    studentStatusBadge.textContent = "🟢 Connected - Class Active";
                    studentStatusBadge.className = "px-3 py-1 rounded-full text-xs font-semibold bg-green-100 dark:bg-green-900/50 text-accent dark:text-green-400 border border-green-300 dark:border-green-700 animate-pulse";
                } else if (data.status === 'finished') {
                    studentStatusBadge.textContent = "🔴 Class Ended";
                    studentStatusBadge.className = "px-3 py-1 rounded-full text-xs font-semibold bg-red-100 dark:bg-red-900/50 text-red-600 dark:text-red-400 border border-red-300 dark:border-red-700";
                    triggerStudentClassEnded(data.duration || "Lesson Completed");
                } else {
                    studentStatusBadge.textContent = "🟢 Connected";
                    studentStatusBadge.className = "px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 border border-blue-300 dark:border-blue-700";
                }
            }
        });

        broadcastSystemMessage(`Student ${cleanName} joined classroom session: ${cleanCode}`);
        if (typeof showToast === 'function') showToast(`Connected to Classroom: ${cleanCode}`);
        return true;
    } else {
        if (!window.currentClassCode || cleanCode !== window.currentClassCode.toUpperCase()) {
            if (validationMsg) {
                validationMsg.textContent = "Classroom not found.";
                validationMsg.className = "text-xs font-semibold text-red-600 dark:text-red-400 mt-2 text-center block";
                validationMsg.classList.remove('hidden');
            }
            if (typeof showToast === 'function') showToast("Classroom not found.");
            return false;
        }

        if (validationMsg) validationMsg.classList.add('hidden');

        window.classroom.mode = 'student';
        window.classroom.classCode = cleanCode;
        window.classroom.connected = true;
        window.classroom.student = true;
        window.classroom.studentJoined = true;
        window.classroom.teacher = false;

        const joinForm = document.getElementById('student-join-form');
        const joinedSuccess = document.getElementById('student-joined-success');
        if (joinForm) joinForm.classList.add('hidden');
        if (joinedSuccess) joinedSuccess.classList.remove('hidden');

        updateWorkspaceClassroomBar();
        toggleStudentMode();

        broadcastSystemMessage(`Student ${cleanName} joined classroom session: ${cleanCode}`);
        if (typeof showToast === 'function') showToast("Connected to Classroom");
        return true;
    }
}

function joinClassroom(code, name) {
    return joinClass(code, name);
}

async function handleJoinClassroom() {
    const nameInput = document.getElementById('student-name-input');
    const codeInput = document.getElementById('student-code-input');

    const name = nameInput ? nameInput.value.trim() : '';
    const code = codeInput ? codeInput.value.trim().toUpperCase() : '';

    await joinClass(code, name);
}

function leaveClass() {
    if (window.firebaseService && window.classroom.classCode) {
        window.firebaseService.leaveClassroomInFirebase(window.classroom.classCode);
        window.firebaseService.cleanupFirebaseListeners();
    }
    window.classroom.connected = false;
    window.classroom.studentJoined = false;
    if (window.classroom.connectedStudentsCount > 0) {
        window.classroom.connectedStudentsCount--;
        updateStudentsCountDisplay();
    }
    updateWorkspaceClassroomBar();
    broadcastSystemMessage("Student left classroom.");
    if (typeof showToast === 'function') showToast("Left Classroom");
}

function updateStudentsCountDisplay() {
    const el = document.getElementById('teacher-students-count');
    if (el) el.textContent = String(window.classroom.connectedStudentsCount || 0);
}

function updateStatusDisplays(status) {
    const teacherBadge = document.getElementById('teacher-status-badge');
    const sessionStatusBadge = document.getElementById('teacher-session-status-badge');

    if (teacherBadge) {
        teacherBadge.textContent = status;
        if (status === 'Class Active') {
            teacherBadge.className = "px-3 py-1 rounded-full text-xs font-semibold bg-green-100 dark:bg-green-900/50 text-accent dark:text-green-400 border border-green-300 dark:border-green-700";
        } else if (status === 'Class Finished') {
            teacherBadge.className = "px-3 py-1 rounded-full text-xs font-semibold bg-red-100 dark:bg-red-900/50 text-red-600 dark:text-red-400 border border-red-300 dark:border-red-700";
        } else {
            teacherBadge.className = "px-3 py-1 rounded-full text-xs font-semibold bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300";
        }
    }

    if (sessionStatusBadge) {
        sessionStatusBadge.textContent = status;
        if (status === 'Class Active') {
            sessionStatusBadge.className = "px-3 py-1 rounded-full text-xs font-semibold bg-green-100 dark:bg-green-900/50 text-accent dark:text-green-400 border border-green-300 dark:border-green-700 animate-pulse";
        } else if (status === 'Class Finished') {
            sessionStatusBadge.className = "px-3 py-1 rounded-full text-xs font-semibold bg-red-100 dark:bg-red-900/50 text-red-600 dark:text-red-400 border border-red-300 dark:border-red-700";
        } else {
            sessionStatusBadge.className = "px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700";
        }
    }
}

function toggleTeacherMode() {
    window.classroom.mode = 'teacher';
    window.classroom.teacher = true;
    window.classroom.student = false;

    document.querySelectorAll('.teacher-only').forEach(el => el.classList.remove('hidden'));
    document.querySelectorAll('.student-only').forEach(el => el.classList.add('hidden'));

    const finalText = document.getElementById('final-text');
    if (finalText) finalText.setAttribute('contenteditable', 'true');

    updateWorkspaceClassroomBar();
}

function toggleStudentMode() {
    window.classroom.mode = 'student';
    window.classroom.student = true;
    window.classroom.teacher = false;

    document.querySelectorAll('.teacher-only').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.student-only').forEach(el => el.classList.remove('hidden'));

    const finalText = document.getElementById('final-text');
    if (finalText) finalText.removeAttribute('contenteditable');

    updateWorkspaceClassroomBar();
}

function showFullscreenSubtitle() {
    enterSubtitleFullscreen();
}

function closeFullscreenSubtitle() {
    exitSubtitleFullscreen();
}

function handleClassEnded(data) {
    const duration = (data && (data.duration || data.finalDuration)) || window.classFinalDurationStr || "Lesson Completed";

    
    if (typeof clearLiveTranscript === 'function') {
        clearLiveTranscript(window.currentClassCode);
    }
    const studentSubtitle = document.getElementById('student-live-subtitle');
    if (studentSubtitle) {
        studentSubtitle.textContent = "[Class Has Ended]";
    }

    
    if (window.firebaseService && typeof window.firebaseService.cleanupFirebaseListeners === 'function') {
        window.firebaseService.cleanupFirebaseListeners();
    }

    
    if (typeof stopCamera === 'function') stopCamera();
    if (typeof stopGestureRecognition === 'function') stopGestureRecognition();

    triggerStudentClassEnded(duration);
}

function triggerStudentClassEnded(durationStr) {
    const durDisplay = document.getElementById('ended-student-duration');
    const oldDurDisplay = document.getElementById('student-end-duration-display');
    const studentStatusBadge = document.getElementById('student-teacher-status-badge');

    if (durDisplay) durDisplay.textContent = durationStr || "Lesson Completed";
    if (oldDurDisplay) oldDurDisplay.textContent = durationStr || "Lesson Completed";

    if (studentStatusBadge) {
        studentStatusBadge.textContent = "🔴 Class Ended";
        studentStatusBadge.className = "px-3 py-1 rounded-full text-xs font-semibold bg-red-100 dark:bg-red-900/50 text-red-600 dark:text-red-400 border border-red-300 dark:border-red-700";
    }

    const modal = document.getElementById('student-class-ended-modal');
    if (modal) {
        modal.classList.remove('opacity-0', 'pointer-events-none', 'hidden');
        modal.classList.add('flex');
        modal.firstElementChild?.classList.remove('scale-95');
    }
}

function closeStudentClassEndedModal() {
    returnHome();
}

function cleanupFirebaseListeners() {
    if (window.firebaseService && typeof window.firebaseService.cleanupFirebaseListeners === 'function') {
        window.firebaseService.cleanupFirebaseListeners();
    }
}

async function returnHome() {
    const code = window.currentClassCode || window.classroom?.classCode;

    if (window.classroom?.teacher || window.classroom?.mode === 'teacher') {
        if (code && window.firebaseService && typeof window.firebaseService.deleteClassroomFromFirebase === 'function') {
            await window.firebaseService.deleteClassroomFromFirebase(code);
        }
    } else if (window.classroom?.student || window.classroom?.mode === 'student') {
        if (code && window.firebaseService && typeof window.firebaseService.leaveClassroomInFirebase === 'function') {
            await window.firebaseService.leaveClassroomInFirebase(code);
        }
    }

    cleanupFirebaseListeners();
    clearNotificationHistory();

    if (typeof stopCamera === 'function') stopCamera();
    if (typeof stopSpeechRecognition === 'function') stopSpeechRecognition();
    if (typeof stopGestureRecognition === 'function') stopGestureRecognition();

    hideEndConfirmation();

    const teacherModal = document.getElementById('teacher-class-ended-modal');
    if (teacherModal) {
        teacherModal.classList.add('opacity-0', 'pointer-events-none');
        teacherModal.firstElementChild?.classList.add('scale-95');
    }

    const studentModal = document.getElementById('student-class-ended-modal');
    if (studentModal) {
        studentModal.classList.add('opacity-0', 'pointer-events-none');
        studentModal.classList.add('hidden');
        studentModal.classList.remove('flex');
        studentModal.firstElementChild?.classList.add('scale-95');
    }

    
    const btnIds = [
        'btn-start-caption',
        'btn-stop-caption',
        'btn-generate-summary',
        'btn-action-print',
        'btn-action-save',
        'btn-action-share'
    ];
    btnIds.forEach(id => {
        const btn = document.getElementById(id);
        if (btn) {
            btn.disabled = false;
            btn.classList.remove('opacity-50', 'pointer-events-none', 'cursor-not-allowed');
        }
    });

    window.currentClassCode = null;
    if (window.classroom) {
        window.classroom.classCode = null;
        window.classroom.connected = false;
        window.classroom.mode = null;
        window.classroom.teacher = false;
        window.classroom.student = false;
        window.classroom.status = 'Waiting';
    }

    updateWorkspaceClassroomBar();
    window.location.hash = "#home";
}


document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        exitSubtitleFullscreen();
        closeStudentClassEndedModal();
    }
});

document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && !document.webkitFullscreenElement && !document.mozFullScreenElement && !document.msFullscreenElement) {
        const modal = document.getElementById('subtitle-fullscreen-modal');
        if (modal && !modal.classList.contains('opacity-0')) {
            modal.classList.add('opacity-0', 'pointer-events-none');
            modal.classList.remove('opacity-100', 'pointer-events-auto');
        }
    }
});



const SUBTITLE_FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 56];
window.currentSubtitleFontSizeIndex = 2; 

function getFullscreenFontSize() {
    return SUBTITLE_FONT_SIZES[window.currentSubtitleFontSizeIndex] || 16;
}

function updateFullscreenFontSizeUI() {
    const size = getFullscreenFontSize();
    const textEl = document.getElementById('fullscreen-subtitle-text');
    if (textEl) {
        textEl.style.fontSize = size + 'px';
    }
    const labelEl = document.getElementById('subtitle-font-size-label');
    if (labelEl) {
        labelEl.textContent = size + 'px';
    }
}

function increaseSubtitleFont() {
    if (window.currentSubtitleFontSizeIndex < SUBTITLE_FONT_SIZES.length - 1) {
        window.currentSubtitleFontSizeIndex++;
        updateFullscreenFontSizeUI();
    }
}

function decreaseSubtitleFont() {
    if (window.currentSubtitleFontSizeIndex > 0) {
        window.currentSubtitleFontSizeIndex--;
        updateFullscreenFontSizeUI();
    }
}

function enterSubtitleFullscreen() {
    const modal = document.getElementById('subtitle-fullscreen-modal');
    if (modal) {
        modal.classList.remove('opacity-0', 'pointer-events-none');
        modal.classList.add('opacity-100', 'pointer-events-auto');
    }

    
    try {
        if (modal && modal.requestFullscreen) {
            modal.requestFullscreen().catch(err => {
                console.warn("[Fullscreen API warning]:", err);
            });
        } else if (document.documentElement.requestFullscreen) {
            document.documentElement.requestFullscreen().catch(err => {
                console.warn("[Fullscreen API warning]:", err);
            });
        }
    } catch (e) {
        console.warn("[Fullscreen API exception]:", e);
    }

    updateFullscreenFontSizeUI();
    const finalText = document.getElementById('final-text')?.textContent || "";
    const studentText = document.getElementById('student-live-subtitle')?.textContent || "";
    let currentText = (finalText && finalText.trim() && !finalText.includes("Waiting for teacher")) ? finalText : studentText;
    renderFullscreenSubtitle(currentText);
}

function exitSubtitleFullscreen() {
    const modal = document.getElementById('subtitle-fullscreen-modal');
    if (modal) {
        modal.classList.add('opacity-0', 'pointer-events-none');
        modal.classList.remove('opacity-100', 'pointer-events-auto');
    }

    try {
        if (document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement) {
            if (document.exitFullscreen) {
                document.exitFullscreen().catch(err => console.warn("[Exit Fullscreen warning]:", err));
            } else if (document.webkitExitFullscreen) {
                document.webkitExitFullscreen();
            } else if (document.msExitFullscreen) {
                document.msExitFullscreen();
            }
        }
    } catch (e) {
        console.warn("[Exit Fullscreen exception]:", e);
    }
}

function renderFullscreenSubtitle(text) {
    const fsText = document.getElementById('fullscreen-subtitle-text');
    if (fsText) {
        const cleanText = (text && text.trim() && !text.includes("Waiting for teacher")) ? text.trim() : "Waiting for teacher...";
        fsText.textContent = cleanText;
        const container = document.getElementById('fullscreen-subtitle-container');
        if (container) {
            container.scrollTop = container.scrollHeight;
        }
    }
}

function showFullscreenSubtitle() {
    enterSubtitleFullscreen();
}

function closeFullscreenSubtitle() {
    exitSubtitleFullscreen();
}



function renderStudentSubtitle(text) {
    const el = document.getElementById('student-live-subtitle');
    if (el) {
        if (text && text.trim()) {
            el.textContent = text;
            el.classList.remove('italic', 'text-gray-400', 'dark:text-gray-500');
            el.classList.add('text-gray-800', 'dark:text-gray-200');
            
            el.scrollTo({
                top: el.scrollHeight,
                behavior: 'smooth'
            });
        } else {
            el.textContent = "Waiting for teacher...";
            el.classList.add('italic', 'text-gray-400', 'dark:text-gray-500');
            el.classList.remove('text-gray-800', 'dark:text-gray-200');
        }
    }
    renderFullscreenSubtitle(text);
}

function updateStudentSubtitle(text) {
    renderStudentSubtitle(text);
}

function publishTranscript(classCode, transcriptText) {
    if (window.firebaseService) {
        window.firebaseService.publishTranscript(classCode, transcriptText);
    }
}

function syncTranscript(transcriptText) {
    if (window.classroom && window.classroom.teacher && window.currentClassCode) {
        publishTranscript(window.currentClassCode, transcriptText);
    }
    if (typeof broadcastSubtitle === 'function') {
        broadcastSubtitle(transcriptText);
    }
}

function appendTeacherTranscript(finalText) {
    if (!finalText) return;
    const finalTextSpan = document.getElementById('final-text');
    if (finalTextSpan) {
        finalTextSpan.insertAdjacentText('beforeend', finalText);
        window.lessonTranscript = finalTextSpan.textContent;
        syncTranscript(window.lessonTranscript);
        renderFullscreenSubtitle(window.lessonTranscript);
    }
}

function clearLiveTranscript(classCode) {
    const code = classCode || window.currentClassCode;
    if (code && window.firebaseService) {
        window.firebaseService.clearLiveTranscript(code);
    }
    window.lessonTranscript = "";
    const finalTextSpan = document.getElementById('final-text');
    if (finalTextSpan) finalTextSpan.textContent = "";
}

function listenLiveTranscript(classCode, callback) {
    if (window.firebaseService) {
        return window.firebaseService.listenLiveTranscript(classCode, callback);
    }
    return null;
}

function updateStudentGesture(gesture, confidence) {
    const elName = document.getElementById('student-latest-gesture');
    const elConf = document.getElementById('student-gesture-confidence');
    if (elName) {
        elName.textContent = gesture || "Waiting for teacher...";
    }
    if (elConf) {
        elConf.textContent = confidence ? `Confidence: ${confidence}%` : "No gesture received";
    }
}



window.teacherGestureHistory = [];
window.notificationQueue = [];
window.isProcessingNotificationQueue = false;

function sendGestureNotification(classCode, gestureName, confidence = 100) {
    if (!classCode || !gestureName) return;
    if (window.firebaseService && typeof window.firebaseService.sendGestureNotification === 'function') {
        window.firebaseService.sendGestureNotification(classCode, gestureName, confidence);
    } else if (window.firebaseService && typeof window.firebaseService.publishGesture === 'function') {
        window.firebaseService.publishGesture(classCode, gestureName, confidence);
    }
}

function publishGesture(classCode, gestureName, confidence = 100) {
    sendGestureNotification(classCode, gestureName, confidence);
}

function listenForStudentNotifications(classCode, callback) {
    if (!classCode) return null;
    if (window.firebaseService && typeof window.firebaseService.listenForStudentNotifications === 'function') {
        return window.firebaseService.listenForStudentNotifications(classCode, callback);
    } else if (window.firebaseService && typeof window.firebaseService.listenStudentGestures === 'function') {
        return window.firebaseService.listenStudentGestures(classCode, callback);
    }
    return null;
}

function listenStudentGestures(classCode, callback) {
    return listenForStudentNotifications(classCode, callback);
}

function playTeacherGestureVoice(gestureName) {
    if (!gestureName || gestureName === "Searching..." || gestureName === "None") return;
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();

    const feedbackMap = window.voiceFeedbackMap || {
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

    const textToSpeak = feedbackMap[gestureName] || gestureName;
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.rate = 0.95;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    if (window.selectedVoice) {
        utterance.voice = window.selectedVoice;
    }
    synth.speak(utterance);
}

function enqueueNotification(gestureData) {
    if (!gestureData || !gestureData.gesture) return;
    window.notificationQueue.push(gestureData);
    if (!window.isProcessingNotificationQueue) {
        window.isProcessingNotificationQueue = true;
        showNextNotification();
    }
}

function showNextNotification() {
    if (!window.notificationQueue || window.notificationQueue.length === 0) {
        window.isProcessingNotificationQueue = false;
        return;
    }

    const gestureData = window.notificationQueue.shift();
    if (!gestureData || !gestureData.gesture) {
        showNextNotification();
        return;
    }

    
    playTeacherGestureVoice(gestureData.gesture);

    
    appendGestureHistory(gestureData);

    let toastContainer = document.getElementById('teacher-gesture-toasts-container');
    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.id = 'teacher-gesture-toasts-container';
        toastContainer.className = 'fixed top-5 right-5 z-[100] flex flex-col gap-2.5 pointer-events-none max-w-sm w-full px-4 sm:px-0';
        document.body.appendChild(toastContainer);
    }

    const iconMap = {
        "Raise Hand": "✋",
        "Speak Slower": "🐢",
        "Understand": "💡",
        "Don't Understand": "❓",
        "Repeat Please": "🔁",
        "Yes": "✅",
        "No": "❌",
        "Borrow Pencil": "✏️",
        "Need Help": "🆘",
        "Present": "🙋",
        "Bathroom": "🚻",
        "Page Number": "📖",
        "Thank You": "🙏",
        "Finished": "🏁",
        "Not Feeling Well": "🤒"
    };
    const icon = iconMap[gestureData.gesture] || "🖐️";
    const studentName = gestureData.studentName || "Student";
    const gestureName = gestureData.gesture || "Gesture";
    const timeStr = gestureData.createdTime 
        ? new Date(gestureData.createdTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    
    const toast = document.createElement('div');
    toast.className = 'pointer-events-auto bg-slate-900 text-white dark:bg-black border border-slate-700/80 shadow-2xl rounded-2xl p-4 flex items-start gap-3.5 transform translate-x-10 opacity-0 transition-all duration-300 ease-out';
    toast.innerHTML = `
        <div class="text-2xl p-2.5 rounded-xl bg-slate-800 dark:bg-slate-900 border border-slate-700/50 text-white shrink-0 shadow-inner">
            ${icon}
        </div>
        <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] font-bold text-blue-400 uppercase tracking-wider flex items-center gap-1">
                    🔔 Student Request
                </span>
                <span class="text-[10px] font-mono text-slate-400">${timeStr}</span>
            </div>
            <h4 class="font-bold text-white text-sm mt-1 truncate">${studentName}</h4>
            <p class="text-xs text-slate-300 mt-0.5 flex items-center gap-1.5">
                <span class="font-semibold text-amber-400">${icon} ${gestureName}</span>
            </p>
        </div>
    `;

    toastContainer.appendChild(toast);

    requestAnimationFrame(() => {
        toast.classList.remove('translate-x-10', 'opacity-0');
    });

    
    setTimeout(() => {
        toast.classList.add('translate-x-10', 'opacity-0');
        setTimeout(() => {
            if (toast.parentNode) toast.parentNode.removeChild(toast);
            showNextNotification();
        }, 350);
    }, 4000);
}

function renderGestureToast(gestureData) {
    enqueueNotification(gestureData);
}

function appendGestureHistory(gestureData) {
    if (!gestureData || !gestureData.gesture) return;

    const iconMap = {
        "Raise Hand": "✋",
        "Speak Slower": "🐢",
        "Understand": "💡",
        "Don't Understand": "❓",
        "Repeat Please": "🔁",
        "Yes": "✅",
        "No": "❌",
        "Borrow Pencil": "✏️",
        "Need Help": "🆘",
        "Present": "🙋",
        "Bathroom": "🚻",
        "Page Number": "📖",
        "Thank You": "🙏",
        "Finished": "🏁",
        "Not Feeling Well": "🤒"
    };

    const icon = iconMap[gestureData.gesture] || "🖐️";
    const studentName = gestureData.studentName || "Student";
    const studentId = gestureData.studentId || "std_1";
    const timeStr = gestureData.createdTime 
        ? new Date(gestureData.createdTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    const item = {
        icon: icon,
        gesture: gestureData.gesture,
        studentName: studentName,
        studentId: studentId,
        time: timeStr
    };

    window.teacherGestureHistory.unshift(item);
    if (window.teacherGestureHistory.length > 10) {
        window.teacherGestureHistory = window.teacherGestureHistory.slice(0, 10);
    }

    renderRecentRequests();
}

function renderRecentRequests() {
    const listEl = document.getElementById('recent-student-requests-list') || document.getElementById('teacher-gesture-history-list');
    if (!listEl) return;

    if (!window.teacherGestureHistory || window.teacherGestureHistory.length === 0) {
        listEl.innerHTML = `<span class="text-xs text-gray-400 dark:text-gray-500 italic py-1">No student requests received yet</span>`;
        return;
    }

    listEl.innerHTML = window.teacherGestureHistory.map(ev => `
        <div class="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-darkSurface border border-gray-100 dark:border-darkBorder shadow-sm">
            <div class="flex items-center gap-2.5 min-w-0">
                <span class="text-lg shrink-0">${ev.icon}</span>
                <div class="truncate">
                    <span class="font-bold text-xs text-gray-900 dark:text-white block truncate">${ev.gesture}</span>
                    <span class="text-[10px] text-gray-500 dark:text-gray-400 block truncate">${ev.studentName} (${ev.studentId})</span>
                </div>
            </div>
            <span class="font-mono text-[10px] font-semibold text-gray-400 dark:text-gray-500 shrink-0 ml-2">${ev.time}</span>
        </div>
    `).join("");
}

function renderTeacherGestureHistory() {
    renderRecentRequests();
}

function clearNotificationHistory() {
    window.notificationQueue = [];
    window.isProcessingNotificationQueue = false;
    window.teacherGestureHistory = [];

    const toastContainer = document.getElementById('teacher-gesture-toasts-container');
    if (toastContainer) {
        toastContainer.innerHTML = "";
    }

    renderRecentRequests();
}

function handleTeacherReceivedGesture(gestureData) {
    if (!gestureData || !gestureData.gesture) return;
    enqueueNotification(gestureData);
}

function updateTeacherDashboard(status) {
    const teacherBadge = document.getElementById('teacher-status-badge');
    if (teacherBadge && window.classroom.teacher) {
        if (status === 'teaching' || status === 'listening') {
            teacherBadge.textContent = "Active - Teaching";
            teacherBadge.className = "px-3 py-1 rounded-full text-xs font-semibold bg-green-100 dark:bg-green-900/50 text-accent dark:text-green-400 border border-green-300 dark:border-green-700";
        } else if (status === 'stopped' || status === 'idle') {
            teacherBadge.textContent = "Active - Idle";
            teacherBadge.className = "px-3 py-1 rounded-full text-xs font-semibold bg-yellow-100 dark:bg-yellow-900/50 text-yellow-600 dark:text-yellow-400 border border-yellow-300 dark:border-yellow-700";
        }
    }

    const studentStatusBadge = document.getElementById('student-teacher-status-badge');
    if (studentStatusBadge) {
        if (status === 'teaching' || status === 'listening') {
            studentStatusBadge.textContent = "🟢 Teacher Live & Speaking";
            studentStatusBadge.className = "px-3 py-1 rounded-full text-xs font-semibold bg-green-100 dark:bg-green-900/50 text-accent dark:text-green-400 border border-green-300 dark:border-green-700";
        } else if (status === 'stopped' || status === 'idle') {
            studentStatusBadge.textContent = "🟡 Teacher Idle";
            studentStatusBadge.className = "px-3 py-1 rounded-full text-xs font-semibold bg-yellow-100 dark:bg-yellow-900/50 text-yellow-600 dark:text-yellow-400 border border-yellow-300 dark:border-yellow-700";
        } else {
            studentStatusBadge.textContent = status || "Waiting for teacher...";
        }
    }
}

function dispatchClassroomEvent(eventObj) {
    if (!eventObj) return;

    switch (eventObj.type) {
        case "subtitle":
            updateStudentSubtitle(eventObj.text);
            break;
        case "gesture":
            updateStudentGesture(eventObj.gesture, eventObj.confidence);
            break;
        case "teacher":
            updateTeacherDashboard(eventObj.status);
            break;
        case "system":
            const feed = document.getElementById('student-system-messages-feed');
            if (feed) {
                const timeStr = new Date(eventObj.timestamp || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                const item = document.createElement('div');
                item.className = "flex items-start gap-2 text-xs py-1 border-b border-gray-100 dark:border-gray-800 last:border-0";
                item.innerHTML = `<span class="text-gray-400 font-mono text-[10px]">${timeStr}</span> <span class="text-gray-700 dark:text-gray-300">${eventObj.message}</span>`;
                
                const placeholderItem = feed.querySelector('.italic');
                if (placeholderItem) {
                    feed.innerHTML = '';
                }
                feed.appendChild(item);
                feed.scrollTop = feed.scrollHeight;
            }
            break;
        case "class_event":
            if (eventObj.data && eventObj.data.event === 'class_ended') {
                triggerStudentClassEnded(eventObj.data.duration);
            }
            break;
        default:
            break;
    }
}

function openClassroomModal() {
    const overlay = document.getElementById('classroom-modal-overlay');
    const container = document.getElementById('classroom-modal-container');
    
    showSelectScreen();

    overlay.classList.remove('opacity-0', 'pointer-events-none');
    overlay.classList.add('opacity-100');
    container.classList.remove('scale-95');
    container.classList.add('scale-100');
}

function closeClassroomModal() {
    const overlay = document.getElementById('classroom-modal-overlay');
    const container = document.getElementById('classroom-modal-container');
    
    overlay.classList.remove('opacity-100');
    overlay.classList.add('opacity-0', 'pointer-events-none');
    container.classList.remove('scale-100');
    container.classList.add('scale-95');
}

function showSelectScreen() {
    document.getElementById('classroom-screen-select').classList.remove('hidden');
    document.getElementById('classroom-screen-teacher').classList.add('hidden');
    document.getElementById('classroom-screen-student').classList.add('hidden');
}

function showTeacherDashboard() {
    document.getElementById('classroom-screen-select').classList.add('hidden');
    document.getElementById('classroom-screen-teacher').classList.remove('hidden');
    document.getElementById('classroom-screen-student').classList.add('hidden');

    const creationControls = document.getElementById('teacher-creation-controls');
    const createdSuccess = document.getElementById('teacher-created-success');

    if (window.classroom.teacher && window.currentClassCode) {
        updateStatusDisplays(window.classroom.status || 'Waiting');
        updateClassCodeDisplays(window.currentClassCode);
        
        if (creationControls) creationControls.classList.add('hidden');
        if (createdSuccess) createdSuccess.classList.remove('hidden');
    } else {
        updateStatusDisplays('Not Started');
        updateClassCodeDisplays(null);
        
        if (creationControls) creationControls.classList.remove('hidden');
        if (createdSuccess) createdSuccess.classList.add('hidden');
    }
}

function showStudentDashboard() {
    document.getElementById('classroom-screen-select').classList.add('hidden');
    document.getElementById('classroom-screen-teacher').classList.add('hidden');
    document.getElementById('classroom-screen-student').classList.remove('hidden');

    const joinForm = document.getElementById('student-join-form');
    const joinedSuccess = document.getElementById('student-joined-success');
    const codeInput = document.getElementById('student-code-input');
    const validationMsg = document.getElementById('student-validation-msg');

    if (validationMsg) validationMsg.classList.add('hidden');

    if (window.classroom.student && window.classroom.studentJoined && window.classroom.connected && window.classroom.classCode) {
        if (joinForm) joinForm.classList.add('hidden');
        if (joinedSuccess) joinedSuccess.classList.remove('hidden');
        updateClassCodeDisplays(window.classroom.classCode);
    } else {
        if (joinForm) joinForm.classList.remove('hidden');
        if (joinedSuccess) joinedSuccess.classList.add('hidden');
        if (codeInput) codeInput.value = '';
    }
}

function resetClassroom() {
    if (window.classroomTimer) {
        clearInterval(window.classroomTimer);
        window.classroomTimer = null;
    }
    window.currentClassCode = null;
    window.classroom = {
        mode: null,
        classCode: null,
        status: 'Waiting',
        connected: false,
        teacher: false,
        student: false,
        studentJoined: false,
        durationSeconds: 0,
        connectedStudentsCount: 0
    };
    updateWorkspaceClassroomBar();
    broadcastSystemMessage("Classroom session reset.");
    if (typeof showToast === 'function') showToast("Classroom Reset");
}

function enterClassroomWorkspace() {
    closeClassroomModal();
    window.location.hash = "#demo";
}

function updateWorkspaceClassroomBar() {
    const bar = document.getElementById('workspace-classroom-bar');
    const modeBadge = document.getElementById('workspace-classroom-mode-badge');
    const codeSpan = document.getElementById('workspace-classroom-code');
    const indicator = document.getElementById('workspace-classroom-status-indicator');
    const studentSyncPanel = document.getElementById('student-sync-panel');

    if (window.classroom.connected || window.classroom.classCode || window.currentClassCode) {
        if (bar) {
            bar.classList.remove('hidden');
            bar.classList.add('inline-flex');
        }
        
        if (modeBadge) {
            if (window.classroom.teacher) {
                modeBadge.textContent = "👨‍🏫 Teacher";
                modeBadge.className = "font-bold text-primary dark:text-blue-400";
            } else {
                modeBadge.textContent = "🧑‍🎓 Student";
                modeBadge.className = "font-bold text-accent dark:text-green-400";
            }
        }
        
        if (codeSpan) codeSpan.textContent = window.classroom.classCode || window.currentClassCode || "-----";
        if (indicator) indicator.className = "w-2.5 h-2.5 rounded-full bg-accent ml-1 animate-pulse";

        if (studentSyncPanel && window.classroom.student) {
            studentSyncPanel.classList.remove('hidden');
        }
    } else {
        if (bar) {
            bar.classList.add('hidden');
            bar.classList.remove('inline-flex');
        }
    }

    updateNavbarLinks();
}

function scrollToSection(sectionId) {
    const targetEl = document.getElementById(sectionId);
    if (!targetEl) return;

    const viewDemo = document.getElementById('view-demo');
    const viewLanding = document.getElementById('view-landing');

    if (viewDemo && targetEl.closest('#view-demo') && viewDemo.classList.contains('hidden')) {
        if (viewLanding) viewLanding.classList.add('hidden');
        viewDemo.classList.remove('hidden');
        window.location.hash = "#demo";
    } else if (viewLanding && targetEl.closest('#view-landing') && viewLanding.classList.contains('hidden')) {
        if (viewDemo) viewDemo.classList.add('hidden');
        viewLanding.classList.remove('hidden');
        window.location.hash = "";
    }

    setTimeout(() => {
        const headerOffset = 80;
        const elementPosition = targetEl.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
        window.scrollTo({
            top: Math.max(0, offsetPosition),
            behavior: "smooth"
        });
    }, 60);
}

function closeMobileMenu() {
    const mobileMenu = document.getElementById('mobile-menu');
    if (mobileMenu) mobileMenu.classList.add('hidden');
}

function updateNavbarLinks() {
    const desktopContainer = document.getElementById('desktop-nav-links');
    const mobileContainer = document.getElementById('mobile-nav-links');

    if (!desktopContainer && !mobileContainer) return;

    const viewDemo = document.getElementById('view-demo');
    const isWorkspaceActive = viewDemo && !viewDemo.classList.contains('hidden');

    const isEnded = (window.classroom && window.classroom.status === 'ended') || window.classEnded === true;
    const isTeacher = isWorkspaceActive && !isEnded && window.classroom && window.classroom.teacher;
    const isStudent = isWorkspaceActive && !isEnded && window.classroom && window.classroom.student && window.classroom.studentJoined;

    let desktopHTML = '';
    let mobileHTML = '';

    if (isTeacher) {
        
        desktopHTML = `
            <button onclick="scrollToSection('teacher-session-panel')" class="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-primary transition-colors cursor-pointer">Teacher</button>
            <button onclick="scrollToSection('gesture-camera-section')" class="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-primary transition-colors cursor-pointer">Camera</button>
            <button onclick="scrollToSection('classroom-gesture-guide-section')" class="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-primary transition-colors cursor-pointer">Gestures</button>
            <button onclick="scrollToSection('ai-summary-card')" class="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-primary transition-colors cursor-pointer">Summary</button>
        `;
        mobileHTML = `
            <button onclick="scrollToSection('teacher-session-panel'); closeMobileMenu();" class="mobile-link text-left block w-full px-3 py-2 rounded-md text-base font-medium text-gray-700 dark:text-gray-300 hover:text-primary hover:bg-gray-50 dark:hover:bg-darkBase">Teacher</button>
            <button onclick="scrollToSection('gesture-camera-section'); closeMobileMenu();" class="mobile-link text-left block w-full px-3 py-2 rounded-md text-base font-medium text-gray-700 dark:text-gray-300 hover:text-primary hover:bg-gray-50 dark:hover:bg-darkBase">Camera</button>
            <button onclick="scrollToSection('classroom-gesture-guide-section'); closeMobileMenu();" class="mobile-link text-left block w-full px-3 py-2 rounded-md text-base font-medium text-gray-700 dark:text-gray-300 hover:text-primary hover:bg-gray-50 dark:hover:bg-darkBase">Gestures</button>
            <button onclick="scrollToSection('ai-summary-card'); closeMobileMenu();" class="mobile-link text-left block w-full px-3 py-2 rounded-md text-base font-medium text-gray-700 dark:text-gray-300 hover:text-primary hover:bg-gray-50 dark:hover:bg-darkBase">Summary</button>
        `;
    } else if (isStudent) {
        
        desktopHTML = `
            <button onclick="scrollToSection('student-sync-panel')" class="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-primary transition-colors cursor-pointer">Student</button>
            <button onclick="scrollToSection('gesture-camera-section')" class="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-primary transition-colors cursor-pointer">Camera</button>
            <button onclick="scrollToSection('classroom-gesture-guide-section')" class="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-primary transition-colors cursor-pointer">Gestures</button>
        `;
        mobileHTML = `
            <button onclick="scrollToSection('student-sync-panel'); closeMobileMenu();" class="mobile-link text-left block w-full px-3 py-2 rounded-md text-base font-medium text-gray-700 dark:text-gray-300 hover:text-primary hover:bg-gray-50 dark:hover:bg-darkBase">Student</button>
            <button onclick="scrollToSection('gesture-camera-section'); closeMobileMenu();" class="mobile-link text-left block w-full px-3 py-2 rounded-md text-base font-medium text-gray-700 dark:text-gray-300 hover:text-primary hover:bg-gray-50 dark:hover:bg-darkBase">Camera</button>
            <button onclick="scrollToSection('classroom-gesture-guide-section'); closeMobileMenu();" class="mobile-link text-left block w-full px-3 py-2 rounded-md text-base font-medium text-gray-700 dark:text-gray-300 hover:text-primary hover:bg-gray-50 dark:hover:bg-darkBase">Gestures</button>
        `;
    } else {
        
        desktopHTML = `
            <button onclick="scrollToSection('home')" class="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-primary transition-colors cursor-pointer">Home</button>
            <button onclick="scrollToSection('features')" class="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-primary transition-colors cursor-pointer">Features</button>
            <button onclick="scrollToSection('how-it-works')" class="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-primary transition-colors cursor-pointer">How It Works</button>
            <button onclick="scrollToSection('about')" class="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-primary transition-colors cursor-pointer">About</button>
        `;
        mobileHTML = `
            <button onclick="scrollToSection('home'); closeMobileMenu();" class="mobile-link text-left block w-full px-3 py-2 rounded-md text-base font-medium text-gray-700 dark:text-gray-300 hover:text-primary hover:bg-gray-50 dark:hover:bg-darkBase">Home</button>
            <button onclick="scrollToSection('features'); closeMobileMenu();" class="mobile-link text-left block w-full px-3 py-2 rounded-md text-base font-medium text-gray-700 dark:text-gray-300 hover:text-primary hover:bg-gray-50 dark:hover:bg-darkBase">Features</button>
            <button onclick="scrollToSection('how-it-works'); closeMobileMenu();" class="mobile-link text-left block w-full px-3 py-2 rounded-md text-base font-medium text-gray-700 dark:text-gray-300 hover:text-primary hover:bg-gray-50 dark:hover:bg-darkBase">How It Works</button>
            <button onclick="scrollToSection('about'); closeMobileMenu();" class="mobile-link text-left block w-full px-3 py-2 rounded-md text-base font-medium text-gray-700 dark:text-gray-300 hover:text-primary hover:bg-gray-50 dark:hover:bg-darkBase">About</button>
        `;
    }

    if (desktopContainer) desktopContainer.innerHTML = desktopHTML;
    if (mobileContainer) mobileContainer.innerHTML = mobileHTML;

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

window.createClassroom = createClassroom;
window.joinClassroom = joinClassroom;
window.saveStudentName = saveStudentName;
window.saveSubject = saveSubject;
window.getConnectedStudents = getConnectedStudents;
window.publishTranscript = publishTranscript;
window.listenLiveTranscript = listenLiveTranscript;
window.appendTeacherTranscript = appendTeacherTranscript;
window.renderStudentSubtitle = renderStudentSubtitle;
window.syncTranscript = syncTranscript;
window.clearLiveTranscript = clearLiveTranscript;
window.publishGesture = publishGesture;
window.listenStudentGestures = listenStudentGestures;
window.sendGestureNotification = sendGestureNotification;
window.listenForStudentNotifications = listenForStudentNotifications;
window.enqueueNotification = enqueueNotification;
window.showNextNotification = showNextNotification;
window.renderRecentRequests = renderRecentRequests;
window.clearNotificationHistory = clearNotificationHistory;
window.renderGestureToast = renderGestureToast;
window.playTeacherGestureVoice = playTeacherGestureVoice;
window.appendGestureHistory = appendGestureHistory;
window.handleTeacherReceivedGesture = handleTeacherReceivedGesture;
window.showEndConfirmation = showEndConfirmation;
window.hideEndConfirmation = hideEndConfirmation;
window.endClassroom = endClassroom;
window.endClass = showEndConfirmation;
window.handleClassEnded = handleClassEnded;
window.triggerStudentClassEnded = triggerStudentClassEnded;
window.cleanupFirebaseListeners = cleanupFirebaseListeners;
window.returnHome = returnHome;

window.enterSubtitleFullscreen = enterSubtitleFullscreen;
window.exitSubtitleFullscreen = exitSubtitleFullscreen;
window.increaseSubtitleFont = increaseSubtitleFont;
window.decreaseSubtitleFont = decreaseSubtitleFont;
window.renderFullscreenSubtitle = renderFullscreenSubtitle;
window.showFullscreenSubtitle = showFullscreenSubtitle;
window.closeFullscreenSubtitle = closeFullscreenSubtitle;

window.scrollToSection = scrollToSection;
window.closeMobileMenu = closeMobileMenu;
window.updateNavbarLinks = updateNavbarLinks;




