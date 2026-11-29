# راه‌اندازی Cloudflare روی electrotechco.ir

هدف: کاهش TTFB برای خزنده‌ی گوگل از ۱–۳ ثانیه به چند ده میلی‌ثانیه.
بدون این کار، گوگل سرعت خزش را خودش کم می‌کند (داده‌ی خود سایت: ۴۴ms → ۹۸ درخواست در روز، ۸۶۱ms → ۱ درخواست).

> ⚠️ این دامنه **ایمیل** و **FTP** دارد. اگر `mail` و `ftp` پروکسی شوند، هر دو می‌شکنند. آن دو باید حتماً خاکستری (DNS only) بمانند.

---

## وضعیت فعلی DNS (قبل از مهاجرت)

| نام | نوع | مقدار | TTL |
|---|---|---|---|
| `electrotechco.ir` | A | `89.32.248.105` | ۱۴۴۰۰ |
| `www` | CNAME | `electrotechco.ir` | ۱۴۴۰۰ |
| `mail` | A | `89.32.248.105` | ۱۴۴۰۰ |
| `ftp` | A | `89.32.248.105` | ۱۴۴۰۰ |
| `@` | MX | `0 mail.electrotechco.ir` | ۱۴۴۰۰ |
| `@` | TXT | `v=spf1 +a +mx +ip4:89.32.248.105 ~all` | ۱۴۴۰۰ |
| `@` | TXT | `google-site-verification=6pP7EKMtLRbvCSqbZ6VwM4iVskgHHKRbmCnzIV0ghYY` | ۱۴۴۰۰ |
| `_dmarc` | TXT | `v=DMARC1; p=none;` | ۱۴۴۰۰ |
| NS | — | `ns919.mihanwebhost.com` ، `ns920.mihanwebhost.com` | — |

گواهی مبدأ: Let's Encrypt، معتبر تا ۷ فوریه ۲۰۲۷، شامل `electrotechco.ir` و `www` و `mail`.

---

## مرحله ۱ — ساخت Zone

1. حساب Cloudflare بساز و `electrotechco.ir` را اضافه کن (پلن Free).
2. Cloudflare خودش رکوردها را اسکن می‌کند. **قبل از ادامه، جدول بالا را با لیست واردشده مقایسه کن.**

## مرحله ۲ — رکوردهای DNS

| نام | نوع | مقدار | پروکسی |
|---|---|---|---|
| `electrotechco.ir` | A | `89.32.248.105` | 🟠 Proxied |
| `www` | CNAME | `electrotechco.ir` | 🟠 Proxied |
| `mail` | A | `89.32.248.105` | ⚪ DNS only |
| `ftp` | A | `89.32.248.105` | ⚪ DNS only |
| `@` | MX | `mail.electrotechco.ir` (priority 0) | — |
| `@` | TXT | SPF بالا | — |
| `@` | TXT | `google-site-verification=…` | — |
| `_dmarc` | TXT | `v=DMARC1; p=none;` | — |

اگر GitHub در تنظیمات Pages یک TXT با نام `_github-pages-challenge-hamedalipour` نشان می‌دهد، آن را هم اضافه کن؛ وگرنه GitHub بعد از مدتی دامنه‌ی سفارشی را برمی‌دارد و `hamedalipour.github.io/electrotech/` دیگر ۳۰۱ نمی‌شود و یک نسخه‌ی تکراری بالا می‌آید.

## مرحله ۳ — تغییر nameserver

در پنل میهن‌وب‌هاست (بخش دامنه → DNS) دو NS فعلی را با دو NS که Cloudflare می‌دهد عوض کن.
تا ۲۴ ساعت طول می‌کشد. **NS قدیمی را جایی یادداشت کن** برای بازگشت.

## مرحله ۴ — تنظیمات

