'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isLang } from '@/lib/i18n';
import { useSyncExternalStore } from 'react';

type FooterLang = 'ru' | 'en' | 'he';

const FOOTER_LABELS: Record<FooterLang, { terms: string; privacy: string; supportedBy: string }> = {
  ru: {
    terms: 'Условия',
    privacy: 'Политика конфиденциальности',
    supportedBy: 'При поддержке фонда Koah Ha-Ole',
  },
  en: {
    terms: 'Terms',
    privacy: 'Privacy Policy',
    supportedBy: 'Supported by the Koah Ha-Ole Charity Foundation',
  },
  he: {
    terms: 'תנאי שימוש',
    privacy: 'מדיניות פרטיות',
    supportedBy: 'בתמיכת קרן Koah Ha-Ole',
  },
};

export default function LegalFooterLinks() {
  const pathLang = usePathname().split('/')[1];
  const savedLang = useSyncExternalStore<FooterLang>(
    (onStoreChange) => {
      if (typeof window === 'undefined') return () => {};
      window.addEventListener('storage', onStoreChange);
      window.addEventListener('preferredLangChanged', onStoreChange);
      return () => {
        window.removeEventListener('storage', onStoreChange);
        window.removeEventListener('preferredLangChanged', onStoreChange);
      };
    },
    () => {
      const preferred = localStorage.getItem('preferredLang');
      if (preferred === 'ru' || preferred === 'en' || preferred === 'he') {
        return preferred;
      }
      return 'ru';
    },
    () => 'ru',
  );

  const labels = FOOTER_LABELS[isLang(pathLang) ? pathLang : savedLang];

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-col items-center gap-2">
        <p className="text-center text-sm">{labels.supportedBy}</p>
        {/* Логотип чёрный на прозрачном фоне: без светлой плашки в тёмном подвале его не видно. */}
        <div className="rounded-lg bg-white px-4 py-3">
          <Image
            src="/images/koah-ha-ole-logo.png"
            alt="Koah Ha-Ole Charity Foundation"
            width={1024}
            height={238}
            sizes="208px"
            className="h-auto w-52"
          />
        </div>
      </div>
      <div className="mx-auto flex max-w-5xl items-center justify-center gap-4 md:gap-6">
        <Link href="/terms" className="hover:text-slate-100 underline-offset-4 hover:underline">
          {labels.terms}
        </Link>
        <span aria-hidden="true" className="text-slate-500">|</span>
        <Link href="/privacy" className="hover:text-slate-100 underline-offset-4 hover:underline">
          {labels.privacy}
        </Link>
      </div>
    </div>
  );
}
