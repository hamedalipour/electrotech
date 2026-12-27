import fs from 'node:fs';
import { execSync } from 'node:child_process';
import type { MetadataRoute } from 'next';
import { siteConfig } from '@/data/site';
import { services, servicePriority } from '@/data/services';
import { brands, featuredBrandSlugs } from '@/data/brands';
import { areas } from '@/data/areas';
import { posts } from '@/data/posts';

/** برای سازگاری با output: 'export' */
export const dynamic = 'force-static';

/**
 * حالت تمرکز نقشه سایت — فعال (از ۲۰۲۶-۱۲-۲۷).
 *
 * دامنه چند روز به‌علت انقضا از دسترس خارج بود و هنوز بک‌لینکی ندارد؛ بودجه‌ی
 * خزش گوگل برای آن نزدیک صفر است. با ۸۹ URL در sitemap، خزش روی صفحات کم‌ارزش
 * پخش می‌شود و صفحات پول‌ساز دیر ایندکس می‌شوند. در حالت تمرکز فقط صفحات
 * پول‌ساز در sitemap می‌آیند و بقیه از هاب‌ها و فوتر (لینک داخلی) کشف می‌شوند.
 * وقتی صفحات اصلی ایندکس شدند و کلیک گرفتند، این مقدار را false کنید تا همه‌ی
 * URLها برگردند.
 */
const FOCUS_MODE = true;

/** صفحات ثابتی که در حالت تمرکز باقی می‌مانند */
const FOCUS_STATIC = new Set([
  '',
  'services/',
  'prices/',
  'areas/',
  'brands/',
  'blog/',
  'contact/',
  'about/',
  'faq/',
]);

/** خدمت‌هایی با بالاترین اولویت تجاری (۱۰ صفحه‌ی پول‌ساز + ۳ خدمت پرتقاضا) */
const FOCUS_SERVICES = new Set([
  'washer',
  'refrigerator',
  'dishwasher',
  'board',
  'gas-charge',
  'compressor',
  'washer-lg',
  'washer-samsung',
  'washer-service',
]);

/** برند، منطقه و مقاله‌ای که گوگل از قبل می‌شناسد — نقطه‌ی شروع برای اعتبار داخلی */
const FOCUS_BRANDS = new Set(['daewoo', 'snowa']);
const FOCUS_AREAS = new Set(['tajrish']);
const FOCUS_POSTS = new Set(['washer-lg-oe-error']);

/**
 * lastmod واقعی هر URL.
 *
 * قبلاً همه‌ی صفحات یک تاریخ مشترک می‌گرفتند و Google آن را نادیده می‌گرفت.
 * حالا تاریخ آخرین کامیتی که فایل منبع همان صفحه را دست زده خوانده می‌شود؛
 * یعنی lastmod فقط وقتی جلو می‌رود که محتوای همان صفحه واقعاً تغییر کرده باشد.
 *
 * اگر گیت در دسترس نباشد (مثلاً بیلد از یک آرشیو بدون history)، به این تاریخ
 * برمی‌گردیم که آخرین بازنگری سراسری محتواست.
 */
const FALLBACK_LAST_MODIFIED = new Date('2026-11-13T12:00:00.000Z');

const gitDateCache = new Map<string, Date>();

