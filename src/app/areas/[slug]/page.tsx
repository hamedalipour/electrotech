import Link from 'next/link';
import { notFound } from 'next/navigation';
import { areas, getArea, getNearbyAreas } from '@/data/areas';
import { serviceAreaLabel, services } from '@/data/services';
import { buildMetadata } from '@/lib/seo';
import { getAreaServiceSchema } from '@/lib/schema';
import { siteConfig, telHref } from '@/data/site';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { SectionHeading } from '@/components/SectionHeading';
import { FaqAccordion } from '@/components/FaqAccordion';
import { CTASection } from '@/components/CTASection';
import { JsonLd } from '@/components/JsonLd';

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return areas.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  const area = getArea(slug);
  if (!area) return {};
  return buildMetadata({
    title: area.seoTitle,
    description: area.seoDescription,
    path: `/areas/${area.slug}/`,
    keywords: [
      `تعمیر لوازم خانگی در ${area.name}`,
      'تعمیر لوازم خانگی تهران',
      area.district,
      `تعمیر لوازم خانگی ${area.district}`,
      `تعمیر لوازم خانگی در ${area.district}`,
    ],
  });
}

export default async function AreaPage({ params }: Params) {
  const { slug } = await params;
  const area = getArea(slug);
  if (!area) notFound();

  const nearby = getNearbyAreas(area);
  const featured =
    area.topServices
      ?.map((s) => services.find((x) => x.slug === s))
      .filter((s): s is NonNullable<typeof s> => Boolean(s)) ?? [];
  const topServices = featured.length > 0 ? featured : services.slice(0, 3);
  const faqs = area.faqs ?? [];

  return (
    <>
      <JsonLd
        data={getAreaServiceSchema({
          areaName: area.name,
          district: area.district,
          arrival: area.arrival,
          path: `/areas/${area.slug}/`,
        })}
      />
      <section className="border-b border-slate-100 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-10">
          <Breadcrumbs items={[{ name: 'مناطق تهران', href: '/areas/' }, { name: area.name }]} />
          <h1 className="text-2xl font-extrabold leading-snug text-brand-950 sm:text-3xl lg:text-4xl">
            تعمیر لوازم خانگی در {area.name}
          </h1>
          <p className="max-w-3xl leading-8 text-slate-600 sm:text-lg">
            اعزام تکنسین به {area.name} ({area.district}) در {area.arrival}؛ گارانتی کتبی ۳ ماهه و عیب‌یابی
            شفاف پیش از تعمیر
            {area.localIssues?.[0] ? ` — پرتکرارترین مورد این محدوده: ${area.localIssues[0]}` : ''}.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
          <article className="flex flex-col gap-10">
            <div className="flex flex-col gap-5">
              {area.intro.map((p, i) => (
                <p key={i} className="text-[16px] leading-9 text-slate-700">{p}</p>
              ))}
            </div>

            {area.localNote && (
              <p className="rounded-2xl border border-brand-100 bg-brand-50 px-5 py-4 text-[15px] font-bold leading-8 text-brand-800">
                {area.localNote}
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { icon: '⚡', label: 'زمان اعزام', value: area.arrival },
                { icon: '🛡️', label: 'گارانتی', value: '۳ ماه کتبی' },
                { icon: '📍', label: 'منطقه', value: area.district.replace(/^مناطق\s+/, '').replace(/^منطقه\s+/, '') },
              ].map((c) => (
                <div key={c.label} className="flex flex-col gap-1 rounded-2xl border border-slate-200 bg-white p-5 text-center">
                  <span className="text-2xl" aria-hidden="true">{c.icon}</span>
                  <span className="text-xs text-slate-500">{c.label}</span>
                  <span className="font-extrabold text-brand-900">{c.value}</span>
                </div>
              ))}
            </div>

            {area.localIssues && area.localIssues.length > 0 && (
              <div>
                <SectionHeading align="start" title={`خرابی‌های پرتکرار در ${area.name}`} />
                <ul className="mt-6 flex flex-col gap-3 rounded-3xl bg-slate-50 p-6">
                  {area.localIssues.map((s) => (
                    <li key={s} className="flex items-start gap-3 text-[15px] leading-8 text-slate-700">
                      <span aria-hidden="true" className="mt-2.5 size-2 shrink-0 rounded-full bg-accent-500" />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <SectionHeading align="start" title={`خدمات پرتقاضا در ${area.name}`} />
              <ul className="mt-6 grid gap-3 sm:grid-cols-3">
                {topServices.map((s) => (
                  <li key={s.slug}>
                    <Link
                      href={`/services/${s.slug}/`}
                      className="flex h-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-brand-900 transition hover:border-brand-300 hover:bg-brand-50"
                    >
                      <span>{serviceAreaLabel(s.slug, area.name)}</span>
                      <span aria-hidden="true" className="text-slate-400">←</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-4 text-sm">
                <Link href="/services/" className="font-bold text-brand-600">همه خدمات تعمیرات ←</Link>
              </div>
            </div>

            {faqs.length > 0 && (
              <div>
                <SectionHeading align="start" title={`سوالات رایج مشتریان ${area.name}`} />
                <div className="mt-6">
                  <FaqAccordion faqs={faqs} withSchema />
                </div>
                <div className="mt-4 text-sm">
                  <Link href="/faq/" className="font-bold text-brand-600">سوالات متداول درباره هزینه و گارانتی ←</Link>
                </div>
              </div>
            )}

            {nearby.length > 0 && (
              <div>
                <h2 className="mb-4 text-lg font-extrabold text-brand-950">مناطق نزدیک</h2>
                <div className="flex flex-wrap gap-2">
                  {nearby.map((n) => (
                    <Link key={n.slug} href={`/areas/${n.slug}/`} className="inline-flex rounded-full bg-white px-4 py-2 text-sm font-bold text-slate-600 ring-1 ring-slate-200 transition hover:bg-brand-50 hover:text-brand-700">
                      {n.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </article>

          <aside className="flex flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-3xl bg-brand-900 p-6 text-white">
              <h2 className="text-base font-extrabold">درخواست سریع در {area.name}</h2>
              <p className="mt-2 text-sm leading-7 text-slate-300">
                مدل دستگاه و مشکل را در بله بفرستید؛ برآورد هزینه و زمان اعزام فوری.
              </p>
              <a
                href={telHref(siteConfig.phone)}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-extrabold text-brand-900 transition hover:bg-slate-100"
              >
                <span aria-hidden="true">☎️</span>
                تماس فوری — <span dir="ltr">{siteConfig.phoneDisplay}</span>
              </a>
              <Link href="/contact/" className="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-accent-500 px-5 py-3 text-sm font-extrabold text-brand-950 transition hover:bg-accent-400">
                ثبت درخواست تعمیر
              </Link>
            </div>
          </aside>
        </div>
      </section>

      <div className="pb-16">
        <CTASection title={`تعمیر لوازم خانگی در ${area.name} — همین امروز`} />
      </div>
    </>
  );
}