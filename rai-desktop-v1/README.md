# Review AI

Review AI is a professional engineering and documentation platform designed to streamline report generation, document markup, and project management workflows.

It provides tools for creating structured engineering reports, managing PDF annotation projects, and improving overall documentation efficiency.

---

## Features

### 1. GeoTech Report Generator

An advanced multi-step wizard with a rich text editor powered by Tiptap for creating professional geotechnical reports.

#### Key Capabilities

- Multi-step report generation workflow
- Rich text editing with Tiptap
- Automatic PDF report generation
- Intelligent address lookup
- Dynamic document controls
- Pagination support
- Offline-first auto-saving
- Professional report formatting

---

### 2. PDF Annotator

A dedicated module for viewing, managing, and marking up PDF annotation projects.

#### Key Capabilities

- PDF project management
- Annotation and markup tools
- Project organization
- Document review workflow support

---

## Tech Stack

### Frontend

- React (v19)
- TypeScript
- Vite

### Styling

- Tailwind CSS
- shadcn/ui (Radix UI)

### Desktop Framework

- Tauri (v2)

### Editor

- Tiptap (Rich Text Editor)

---

## Prerequisites

Before starting, make sure the following are installed:

- Node.js
- npm (comes with Node.js)

If you plan to run the desktop version, you must also install Tauri dependencies for your operating system.

---

## Tauri Setup (Desktop Version Only)

### macOS

#### 1. Install C Compiler

```bash
xcode-select --install
```

#### 2. Install Rust

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

---

### Windows

#### 1. Install Microsoft C++ Build Tools

Download and install:

- Build Tools for Visual Studio 2022

During installation, select:

- Desktop development with C++

#### 2. Install WebView2

Windows 10/11 usually includes this by default.

If not, install:

- WebView2 Runtime

#### 3. Install Rust

Download and run:

- rustup-init.exe

From:

- [https://rustup.rs/](https://rustup.rs/)

---

### Linux (Ubuntu / Debian)

#### 1. Install System Dependencies

```bash
sudo apt update

sudo apt install libwebkit2gtk-4.1-dev \
build-essential \
curl \
wget \
file \
libxdo-dev \
libssl-dev \
libayatana-appindicator3-dev \
librsvg2-dev
```

#### 2. Install Rust

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

---

## Installation

Clone the repository and install project dependencies.

```bash
cd rai-desktop-v1

npm install
```

---

## Running the Project

### Run Web Version

Start the Vite development server:

```bash
npm run dev
```

Application URL:

```text
http://localhost:5173
```

This mode is recommended for fast frontend development.

---

### Run Desktop Version

Start the Tauri desktop application:

```bash
npm run tauri dev
```

This will:

- Compile the Rust backend (if needed)
- Launch the native desktop application window

---

## Production Build

### Build Web Version

```bash
npm run build
```

Output directory:

```text
dist/
```

---

### Build Desktop Version

```bash
npm run tauri build
```

Output directory:

```text
src-tauri/target/release/bundle/
```

This generates the final native installer/executable:

- macOS → .app, .dmg
- Windows → .exe
- Linux → platform-specific packages

---

## Project Purpose

Review AI helps engineering teams and documentation professionals:

- Generate structured technical reports faster
- Maintain consistent report formatting
- Manage PDF review workflows efficiently
- Reduce repetitive manual documentation work
- Improve productivity across engineering documentation tasks

---

## Development Notes

Recommended workflow:

- Use `npm run dev` for frontend development
- Use `npm run tauri dev` for desktop application testing
- Use `npm run tauri build` for release builds

---

## License

Internal project / private repository.

Update license details if required.
