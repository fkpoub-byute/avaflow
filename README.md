<div align="center">

<img src="docs/media/icon.png" alt="Ava Flow Icon" width="84" />

# Ava Flow · آوا فلو

**The expressive Dynamic Island Speech-to-Text companion for Windows 10/11**  
**دستیار صوتی و داینامیک آیلندِ هوشمند تبدیل گفتار به متن برای ویندوز ۱۰ و ۱۱**

<p>
  <a href="https://github.com/fkpoub-byute/avaflow/releases/latest">
    <img src="https://img.shields.io/badge/Download-AvaFlow--Setup.exe-34d399?style=for-the-badge&logo=windows&logoColor=0b0d12" alt="Download Windows Installer" />
  </a>
  <img src="https://img.shields.io/badge/Version-v2.2.0-38bdf8?style=for-the-badge" alt="Version" />
  <img src="https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011%20(x64)-0ea5e9?style=for-the-badge&logo=windows11&logoColor=white" alt="Windows x64" />
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-Proprietary%20(Free%20to%20Use)-a78bfa?style=for-the-badge" alt="Proprietary License" />
  </a>
</p>

<p>
  <a href="#-english"><strong>English</strong></a>
  &nbsp;·&nbsp;
  <a href="#-فارسی"><strong>فارسی (Persian)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/fkpoub-byute/avaflow/releases/latest"><strong>Releases / دانلود نصاب</strong></a>
  &nbsp;·&nbsp;
  <a href="mailto:ali.1600.ashrafi@gmail.com"><strong>Support / پشتیبانی</strong></a>
</p>

<img src="docs/media/hero-banner.jpg" alt="Ava Flow Dynamic Island Hero Banner" width="100%" />

</div>

<p align="center">
  <img src="docs/media/wave-divider.svg" alt="" width="100%" />
</p>

---

## Live Interactive Preview · پیش‌نمایش زنده

<div align="center">
  <img src="docs/media/avaflow-emotions.gif" alt="Ava Flow LED Dot-Matrix Moods & Full-Screen Eye Tracking" width="92%" />
  <p><sub>Expressive 27×11 LED dot-matrix face with full-screen cursor gaze, live music beat reaction, VPN shield & 16+ moods</sub></p>
</div>

<div align="center">
  <img src="docs/media/avaflow-inject.gif" alt="Ava Flow Voice to Instant Text Injection Demo" width="92%" />
  <p><sub>Press <code>Ctrl + Space</code>, speak naturally in Persian or English, and inject text directly into Chrome, Word, Notepad, Terminal & more</sub></p>
</div>

<p align="center">
  <img src="docs/media/wave-divider.svg" alt="" width="100%" />
</p>

---

<a id="-english"></a>

## English

**Ava Flow** is a lightweight, native-feeling **Dynamic Island Speech-to-Text** widget for Windows. It floats effortlessly at the top of your screen inside a compact, real clickable & touchable capsule — never blocking your browser, games, or desktop — and transcribes **Persian** and **English** speech straight into whatever app you are using.

<div align="center">
  <img src="docs/media/workflow-art.jpg" alt="Ava Flow Voice-to-Text Workflow" width="90%" />
</div>

### Highlights

| Feature | Description |
| :--- | :--- |
| **Dynamic Island UX** | Compact floating capsule with **16+ animated LED moods**, seasonal themes, Jalali calendar sync, and **native full-screen eye tracking** across your entire display. |
| **Touch & Click Native** | Dynamically sized real window bounds ensure instant mouse & touchscreen response with zero click-through glitches or screen lockouts. |
| **Direct Text Injection** | Win32 `SendInput` + focus restoration + clipboard backup/restore pastes text directly into **Chrome URL bar, Word, Notepad, Telegram, VS Code, Windows Terminal** (`Ctrl+Shift+V`), with one-click fallback Copy. |
| **Ultra-Light Performance** | Zero periodic PowerShell spawns, cached in-memory settings, batched LED canvas rendering, and optional **Eco Mode** for minimal CPU & RAM footprint. |
| **Flexible STT Engines** | Works with **Cloud STT**, **100% Offline Local Whisper** (`whisper.cpp` downloader with resume & SHA-256 check), or **any Custom OpenAI-compatible API**. |
| **Security First** | API keys encrypted via **Windows DPAPI (`safeStorage`)**, sandboxed Electron renderer, strict audio-only upload validation, and closed-source licensing. |
| **System-Aware Intelligence** | Auto-reacts to playing **Music**, **VPN connections**, **Online/Offline status**, fullscreen games/apps exclusion list, and customizable global hotkeys. |

### Download & Install (Windows)

