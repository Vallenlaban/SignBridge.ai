


import { initializeApp } from "https://www.gstatic.com/firebasejs/12.17.0/firebase-app.js";
import { 
    getFirestore, 
    collection, 
    doc, 
    setDoc, 
    onSnapshot, 
    getDoc, 
    getDocs,
    updateDoc, 
    addDoc, 
    serverTimestamp,
    deleteDoc
} from "https://www.gstatic.com/firebasejs/12.17.0/firebase-firestore.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/12.17.0/firebase-auth.js";


const firebaseConfig = {
    apiKey: "AIzaSyBRuHFw1AVT4O8HfR5bGWhxo5C_iaVl0_Y",
    authDomain: "signbridge-e9e19.firebaseapp.com",
    projectId: "signbridge-e9e19",
    storageBucket: "signbridge-e9e19.firebasestorage.app",
    messagingSenderId: "925023110833",
    appId: "1:925023110833:web:f9d7cce48c709234cf0490",
    measurementId: "G-CLRX6P1R2S"
};


let app = null;
let db = null;
let auth = null;
let currentUser = null;
let isConnected = false;

let teacherUnsubscribeDoc = null;
let teacherUnsubscribeStudents = null;
let studentUnsubscribeDoc = null;


function getStudentId() {
    let sid = localStorage.getItem("signbridge_student_id");
    if (!sid) {
        sid = "std_" + Math.random().toString(36).substring(2, 9);
        localStorage.setItem("signbridge_student_id", sid);
    }
    return sid;
}


export async function initializeFirebase() {
    try {
        console.log("[Firebase] Initializing Firebase 12.17.0...");
        updateConnectionStatus("Connecting...");

        if (!app) {
            app = initializeApp(firebaseConfig);
            db = getFirestore(app);
            auth = getAuth(app);
        }

        const userCredential = await signInAnonymously(auth);
        currentUser = userCredential.user;
        isConnected = true;

        console.log("[Firebase] Authenticated anonymously as:", currentUser.uid);
        updateConnectionStatus("Connected");
        return { success: true, user: currentUser };
    } catch (error) {
        console.error("[Firebase Initialization Error]:", error);
        isConnected = false;
        updateConnectionStatus("Network Error");
        return { success: false, error: error.message };
    }
}


function updateConnectionStatus(statusText) {
    const indicators = document.querySelectorAll(".firebase-status-indicator");
    indicators.forEach(el => {
        el.textContent = statusText;
        if (statusText === "Connected") {
            el.className = "firebase-status-indicator text-xs font-semibold px-2.5 py-0.5 rounded-full bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 border border-green-300 dark:border-green-700";
        } else if (statusText === "Connecting...") {
            el.className = "firebase-status-indicator text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-700 animate-pulse";
        } else if (statusText === "Disconnected" || statusText === "Network Error") {
            el.className = "firebase-status-indicator text-xs font-semibold px-2.5 py-0.5 rounded-full bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-700";
        } else {
            el.className = "firebase-status-indicator text-xs font-semibold px-2.5 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300";
        }
    });
}


export async function createClassroomInFirebase(classCode, language = "en-US", subject = "General") {
    if (!db) await initializeFirebase();
    if (!db) throw new Error("Firestore not initialized");

    const code = classCode.trim().toUpperCase();
    const classroomRef = doc(db, "classrooms", code);

    const data = {
        classCode: code,
        subject: subject || "General",
        status: "waiting",
        teacherConnected: true,
        teacherStatus: "idle",
        studentsConnected: 0,
        liveTranscript: "",
        lessonTranscript: "",
        lessonSummary: "",
        lastUpdated: serverTimestamp(),
        createdAt: serverTimestamp(),
        startedAt: null,
        endedAt: null,
        duration: "",
        language: language
    };

    console.log(`[Firebase] Creating classroom document for code: ${code}, subject: ${subject}`);
    await setDoc(classroomRef, data);
    updateConnectionStatus("Connected");
    return code;
}


export async function startClassroomInFirebase(classCode) {
    if (!db) await initializeFirebase();
    if (!db) return;

    const code = classCode.trim().toUpperCase();
    const classroomRef = doc(db, "classrooms", code);

    console.log(`[Firebase] Starting classroom session: ${code}`);
    await updateDoc(classroomRef, {
        status: "active",
        teacherStatus: "teaching",
        startedAt: serverTimestamp()
    });
}


