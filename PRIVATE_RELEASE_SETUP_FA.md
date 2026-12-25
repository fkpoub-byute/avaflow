# راهنمای خصوصی کردن کدهای آوا فلو (Private Source → Public Releases)

اگر مخزن اصلی `avaflow` را روی حالت **Private** بگذارید، کدهای شما کاملاً مخفی می‌شود؛ اما هم‌زمان دیگران هم دیگر نمی‌توانند `README.md`، تصاویر و فایل نصبی (`AvaFlow-Setup.exe`) در بخش **Releases** را ببینند.

برای اینکه **کدها کاملاً خصوصی بمانند** ولی کاربران همچنان بتوانند آوا فلو را ببینند و دانلود کنند، پایپ‌لاین گیت‌هاب اکشنز طوری تنظیم شده که فقط این موارد را خودکار به یک مخزن عمومی جداگانه منتقل کند:
- فایل `README.md` (با جایگزینی خودکار لینک‌های دانلود و تصاویر به مخزن عمومی)
- فایل `LICENSE`
- پوشه `docs/media/` (بنر، آیکون و گیف‌ها)
- فایل نصبی **`AvaFlow-Setup.exe`** (و `latest.yml`) در بخش **Releases**

هیچ‌یک از کدهای منبع (مثل `src/`، `server/` و `scripts/`) به مخزن عمومی فرستاده **نمی‌شوند**.

---

## مراحل فعال‌سازی (فقط یک‌بار، کمتر از ۳ دقیقه)

### مرحله ۱: ساخت مخزن عمومی برای انتشار
1. در گیت‌هاب یک مخزن **جدید** بسازید.
2. نام پیشنهادی: **`avaflow-releases`** (یعنی `fkpoub-byute/avaflow-releases`).
3. وضعیت دسترسی آن را روی **Public** بگذارید و گزینه **Add a README file** را تیک بزنید (یا یک بار خالی بسازید و شاخه `main` داشته باشد).

### مرحله ۲: ساخت کلید دسترسی محدود (Fine-grained Token)
1. در گیت‌هاب به مسیر زیر بروید:  
   **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**
2. یک نام بگذارید (مثلاً `avaflow-public-release-sync`) و مدت اعتبار مناسب انتخاب کنید.
3. در بخش **Repository access** گزینه **Only select repositories** را بزنید و **فقط** مخزن **`avaflow-releases`** را انتخاب کنید.
4. در بخش **Permissions → Repository permissions**:
   - **Contents**: روی **Read and write** بگذارید.
   - بقیه دسترسی‌ها را دست نزنید (No access).
5. روی **Generate token** بزنید و توکن ساخته‌شده را کپی کنید.

### مرحله ۳: افزودن ۲ سکرت به مخزن اصلی (`avaflow`)
1. وارد مخزن اصلی کدها (`fkpoub-byute/avaflow`) شوید.
2. به مسیر **Settings → Secrets and variables → Actions → New repository secret** بروید.
3. این دو سکرت را اضافه کنید:
   - **`PUBLIC_RELEASE_REPO`** ← مقدار: `fkpoub-byute/avaflow-releases`
   - **`PUBLIC_RELEASE_TOKEN`** ← مقدار: توکنی که در مرحله ۲ کپی کردید

### مرحله ۴: خصوصی کردن مخزن کدها
1. در مخزن اصلی (`fkpoub-byute/avaflow`) به مسیر **Settings → General → Danger Zone** بروید.
2. روی **Change repository visibility** → **Make private** کلیک کنید.

---

## بعد از این چطور کار می‌کند؟
هر بار که تغییری روی شاخه `main` پوش کنید یا تگ نسخه جدید (مثل `v2.2.1`) بزنید:
1. گیت‌هاب اکشنز داخل مخزن **خصوصی** شما فایل `AvaFlow-Setup.exe` را می‌سازد.
2. سپس فقط `README.md`، `LICENSE`، `docs/media/` و فایل نصبی را داخل مخزن **عمومی** `avaflow-releases` به‌روزرسانی می‌کند.
3. کاربران فقط مخزن عمومی `avaflow-releases` را می‌بینند و کدهای اصلی شما ۱۰۰٪ مخفی می‌ماند.

> **نکته:** تا زمانی که این دو سکرت تنظیم نشوند، workflow همچنان بدون خطا روی همان مخزن فعلی ریلیز می‌سازد. همچنین در صفحه وب شخصی (`showcase.html`) کافی است متغیر `RELEASE_REPO` را در بالای اسکریپت روی `"fkpoub-byute/avaflow-releases"` قرار دهید.
