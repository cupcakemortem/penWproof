# penWproof
**A local-first Socratic writing environment that generates verifiable Proof of Writing—without AI text generation or unreliable post-hoc detectors.**

penWproof is a local-first writing environment that generates verifiable Proof of Writing without AI text generation or unreliable detectors. It pairs a clean editor with a real-time Socratic interlocutor, captures local keystroke telemetry, and seals finished drafts with a tamper-evident receipt proving both authorship effort and active reasoning.

---

## Why penWproof?

Traditional AI detectors rely on probabilistic guesses after a piece is finished, frequently flagging clear, structured human writing as machine-generated. Meanwhile, conventional AI writing tools encourage cognitive offloading by drafting prose on the user's behalf.

**penWproof** flips the model from *post-hoc surveillance* to *demonstrable process*. Instead of writing for you—or guessing whether you wrote something afterward—it records how your essay evolved in real time and challenges you to defend your reasoning as you draft.

---

## Key Features

### 1. Real-Time Socratic Interlocutor (Zero Prose Generation)
* **Active Cognitive Friction:** Powered by the Gemini API with strict system constraints, the Socratic assistant never writes, rewrites, or autocompletes sentences for you.
* **Targeted Cross-Questioning:** As your draft develops, the interlocutor probes unstated assumptions, logical leaps, weak evidence, and counterarguments—prompting you to clarify and strengthen your own thesis.
* **Dialogic Defense:** Responses to Socratic prompts are logged alongside your session, demonstrating active intellectual engagement with your material.

### 2. Cryptographic SHA-256 Proof of Writing Receipts
* **Tamper-Evident Verification:** Upon completing a draft, penWproof computes a 64-character hexadecimal **SHA-256** digest directly in the browser via the Web Crypto API (`crypto.subtle.digest`).
* **Bound Session Metadata:** The hash binds your exact final text to your session telemetry—including word count, keystroke effort, Socratic question count, and ISO completion timestamp.
* **Single-Character Integrity:** Altering even a single comma or space in the exported text invalidates the SHA-256 signature, giving educators, admissions officers, and editors verifiable proof of human authorship.

### 3. Local-First Privacy & IndexedDB Persistence
* **Client-Side Storage:** All drafts, revision histories, and session logs live locally inside your browser's **IndexedDB** (`idb-keyval`)—never stored in a third-party cloud database.
* **Instant Auto-Save & Offline Resilience:** Your writing persists automatically across refreshes and browser restarts without latency or account lock-in.

### 4. Distraction-Free Rich Text Workspace & Themes
* **TipTap Editor Engine:** Clean, responsive rich-text drafting engineered for sustained focus, word/character tracking, and smooth keyboard navigation.
* **Classic Indigo & Rose Modes:** Switch seamlessly between a crisp academic **Classic Indigo** palette and an editorial **Rose Mode** workspace.
* **One-Click Receipt & Draft Export:** Export your finished essay paired with its formatted `=== PENWPROOF AUTHORSHIP RECEIPT ===` block ready for submission or portfolio archiving.

---

## Tech Stack

* **Framework:** Next.js (App Router) & React
* **Editor:** TipTap
* **Styling & Icons:** Tailwind CSS & Lucide React
* **Local Storage:** IndexedDB via `idb-keyval`
* **Cryptography:** Native Browser Web Crypto API (`SHA-256`)
* **Socratic Engine:** Google Gemini API (server-side route handler)
* **Deployment:** Vercel

---

## Running Locally

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/cupcakemortem/penWproof.git](https://github.com/cupcakemortem/penWproof.git)
   cd penWproof