export async function joinClassroomInFirebase(classCode, studentName = "Student") {
    if (!db) await initializeFirebase();
    if (!db) return { success: false, reason: "Network Error" };

    const code = classCode.trim().toUpperCase();
    const classroomRef = doc(db, "classrooms", code);

    try {
        updateConnectionStatus("Connecting...");
        const docSnap = await getDoc(classroomRef);

        if (!docSnap.exists()) {
            console.warn(`[Firebase] Classroom code ${code} not found.`);
            updateConnectionStatus("Classroom Not Found");
            return { success: false, reason: "Classroom Not Found" };
        }

        const data = docSnap.data();
        if (data.status === "ended" || data.classStatus === "ended" || data.status === "finished") {
            console.warn(`[Firebase] Classroom ${code} has already ended.`);
            updateConnectionStatus("Classroom Ended");
            return { success: false, reason: "This classroom has already ended. Please ask your teacher for a new classroom code." };
        }

        const studentId = getStudentId();
        const studentRef = doc(db, "classrooms", code, "students", studentId);

        
        await setDoc(studentRef, {
            studentId: studentId,
            studentName: studentName || "Student",
            joinedAt: serverTimestamp(),
            deviceType: "web",
            lastGesture: "None",
            lastSeen: serverTimestamp()
        });

        
        const currentCount = data.studentsConnected || 0;
        await updateDoc(classroomRef, {
            studentsConnected: currentCount + 1
        });

        updateConnectionStatus("Connected");
        console.log(`[Firebase] Successfully joined classroom ${code} as student ${studentName} (${studentId})`);

        return { success: true, classroom: data, studentId, studentName };
    } catch (error) {
        console.error("[Firebase Join Classroom Error]:", error);
        updateConnectionStatus("Network Error");
        return { success: false, reason: "Network Error" };
    }
}


export async function leaveClassroomInFirebase(classCode) {
    if (!db || !classCode) return;
    const code = classCode.trim().toUpperCase();
    const studentId = getStudentId();

    try {
        const studentRef = doc(db, "classrooms", code, "students", studentId);
        await deleteDoc(studentRef);

        const classroomRef = doc(db, "classrooms", code);
        const docSnap = await getDoc(classroomRef);
        if (docSnap.exists()) {
            const data = docSnap.data();
            const newCount = Math.max(0, (data.studentsConnected || 1) - 1);
            await updateDoc(classroomRef, {
                studentsConnected: newCount
            });
        }
    } catch (e) {
        console.error("[Firebase Leave Classroom Error]:", e);
    }
}


export function listenToTeacherClassroom(classCode, callback) {
    if (!db || !classCode) return null;
    const code = classCode.trim().toUpperCase();

    
    if (teacherUnsubscribeDoc) teacherUnsubscribeDoc();
    if (teacherUnsubscribeStudents) teacherUnsubscribeStudents();

    const classroomRef = doc(db, "classrooms", code);
    teacherUnsubscribeDoc = onSnapshot(classroomRef, (snapshot) => {
        if (snapshot.exists()) {
            const data = snapshot.data();
            if (typeof callback === 'function') {
                callback(data);
            }
        }
    }, (err) => {
        console.error("[Firebase Teacher Listener Error]:", err);
        updateConnectionStatus("Network Error");
    });

    
    const studentsCollRef = collection(db, "classrooms", code, "students");
    teacherUnsubscribeStudents = onSnapshot(studentsCollRef, (snapshot) => {
        const studentCount = snapshot.size;
        const studentsList = [];
        snapshot.forEach(docSnap => {
            studentsList.push({ id: docSnap.id, ...docSnap.data() });
        });
        window.connectedStudentsList = studentsList;

        
        const teacherCountEl = document.getElementById("teacher-students-count");
        if (teacherCountEl) {
            teacherCountEl.textContent = String(studentCount);
        }
        const teacherCardCountEl = document.getElementById("teacher-card-students-count");
        if (teacherCardCountEl) {
            teacherCardCountEl.textContent = String(studentCount);
        }

        
        const listEl = document.getElementById("teacher-students-list");
        if (listEl) {
            if (studentsList.length === 0) {
                listEl.innerHTML = `<span class="text-xs text-gray-400 dark:text-gray-500 italic">No students connected yet</span>`;
            } else {
                listEl.innerHTML = studentsList.map(st => {
                    const name = st.studentName || 'Student';
                    return `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-green-50 dark:bg-green-900/40 text-accent dark:text-green-300 border border-green-200 dark:border-green-800">
                        <span class="w-1.5 h-1.5 rounded-full bg-accent animate-pulse"></span> ${name}
                    </span>`;
                }).join(" ");
            }
        }
    });

    return teacherUnsubscribeDoc;
}


