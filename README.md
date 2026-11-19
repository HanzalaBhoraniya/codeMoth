# 🚀 APNA COLLEGE ELITE // DEV OS v3.0

> **The Ultimate Next-Generation Darkmode Learning Station for Elite Software Engineers**  
> Modernized recreation of `https://apnacollege-phi.vercel.app/` engineered with cyberpunk developer aesthetics, zero-latency streaming architecture, and an elite cinematic media player.

---

## ⚡ Live Preview
- **Local Dev / Preview Server**: `http://localhost:5174/`
- **Default Dark Mode**: 100% OLED & Cyber Dark by Default
- **Total Batches Available**: 64 Production Batches
- **Total Lectures Indexed**: 36,161+ Full Video & PDF Lectures

---

## 💎 Elite Features

### 1. 🎬 Next-Level Cinematic Media Player
- **Dynamic Ambient Ambilight Glow**: Hidden real-time canvas sampler casting responsive cinematic ambient backlight onto the background, matching video color tones.
- **Glassmorphic Cyber Controls**: Auto-hides on idle with buttery smooth transitions.
- **Scrubber Bar with Buffer & Hover Preview**: Real-time buffer indicator, glowing scrubber thumb, hover timestamp tooltip (`MM:SS`).
- **Persistent Playback Speed Controller**:
  - Quick preset pills: `0.5x`, `0.75x`, `1x`, `1.25x`, `1.5x`, `1.75x`, `2x`, `2.5x`, `3x`.
  - Precision stepper (`-0.1x` / `+0.1x`) + floating speed HUD toast with audio feedback.
- **Web Audio 200% Gain Booster**: Built-in Web Audio API gain amplifier (`100%`, `130%`, `160%`, `200%`) to boost quiet instructor microphones.
- **Viewport Stage Modes**:
  - **Theater Mode (`T`)**: Cinematic full-width stage.
  - **Picture-in-Picture (`P`)**: Native Web PiP toggle.
  - **Custom Fullscreen (`F`)**.
  - **Aspect Ratio Switcher**: `16:9`, `21:9 Ultrawide`, `Fit`.
- **Auto-Play Next Lecture with 5s Countdown & Cancel**: Zero friction continuous learning.
- **Stream Diagnostics & Geek Stats (`Sliders Icon`)**: Resolution, CDN protocol, audio gain multiplier, frame drops, buffer health.

### 2. 💻 Integrated Developer Ecosystem
- **Dual-Pane Split View**:
  - **Cinema Stage**: 100% video immersion.
  - **Video + Live Code Playground**: Multi-language editor (C++, Java, JavaScript, Python) with DSA boilerplates and in-browser simulated runner!
  - **Video + Timestamped Notes**: Write notes synced with the exact video timestamp. Click timestamp to jump video directly there. Export notes as `.md`.
  - **Video + PDF Viewer**: Side-by-side split view for lecture slides and notes.
- **Curriculum Accordion with Active Equalizer**:
  - Search lessons inside the batch with live debounced filter.
  - Checkboxes to track lesson completion (persisted in `localStorage`).
  - Animated live audio equalizer next to the currently playing lecture.

### 3. 🌐 Global Command Palette (`Ctrl+K` / `⌘K`)
- Raycast & Linear style command bar accessible from anywhere in the app.
- Instant fuzzy search across **64 batches** and **36,161+ lectures**.
- Keyboard arrow navigation (`↑`, `↓`, `Enter`, `Esc`).
- Quick actions: Switch themes, toggle Web Audio SFX, resume last lecture.

### 4. 🎨 4 Elite Dark Themes
- **Obsidian Void (Default)**: Pure `#07090e` OLED black with laser blue & cyan highlights.
- **Cyber Amber**: Apna College signature amber neon (`#f59e0b`) & electric orange.
- **Terminal Matrix**: Hacker phosphor green (`#10b981`) terminal vibe.
- **Synthwave Neon**: Violet & magenta synthwave aesthetic.

### 5. 🚀 Zero-Friction Authentication & Session Memory
- **1-Click Instant Guest / Developer Pass**: Instant bypass with zero login barrier.
- Also supports classic credentials (`test:demo`, `tuffybhai:@tuffybhai`).
- Interactive harmonic chime synthesized with Web Audio API.

---

## ⌨️ Video Player Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| <kbd>Space</kbd> / <kbd>K</kbd> | Play / Pause |
| <kbd>←</kbd> / <kbd>→</kbd> | Seek -5s / +5s |
| <kbd>J</kbd> / <kbd>L</kbd> | Seek -10s / +10s |
| <kbd>↑</kbd> / <kbd>↓</kbd> | Volume +10% / -10% |
| <kbd>[</kbd> / <kbd>]</kbd> | Speed -0.25x / +0.25x |
| <kbd>F</kbd> | Toggle Fullscreen |
| <kbd>T</kbd> | Toggle Theater Mode |
| <kbd>P</kbd> | Picture-in-Picture |
| <kbd>M</kbd> | Mute / Unmute |
| <kbd>N</kbd> / <kbd>P</kbd> | Next / Previous Lesson |
| <kbd>0</kbd> – <kbd>9</kbd> | Seek to 0% – 90% |
| <kbd>Ctrl+K</kbd> | Universal Command Palette |
| <kbd>?</kbd> | Keyboard Shortcuts Sheet |

---

## 🛠️ Tech Stack
- **Frontend Core**: React 19, Vite 8, Modern ES Modules
- **Audio Synthesizer**: Web Audio API (OscillatorNode, GainNode, AudioContext)
- **Styling**: Cybernetic Glassmorphic CSS with CSS variables & backdrop filters
- **Typography**: Plus Jakarta Sans, JetBrains Mono, Fira Code
- **Icons**: Handcrafted native SVG icon set
- **Data Engine**: Modular JSON architecture (`courses-meta.json` + 64 batch streams)

---

## 🚀 Running Locally
```bash
cd client
npm run dev
# Or preview the production build:
npm run preview
```
Visit `http://localhost:5174/` or `http://localhost:5173/` in your browser.
