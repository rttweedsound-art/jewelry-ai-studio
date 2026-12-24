# Atelier Gem — Jewelry AI Photo Studio

เว็บแอปสตูดิโอถ่ายภาพเครื่องประดับด้วย AI (ได้รับแรงบันดาลใจจาก Jewelry AI: Photo Editor) ใช้งานได้ทันทีในเบราว์เซอร์แบบ **Instant Studio (ไม่ต้องใช้ API Key)** และรองรับการเชื่อมต่อ **Google Gemini / OpenAI Image API** เพิ่มเติมในภายหลัง

A responsive, bilingual (Thai / English) luxury fine-jewelry photo studio web app. Works out-of-the-box locally in your browser with zero API keys required, while supporting optional BYOK integration for Gemini (`gemini-2.5-flash-image`) and OpenAI (`gpt-image-1`).

---

## ฟีเจอร์หลัก / Key Features

- **ลองใส่บนโมเดล AI (On-Model Virtual Try-On):** เลือกโมเดลผู้หญิง/ผู้ชาย และตำแหน่งสวมใส่ 4 จุด (หู, คอ, มือ, ข้อมือ) พร้อมโหมด **Through-the-Lobe Hoop** (ร้อยต่างหูห่วงผ่านติ่งหู) และ **Skin Wrap Blend** (เนียนขอบแหวนและกำไลแนบผิว)
- **เปลี่ยนพื้นหลังสตูดิโอ 5 แบบ (Luxury Studio Backdrops):** Studio White, Elegant Black, Marble, Skin Tones และ Nature พร้อมเงาตกกระทบ เงาใต้ชิ้นงาน และเงาสะท้อนพื้น
- **ตัดพื้นหลังอัตโนมัติ + ยางลบคลิกพื้นหลัง (Smart Cutout & Magic Eraser):** ใช้อัลกอริทึม border-seeded BFS และ low-gradient inner-hole detection เพื่อตัดพื้นหลังและช่องว่างในห่วง/แหวนโดยไม่ทำลายประกายเพชรสีขาว
- **ส่งออกภาพ 5 ขนาด (Social & Hi-Res Export):** IG Post (`1:1`), IG Story (`9:16`), Facebook (`4:5`), Web Banner (`16:9`) และ Hi-Res Catalog 2K (`2048×2048`) รองรับ PNG, JPG, Copy Image และสไลเดอร์เทียบ **Before / After**
- **แกลเลอรี & โฟลเดอร์ในเครื่อง (Local Gallery & Folders):** เก็บภาพไว้ใน IndexedDB ของเบราว์เซอร์ (ไม่ต้องล็อกอิน) สร้าง/เปลี่ยนชื่อ/ลบโฟลเดอร์ ตั้งรายการโปรด เปิดดูเต็มจอ (Lightbox) และเลือกจัดการแบบกลุ่ม (Bulk Select)
- **ระบบเครดิตจำลอง (Sandbox Credits & Plans):** เริ่มต้นด้วย 25 เครดิตทดลอง พร้อมปุ่มเติม +10 ฟรี แพ็กเกจตัวอย่าง และประวัติการใช้งาน
- **สองภาษา (TH / EN) + พร้อมต่อ AI API:** สลับ UI ไทย/อังกฤษได้ทันที พร้อมหน้าตั้งค่า **AI Engine** (Instant Local, Gemini BYOK, OpenAI BYOK) และตัวอย่าง Prompt อัตโนมัติ

---

## เริ่มต้นใช้งาน / Getting Started

```bash
npm install
npm run dev
```

สร้างไฟล์สำหรับ Production:

```bash
npm run build
npm run preview
```

> **หมายเหตุ (AI Proxy Note):** โหมด Gemini / OpenAI BYOK ในโปรเจกต์นี้เรียกผ่าน Vite dev middleware `/api/ai-generate` ใน [`vite.config.js`](./vite.config.js) โดยไม่บันทึก API Key ลงไฟล์บนดิสก์ หากนำไป deploy แบบ static hosting จำเป็นต้องมี backend/serverless proxy สำหรับ endpoint นี้

---

## โครงสร้างโปรเจกต์ / Project Structure

```text
jewelry-ai-studio/
├── index.html                  # HTML, SEO metadata, Google Fonts & inline favicon
├── vite.config.js              # Vite config + optional /api/ai-generate proxy
├── public/assets/
│   ├── models/                 # 8 editorial model portraits (female/male × 4 placements)
│   ├── scenes/                 # 5 luxury studio backdrops
│   └── samples/                # 4 transparent 3D PBR sample jewelry PNGs
└── src/
    ├── App.jsx                 # App state, image cache, generation & IndexedDB sync
    ├── index.css               # Design tokens & base reset (Vanilla CSS)
    ├── styles/studio.css       # Full responsive atelier styling
    ├── data/presets.js         # Calibrated anchors, scenes, samples, formats & demo plans
    ├── i18n/translations.js    # Complete Thai & English dictionary
    ├── storage/db.js           # IndexedDB (creations, folders, logs) + localStorage prefs
    ├── engine/
    │   ├── cutout.js           # Smart Cutout BFS, diamond protection & Magic Eraser
    │   ├── compositor.js       # Focal cover-crop, reflections, shadows & wrap occlusion
    │   └── aiAdapter.js        # Prompt builder & BYOK API client
    └── components/
        ├── Header.jsx
        ├── StudioView.jsx
        ├── StudioStage.jsx
        ├── GalleryView.jsx
        ├── PhotoModal.jsx
        ├── CreditsView.jsx
        └── SettingsModal.jsx
```

---

## เทคโนโลยีที่ใช้ / Tech Stack

- **React 19 + Vite 8**
- **Vanilla CSS** (Cormorant Garamond, IBM Plex Sans Thai, JetBrains Mono)
- **Canvas 2D API** (Smart Cutout & Compositor)
- **IndexedDB & localStorage** (Local persistence)
- **Lucide React** (Icons)