export function listenToStudentClassroom(classCode, callback) {
    if (!db || !classCode) return null;
    const code = classCode.trim().toUpperCase();

    if (studentUnsubscribeDoc) studentUnsubscribeDoc();

    const classroomRef = doc(db, "classrooms", code);
    studentUnsubscribeDoc = onSnapshot(classroomRef, (snapshot) => {
        if (snapshot.exists()) {
            const data = snapshot.data();
            console.log("[Firebase Student Snapshot Received]:", data.status);
            if (typeof callback === 'function') {
                callback(data);
            }
        } else {
            console.warn(`[Firebase Student] Classroom doc ${code} deleted or lost.`);
            updateConnectionStatus("Disconnected");
        }
    }, (err) => {
        console.error("[Firebase Student Listener Error]:", err);
        updateConnectionStatus("Network Error");
    });

    return studentUnsubscribeDoc;
}


export async function updateTeacherStatusInFirebase(classCode, status) {
    if (!db || !classCode) return;
    const code = classCode.trim().toUpperCase();
    const classroomRef = doc(db, "classrooms", code);

    try {
        await updateDoc(classroomRef, {
            teacherStatus: status,
            teacherConnected: status !== "stopped"
        });
    } catch (e) {
        console.error("[Firebase Update Teacher Status Error]:", e);
    }
}


export async function endClassroomInFirebase(classCode, durationStr) {
    if (!db || !classCode) return;
    const code = classCode.trim().toUpperCase();
    const classroomRef = doc(db, "classrooms", code);

    console.log(`[Firebase] Ending classroom session: ${code}, Duration: ${durationStr}`);
    try {
        await updateDoc(classroomRef, {
            status: "ended",
            classStatus: "ended",
            teacherStatus: "stopped",
            endedAt: serverTimestamp(),
            duration: durationStr || "Lesson Completed"
        });
    } catch (e) {
        console.error("[Firebase End Classroom Error]:", e);
    }
}


export async function deleteClassroomFromFirebase(classCode) {
    if (!db || !classCode) return;
    const code = classCode.trim().toUpperCase();
    try {
        const studentsCollRef = collection(db, "classrooms", code, "students");
        const studentsSnap = await getDocs(studentsCollRef);
        const deletePromises = [];
        studentsSnap.forEach(docSnap => {
            deletePromises.push(deleteDoc(docSnap.ref));
        });
        await Promise.all(deletePromises);

        const classroomRef = doc(db, "classrooms", code);
        await deleteDoc(classroomRef);
        console.log(`[Firebase] Deleted classroom document ${code} and student presence documents.`);
    } catch (e) {
        console.error("[Firebase Delete Classroom Error]:", e);
    }
}


export async function publishTranscript(classCode, transcriptText) {
    if (!db || !classCode) return;
    const code = classCode.trim().toUpperCase();
    const classroomRef = doc(db, "classrooms", code);

    try {
        await updateDoc(classroomRef, {
            liveTranscript: transcriptText || "",
            lessonTranscript: transcriptText || "",
            lastUpdated: serverTimestamp()
        });
        console.log(`[Firebase] Published final transcript to Firestore (${code}):`, (transcriptText || "").substring(0, 30) + "...");
    } catch (e) {
        console.error("[Firebase Publish Transcript Error]:", e);
        updateConnectionStatus("Reconnecting...");
    }
}


export function listenLiveTranscript(classCode, callback) {
    if (!db || !classCode) return null;
    const code = classCode.trim().toUpperCase();
    const classroomRef = doc(db, "classrooms", code);

    return onSnapshot(classroomRef, (snapshot) => {
        if (snapshot.exists()) {
            const data = snapshot.data();
            const text = data.liveTranscript !== undefined ? data.liveTranscript : (data.lessonTranscript || "");
            if (typeof callback === 'function') {
                callback(text);
            }
        }
    }, (err) => {
        console.error("[Firebase Transcript Listener Error]:", err);
        updateConnectionStatus("Reconnecting...");
    });
}


