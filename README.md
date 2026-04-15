# meeting-coder

Windows-first desktop tool for recording meetings, generating transcripts, and producing developer-friendly notes and coding specs from the captured content.

## Overview

`meeting-coder` is designed for product, engineering, and implementation conversations where spoken discussion needs to turn into actionable development output.

The app can:

- capture microphone audio
- capture Windows system output audio
- save each recording session as local files
- generate a transcript from recorded audio
- generate a readable meeting summary
- generate a `vibecoding_spec.md` handoff document for coding agents

The product is local-first:

- sessions are stored on disk
- there is no database requirement for v1
- local transcription is supported via `faster-whisper`
- local summary/spec generation is supported via `Ollama`

## Main Features

### 1. Floating desktop recorder

- frameless desktop window
- custom draggable title bar
- quick access to start / stop recording
- compact engineer-focused UI

### 2. Audio capture modes

The app supports these recording modes:

- microphone only
- system audio only
- microphone + system audio

On Windows, system audio capture uses loopback capture so the app can record:

- meeting participants speaking through the speakers
- videos, demos, and audio playback
- calls or voice content played by the computer

### 3. Session-based local storage

Every recording session is stored under a local session directory with a stable file protocol:

```text
session-folder/
  metadata.json
  raw_audio/
    mic.wav
    system.wav
    mixed.wav
  transcript/
    transcript_raw.json
    transcript_readable.md
  summary/
    summary.md
    vibecoding_spec.md
```

### 4. Local transcription

The default transcription path is local:

- provider: `local-whisper`
- model: fixed to `medium`

This means the app does not require a cloud transcription API for the default workflow.

### 5. Local summary and spec generation

The default summary path is also local:

- provider: `ollama`
- summary model configurable in settings

The app generates two downstream artifacts:

- `summary.md`
- `vibecoding_spec.md`

### 6. Session review workflow

The app includes:

- Home page for live operation
- History page for reviewing previous sessions
- Session detail view for checking artifacts and metadata
- Settings page for configuring output, providers, devices, and local environment status

## Tech Stack

### Desktop / UI

- Electron
- React
- TypeScript
- Tailwind CSS

### Build / Packaging

- electron-vite
- electron-builder

### Local AI / Speech

- Python
- faster-whisper
- Ollama

## Current Workflow

Typical flow:

1. Open the desktop app
2. Choose an audio capture mode
3. Start recording
4. Stop recording
5. Save session audio locally
6. Generate transcript
7. Generate summary and coding spec

## Project Structure

```text
src/
  main/        Electron lifecycle, window creation, IPC handlers
  preload/     Safe typed bridge exposed to renderer
  renderer/    React UI layer
  services/    Business logic and local providers
  shared/      Shared types, constants, IPC contracts
  utils/       File/date/logger helpers
scripts/
  local_whisper_transcribe.py
```

## Requirements

## Runtime requirements

### Required

- Windows
- Node.js 20+ recommended
- npm

### Required for local transcription

The packaged app does **not** automatically install or configure Python / `faster-whisper` for the user.

To use local transcription, the machine must already have:

- Python 3.10+ installed
- `faster-whisper` installed in that Python environment

Example:

```powershell
py --version
py -m pip install --upgrade pip
py -m pip install faster-whisper
```

### Required for local summary/spec generation

The packaged app does **not** automatically install or start Ollama for the user.

To use local summary/spec generation, the machine must already have:

- Ollama installed
- Ollama running locally
- the selected model pulled locally

Example:

```powershell
ollama pull qwen3.5:9b
```

If Ollama is not installed or the model has not been pulled, summary/spec generation will fail.

## Development Setup

```powershell
npm install
npm run dev
```

## Build

```powershell
npm run build
```

## Package for Windows

### Directory build

Produces an unpacked app directory:

```powershell
npm run dist:dir
```

Output:

```text
release/win-unpacked/
```

### Installer build

Produces a Windows installer:

```powershell
npm run dist
```

Output example:

```text
release/meeting-coder Setup 0.1.0.exe
```

The NSIS installer is configured to:

- allow installation directory selection
- create a desktop shortcut
- create a Start Menu shortcut

## Notes on Packaging

The app itself can be packaged successfully, but local AI dependencies are still external runtime prerequisites:

- Python is not bundled
- `faster-whisper` is not bundled
- Ollama is not bundled
- Ollama models are not bundled

So for end users, installation of the desktop app alone is **not sufficient** to guarantee full local transcription and summary functionality.

If those dependencies are missing, the UI will surface environment/readiness issues or generation failures.

## UI Notes

The app currently focuses on:

- compact desktop utility layout
- dark engineering-tool visual language
- session-first workflow
- fast access to recorder actions

## Future Improvement Areas

- stronger UI polish and visual hierarchy
- richer session review UX
- better silent-audio handling
- more packaging polish, including custom installer/app icons
- improved local dependency onboarding

## License

MIT