**SSL/TLS**
- Overview → **Full (strict)**
- Edge Certificates → Always Use HTTPS: **ON**
- Automatic HTTPS Rewrites: **ON**
- Minimum TLS: 1.2

**Speed**
- Brotli: **ON**
- HTTP/3: **ON** ، 0-RTT: **ON**
- Early Hints: **ON**
- Rocket Loader: **OFF** (ری‌اکت را می‌شکند)

**Caching**
- Tiered Cache: **ON**
- Cache Rule (یک قانون کافی است):
  - If `hostname eq "electrotechco.ir"` **OR** `hostname eq "www.electrotechco.ir"`
  - Then **Eligible for cache**
  - Edge TTL: **Respect origin TTL**
  - Browser TTL: **Respect origin TTL**

  با این قانون، `s-maxage=300` که در `.htaccess` گذاشته شده HTML را ۵ دقیقه کش می‌کند؛ `/_next/static/*` یک سال و تصاویر یک هفته.

**Security**
- Bot Fight Mode: **OFF** ← مهم. اگر روشن بماند، ممکن است Bingbot یا درخواست‌های IndexNow را چالش کند.
- Security Level: **Medium**
- Under Attack Mode: هرگز روشن نکن
- Email Obfuscation: **OFF**

## مرحله ۵ — سکرت‌های GitHub

بعد از هر دیپلوی باید کش purge شود، وگرنه تا ۵ دقیقه نسخه‌ی قبلی سرو می‌شود.

1. Cloudflare → My Profile → API Tokens → Create Token → **Custom token**
   - Permission: `Zone` → `Cache Purge` → `Purge`
   - Zone Resources: Include → `electrotechco.ir`
2. Zone ID را از Overview صفحه‌ی دامنه بردار.
3. در GitHub → Settings → Secrets and variables → Actions دو سکرت بساز:
   - `CF_API_TOKEN`
   - `CF_ZONE_ID`

بدون این دو، مرحله‌ی purge در ورک‌فلو بی‌صدا رد می‌شود و بقیه‌ی دیپلوی کار می‌کند.

## مرحله ۶ — تأیید بعد از فعال شدن

```bash
curl -sI https://electrotechco.ir/ | grep -i -E 'server|cf-cache-status|cache-control'
```

باید ببینی:
- `server: cloudflare`
- `cache-control: public, max-age=0, s-maxage=300, stale-while-revalidate=60`
- در درخواست دوم `cf-cache-status: HIT`

و با UA گوگل‌بات:

```bash
curl -s -o /dev/null -w '%{http_code} %{time_starttransfer}\n' \
  -A 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' \
  https://electrotechco.ir/services/washer/
```

باید `200` و TTFB زیر ۲۰۰ms بدهد.

---

## ریسک‌هایی که باید بدانی

| ریسک | نشانه | راه‌حل |
|---|---|---|
| BitNinja درخواست‌های Cloudflare را بلاک کند | ۴۰۳ یا ۵۰۳ پراکنده | در پنل هاست، رنج IPهای Cloudflare را whitelist کن |
| کاربر ایرانی کندتر شود | لود کند از موبایل ایرانسل/همراه اول | اگر بد شد، NS را برگردان (تا ۴ ساعت اثر می‌کند) |
| ایمیل قطع شود | ارسال/دریافت نشود | مطمئن شو `mail` خاکستری است و MX سر جایش |
| FTP قطع شود | دیپلوی خطا بدهد | `ftp` باید خاکستری باشد؛ اگر FTP_HOST سکرت IP خام است، مشکلی نیست |
| GitHub Pages دامنه را بردارد | `hamedalipour.github.io/electrotech/` دیگر ۳۰۱ ندهد | TXT چالش GitHub را اضافه کن |

## بازگشت (rollback)

فقط دو NS را در پنل میهن‌وب‌هاست به مقادیر قبلی برگردان. چیزی در سایت تغییر نمی‌کند، چون فایل‌ها همان‌جا هستند.