1. Go to [**Latest Releases**](https://github.com/fkpoub-byute/avaflow/releases/latest).
2. Download **`AvaFlow-Setup.exe`** (single installer file — no extra folders or archives needed).
3. Run the installer and press **`Ctrl + Space`** from any app to start dictating!

> **Tip for Chrome URL Bar:** Press `Ctrl + Space` while your cursor is inside the address bar so focus never leaves Chrome before injection.

### Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + Space` | Start / Stop global voice recording (customizable) |
| `Ctrl + K` | Open quick Command Palette |
| `Esc` | Cancel recording / close expanded panel |

### License (Closed Source — Free for End Users)

Ava Flow is **proprietary software** (**All Rights Reserved**). Users may freely download and run `AvaFlow-Setup.exe`, while source code, branding, and redistribution rights remain exclusively with **Ali Ashrafi / Ava Flow**. See [`LICENSE`](./LICENSE) for full terms.

<p align="center">
  <img src="docs/media/wave-divider.svg" alt="" width="100%" />
</p>

---

<div dir="rtl">

<a id="-فارسی"></a>

## فارسی (Persian)

**آوا فلو (Ava Flow)** یک **داینامیک آیلند هوشمند، بسیار سبک و زیبا برای تبدیل گفتار به متن (Speech-to-Text)** در ویندوز ۱۰ و ۱۱ است. این نرم‌افزار به‌صورت یک کپسول ظریف و واقعی در بالای صفحه‌نمایش قرار می‌گیرد، با کلیک و تاچ بدون هیچ‌گونه گیر یا مسدود کردن صفحه کار می‌کند و صدای **فارسی و انگلیسی** شما را مستقیماً به متن تبدیل و داخل برنامه‌ی فعال تزریق می‌نماید.

### ویژگی‌های کلیدی

| ویژگی | توضیحات |
| :--- | :--- |
| **داینامیک آیلند زنده و بامزه** | چهره‌ی LED نقطه‌ای با بیش از **۱۶ حالت انیمیشنی**، تم‌های فصلی هماهنگ با تقویم شمسی و **دنبال کردن نرمِ ماوس در تمام صفحه‌نمایش**. |
| **کلیک و لمس (Touch) کاملاً واقعی** | پنجره‌ی دقیقاً هم‌اندازه‌ی کپسول باعث می‌شود هیچ نقطه‌ای از دسکتاپ، مرورگر یا بازی قفل نشود و لمس و کلیک با اولین اشاره عمل کند. |
| **تزریق مستقیم متن در ویندوز** | تایپ/تزریق مستقیم متن داخل **نوار آدرس کروم، Word، Notepad، تلگرام، VS Code و ترمینال ویندوز** با حفظ کلیپ‌بورد قبلی و دکمه‌ی کپی مطمئن. |
| **فوق‌العاده سبک و کم‌مصرف** | بدون پردازش‌های سنگین پس‌زمینه، رندر بهینه، حافظه‌ی کش برای تنظیمات و **حالت کم‌مصرف (Eco Mode)** برای حداقل استفاده از CPU و RAM. |
| **پشتیبانی از موتورهای متنوع** | کارکرد با **سرویس ابری**، **مدل‌های کاملاً آفلاین Whisper** (همراه با قابلیت ادامه دانلود و بررسی سلامت فایل) یا **هر API دلخواه**. |
| **امنیت و حریم خصوصی** | رمزنگاری کلیدهای API با **Windows DPAPI**، محدودیت فرمت و حجم فایل‌های صوتی، و امکان اجرای ۱۰۰٪ آفلاین روی سیستم خودتان. |
| **واکنش هوشمند به سیستم** | تشخیص و انیمیشن زنده هنگام **پخش موسیقی**، اتصال **VPN**، **قطع/وصل اینترنت** و مخفی‌سازی هوشمند در بازی‌ها و برنامه‌های تمام‌صفحه. |

### دانلود و نصب روی ویندوز

۱. به بخش [**آخرین نسخه (Releases)**](https://github.com/fkpoub-byute/avaflow/releases/latest) بروید.  
۲. فقط فایل **`AvaFlow-Setup.exe`** را دانلود کنید (نیازی به استخراج پوشه یا فایل ZIP نیست).  
۳. نصاب را اجرا کنید و از داخل هر برنامه‌ای کلید میانبر **`Ctrl + Space`** را بزنید تا ضبط و تبدیل صوت به متن شروع شود!

> **نکته برای تزریق در نوار آدرس مرورگر (Chrome):** کافی‌ست نشانگر ماوس در نوار آدرس باشد و مستقیم کلید میانبر `Ctrl + Space` را بزنید تا فوکوس از مرورگر خارج نشود.

### کلیدهای میانبر

| کلید میانبر | عملکرد |
| :--- | :--- |
| `Ctrl + Space` | شروع و توقف ضبط سراسری در کل ویندوز (قابل تغییر) |
| `Ctrl + K` | باز کردن منوی جستجوی سریع فرمان‌ها |
| `Esc` | لغو ضبط یا بستن پنل بازشده |

### مجوز استفاده (لایسنس)

**آوا فلو نرم‌افزاری اختصاصی (Proprietary — All Rights Reserved) است.** دانلود و استفاده‌ی رایگان از فایل نصبی رسمی (`AvaFlow-Setup.exe`) برای کاربران آزاد است، اما کد منبع، طراحی و حقوق بازنشر به‌طور انحصاری متعلق به **علی اشرفی / آوا فلو** می‌باشد. جزئیات کامل در فایل [`LICENSE`](./LICENSE) قرار دارد.

### پشتیبانی و ارتباط

- ایمیل پشتیبانی: [`ali.1600.ashrafi@gmail.com`](mailto:ali.1600.ashrafi@gmail.com)
- دانلود آخرین نسخه: [`github.com/fkpoub-byute/avaflow/releases/latest`](https://github.com/fkpoub-byute/avaflow/releases/latest)

</div>

---

<div align="center">
  <sub>Made with care for Persian &amp; English voice workflows · © 2026 Ava Flow (Ali Ashrafi)</sub>
</div>
