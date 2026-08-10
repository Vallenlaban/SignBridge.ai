# 🤟 SignBridge AI — Inclusive Classroom Platform

> **Empowering Deaf & Hard-of-Hearing Students through Real-Time AI Sign Translation, Live Captions, and Automated Lesson Summaries.**

---

## 📌 Problem Statement & Community Impact

Deaf and hard-of-hearing students can face communication barriers in traditional classroom environments. Teachers may not know sign language, while students may struggle to follow fast-paced lectures and classroom interactions.

**SignBridge AI** is an inclusive classroom platform designed to bridge this communication gap through real-time speech captioning, gesture recognition, and AI-powered learning assistance.

The platform supports two-way classroom interaction:

1. **Teacher → Student**: Converts spoken lectures into real-time captions.
2. **Student → Teacher**: Uses camera-based hand gesture recognition to communicate predefined classroom gestures.
3. **After Class**: Uses AI to transform lecture transcripts into structured study summaries.

---

## ✨ Key Features

- **🎙️ Real-Time Live Speech Captioning**
  Captures classroom speech and converts it into live text using browser speech recognition.

- **🖐️ Camera Gesture Recognition**
  Uses MediaPipe Hands to detect hand gestures through the student's webcam.

- **🔊 Text-to-Speech**
  Converts recognized student gestures into audible feedback for classroom communication.

- **🤖 AI Lesson Summaries**
  Uses Groq's Llama 3.3 70B model to transform lecture transcripts into structured learning notes.

- **👨‍🏫 / 🧑‍🎓 Dual Classroom Roles**
  Provides dedicated Teacher and Student modes connected through a shared classroom code.

- **🟢 Real-Time Student Presence**
  Uses Supabase Realtime Presence to show which students are currently connected to a classroom.

- **📡 Real-Time Classroom Communication**
  Supabase Realtime Broadcast enables classroom events and communication to be synchronized across connected clients.

- **♿ Inclusive & Accessible Design**
  Responsive interface with accessible visual design, dark mode, and support for desktop and mobile devices.

---

## 🛠️ Tech Stack

- **Frontend**: HTML5, JavaScript (ES6+), Tailwind CSS, Lucide Icons
- **Computer Vision**: MediaPipe Hands
- **Speech**: Web Speech API & Web Speech Synthesis
- **Realtime Communication**: Supabase Realtime Presence & Broadcast
- **AI**: Groq API — Llama 3.3 70B
- **Build Tooling**: Vite
- **Configuration**: Environment Variables (`.env`)

---

## 🤖 AI & Technology Disclosure

SignBridge AI combines several technologies to provide an accessible classroom experience:

- **MediaPipe Hands** detects and tracks hand landmarks in real time for gesture recognition.
- **Web Speech API** provides real-time speech recognition for classroom captions.
- **Web Speech Synthesis** provides audible feedback for recognized classroom gestures.
- **Groq Llama 3.3 70B** generates structured lesson summaries from classroom transcripts.
- **Supabase Realtime Presence** tracks active students in a classroom.
- **Supabase Realtime Broadcast** synchronizes real-time classroom events between connected clients.

Local development credentials are configured through environment variables and excluded from version control.

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- A modern web browser such as Google Chrome or Microsoft Edge
- Webcam
- Microphone
- Supabase project
- Groq API key

### Installation

1. Clone the repository:

```bash
git clone https://github.com/your-username/signbridge-ai.git
cd signbridge-ai