export async function clearLiveTranscript(classCode) {
    if (!db || !classCode) return;
    const code = classCode.trim().toUpperCase();
    const classroomRef = doc(db, "classrooms", code);

    try {
        await updateDoc(classroomRef, {
            liveTranscript: "",
            lessonTranscript: "",
            lastUpdated: serverTimestamp()
        });
        console.log(`[Firebase] Cleared live transcript for classroom: ${code}`);
    } catch (e) {
        console.error("[Firebase Clear Transcript Error]:", e);
    }
}


export async function publishGesture(classCode, gestureName, confidence = 100) {
    if (!db || !classCode) return;
    const code = classCode.trim().toUpperCase();
    const studentId = getStudentId();
    const studentName = window.studentName || localStorage.getItem("signbridge_student_name") || "Student";

    try {
        const gesturesCollRef = collection(db, "classrooms", code, "gestures");
        await addDoc(gesturesCollRef, {
            studentId: studentId,
            studentName: studentName,
            gesture: gestureName,
            confidence: confidence,
            timestamp: serverTimestamp(),
            createdTime: Date.now()
        });
        console.log(`[Firebase] Published student gesture event (${code}): ${gestureName} by ${studentName} (${studentId})`);
    } catch (e) {
        console.error("[Firebase Publish Gesture Error]:", e);
    }
}


let teacherUnsubscribeGestures = null;
let seenGestureDocIds = new Set();

export function listenStudentGestures(classCode, callback) {
    if (!db || !classCode) return null;
    const code = classCode.trim().toUpperCase();

    if (teacherUnsubscribeGestures) {
        teacherUnsubscribeGestures();
        teacherUnsubscribeGestures = null;
    }
    seenGestureDocIds.clear();

    const listenerStartTime = Date.now() - 3000;
    const gesturesCollRef = collection(db, "classrooms", code, "gestures");

    teacherUnsubscribeGestures = onSnapshot(gesturesCollRef, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
            if (change.type === "added") {
                const docId = change.doc.id;
                if (!seenGestureDocIds.has(docId)) {
                    seenGestureDocIds.add(docId);
                    const data = change.doc.data();
                    
                    if (data.createdTime && data.createdTime < listenerStartTime) return;
                    console.log("[Firebase Realtime Student Gesture Received]:", data);
                    if (typeof callback === "function") {
                        callback(data);
                    }
                }
            }
        });
    }, (err) => {
        console.error("[Firebase Student Gestures Listener Error]:", err);
    });

    return teacherUnsubscribeGestures;
}


export async function sendGestureNotification(classCode, gestureName, confidence = 100) {
    return publishGesture(classCode, gestureName, confidence);
}


export function listenForStudentNotifications(classCode, callback) {
    return listenStudentGestures(classCode, callback);
}


export function cleanupFirebaseListeners() {
    if (teacherUnsubscribeDoc) { teacherUnsubscribeDoc(); teacherUnsubscribeDoc = null; }
    if (teacherUnsubscribeStudents) { teacherUnsubscribeStudents(); teacherUnsubscribeStudents = null; }
    if (studentUnsubscribeDoc) { studentUnsubscribeDoc(); studentUnsubscribeDoc = null; }
    if (teacherUnsubscribeGestures) { teacherUnsubscribeGestures(); teacherUnsubscribeGestures = null; }
}


window.firebaseService = {
    initializeFirebase,
    createClassroomInFirebase,
    startClassroomInFirebase,
    joinClassroomInFirebase,
    leaveClassroomInFirebase,
    listenToTeacherClassroom,
    listenToStudentClassroom,
    updateTeacherStatusInFirebase,
    endClassroomInFirebase,
    deleteClassroomFromFirebase,
    publishTranscript,
    listenLiveTranscript,
    clearLiveTranscript,
    publishGesture,
    listenStudentGestures,
    sendGestureNotification,
    listenForStudentNotifications,
    cleanupFirebaseListeners,
    updateConnectionStatus
};


initializeFirebase().catch(err => console.error("Auto Firebase Init Error:", err));