/** تاریخ آخرین کامیت روی یک فایل؛ null اگر گیت در دسترس نباشد */
function gitDate(file: string): Date | null {
  const cached = gitDateCache.get(file);
  if (cached) return cached;
  try {
    const out = execSync(`git log -1 --format=%cI -- "${file}"`, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (!out) return null;
    const d = new Date(out);
    if (Number.isNaN(d.getTime())) return null;
    gitDateCache.set(file, d);
    return d;
  } catch {
    return null;
  }
}

/** جدیدترین تاریخ بین چند فایل منبع */
function newestOf(files: string[]): Date {
  let newest: Date | null = null;
  for (const f of files) {
    const d = gitDate(f);
    if (d && (!newest || d > newest)) newest = d;
  }
  return newest ?? FALLBACK_LAST_MODIFIED;
}

/**
 * فایل‌های منبع هر منطقه: فایلی که slug در آن آمده + details.ts که به همه‌ی
 * مناطق محتوای محلی اضافه می‌کند. index.ts و types.ts کنار گذاشته می‌شوند چون
 * فقط فهرست‌اند و همه‌ی slugها را در خود دارند.
 */
const areaSourceFiles = fs
  .readdirSync('src/data/areas')
  .filter((f) => f.endsWith('.ts') && f !== 'index.ts' && f !== 'types.ts')
  .map((f) => `src/data/areas/${f}`);

const areaSourceText = new Map(areaSourceFiles.map((f) => [f, fs.readFileSync(f, 'utf8')]));

function areaSources(slug: string): string[] {
  const hits = areaSourceFiles.filter((f) => areaSourceText.get(f)!.includes(`'${slug}'`));
  const withDetails = hits.includes('src/data/areas/details.ts')
    ? hits
    : [...hits, 'src/data/areas/details.ts'];
  return withDetails.length ? withDetails : ['src/data/areas/details.ts'];
}

/** نگه‌داشتن یک آیتم فقط اگر در حالت تمرکز مجاز باشد */
function keep(set: Set<string>, value: string): boolean {
  return !FOCUS_MODE || set.has(value);
}

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPages: {
    path: string;
    source: string;
    priority: number;
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
  }[] = [
    { path: '', source: 'src/app/page.tsx', priority: 1, changeFrequency: 'weekly' },
    { path: 'services/', source: 'src/app/services/page.tsx', priority: 0.9, changeFrequency: 'monthly' },
    { path: 'brands/', source: 'src/app/brands/page.tsx', priority: 0.8, changeFrequency: 'monthly' },
    { path: 'areas/', source: 'src/app/areas/page.tsx', priority: 0.8, changeFrequency: 'monthly' },
    { path: 'prices/', source: 'src/app/prices/page.tsx', priority: 0.9, changeFrequency: 'monthly' },
    { path: 'blog/', source: 'src/app/blog/page.tsx', priority: 0.8, changeFrequency: 'weekly' },
    { path: 'faq/', source: 'src/app/faq/page.tsx', priority: 0.6, changeFrequency: 'monthly' },
    { path: 'about/', source: 'src/app/about/page.tsx', priority: 0.5, changeFrequency: 'yearly' },
    { path: 'contact/', source: 'src/app/contact/page.tsx', priority: 0.7, changeFrequency: 'yearly' },
    { path: 'terms/', source: 'src/app/terms/page.tsx', priority: 0.3, changeFrequency: 'yearly' },
  ];

  return [
    ...staticPages
      .filter((p) => keep(FOCUS_STATIC, p.path))
      .map((p) => ({
        url: `${siteConfig.url}/${p.path}`,
        lastModified: newestOf([p.source]),
        changeFrequency: p.changeFrequency,
        priority: p.priority,
      })),
    ...services
      .filter((s) => keep(FOCUS_SERVICES, s.slug))
      .map((s) =>
        entry(
          `/services/${s.slug}/`,
          servicePriority[s.slug] ?? 0.7,
          newestOf([`src/data/services/${s.slug}.ts`]),
        ),
      ),
    // برندهای تخصصی سایت (دوو و اسنوا) اولویت بالاتری در نقشه سایت دارند
    ...brands
      .filter((b) => keep(FOCUS_BRANDS, b.slug))
      .map((b) =>
        entry(
          `/brands/${b.slug}/`,
          featuredBrandSlugs.includes(b.slug) ? 0.9 : 0.7,
          newestOf([`src/data/brands/${b.slug}.ts`]),
        ),
      ),
    ...areas
      .filter((a) => keep(FOCUS_AREAS, a.slug))
      .map((a) => entry(`/areas/${a.slug}/`, 0.8, newestOf(areaSources(a.slug)))),
    ...posts
      .filter((p) => keep(FOCUS_POSTS, p.slug))
      .map((p) => entry(`/blog/${p.slug}/`, 0.6, new Date(p.dateUpdated ?? p.isoDate))),
  ];

  function entry(path: string, priority: number, lastModified: Date) {
    return {
      url: `${siteConfig.url}${path}`,
      lastModified,
      changeFrequency: 'monthly' as const,
      priority,
    };
  }
}
