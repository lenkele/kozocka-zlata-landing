'use client';

import Image from 'next/image';
import Link from 'next/link';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import WhatsAppGroupButton from '@/components/WhatsAppGroupButton';
import { isPastPerformance, selectAfisha } from '@/lib/afisha';
import { getShowLanguages, localizedPath } from '@/lib/i18n';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { trackMetaEvent } from '@/lib/metaPixel';
import { isValidPhone, normalizePhone } from '@/lib/phone';
import { ALLPAY_MIN_AMOUNT_ILS } from '@/lib/paymentLimits';
import { placeWithCity } from '@/lib/cities';
import type { ScheduleEvent } from '@/lib/schedule';
import { type Lang, type ShowConfig } from '@/shows/types';

type ScheduleDisplayEntry = {
  id: string;
  date: string;
  dateIso: string;
  time: string;
  place: string;
  format: string;
  formatOriginal: string;
  language: string;
  priceIls: number | null;
  capacity: number | null;
  ticketMode: 'self' | 'venue';
  ticketUrl: string | null;
  wazeUrl: string | null;
};

type ScheduleYaml = {
  schedule: {
    id: string;
    date_iso: string | Date;
    price_ils?: number | string;
    capacity?: number | string;
    ticket_mode?: 'self' | 'venue' | string;
    ticket_url?: string;
    waze_url?: string;
    entries: Partial<
      Record<
        Lang,
        {
          time: string;
          place: string;
          format: string;
          format_original?: string;
          language: string;
          date_text?: string;
          city?: string;
        }
      >
    >;
  }[];
};

type CheckoutLabels = {
  buyButton: string;
  directionsLabel: string;
  buyColumn: string;
  modalTitle: string;
  showLabel: string;
  dateTimeLabel: string;
  placeLabel: string;
  unitPriceLabel: string;
  totalLabel: string;
  eventLabel: string;
  nameLabel: string;
  emailLabel: string;
  phoneLabel: string;
  phoneInvalidErrorLabel: string;
  qtyLabel: string;
  termsConsentPrefix: string;
  termsLinkLabel: string;
  privacyLinkLabel: string;
  termsAndLabel: string;
  termsConsentSuffix: string;
  marketingConsentLabel: string;
  submitLabel: string;
  submittingLabel: string;
  cancelLabel: string;
  unavailableLabel: string;
  soldOutLabel: string;
  freeEntryLabel: string;
  freeVenueButton: string;
  registerButton: string;
  registerModalTitle: string;
  registerSubmitLabel: string;
  registerSubmittingLabel: string;
  registerEmailFailedLabel: string;
  passedShowLabel: string;
  recentPastHeading: string;
  lastSeasonHeading: string;
  closedShowLabel: string;
  soldOutErrorLabel: string;
  qtyExceedsErrorPrefix: string;
  qtyExceedsErrorSuffix: string;
  minimumPaymentErrorLabel: string;
  createErrorLabel: string;
  termsRequiredErrorLabel: string;
  namePlaceholder: string;
  emailPlaceholder: string;
};

type EventAvailability = {
  capacity: number | null;
  soldQty: number;
  remaining: number | null;
  soldOut: boolean;
};

const CHECKOUT_LABELS: Record<Lang, CheckoutLabels> = {
  ru: {
    buyButton: 'Купить билет',
    directionsLabel: 'Как добраться',
    buyColumn: 'Билеты',
    modalTitle: 'Оформление билета',
    showLabel: 'Спектакль',
    dateTimeLabel: 'Дата и время',
    placeLabel: 'Место',
    unitPriceLabel: 'Стоимость',
    totalLabel: 'Итого',
    eventLabel: 'Событие',
    nameLabel: 'Имя',
    emailLabel: 'Email',
    phoneLabel: 'Ваш номер телефона для оперативной связи',
    phoneInvalidErrorLabel: 'Проверьте номер телефона — нужно от 7 до 15 цифр.',
    qtyLabel: 'Количество',
    termsConsentPrefix: 'Я принимаю',
    termsLinkLabel: 'Условия',
    privacyLinkLabel: 'Политику конфиденциальности',
    termsAndLabel: 'и',
    termsConsentSuffix: '',
    marketingConsentLabel: 'Согласен(а) на информационные рассылки',
    submitLabel: 'Перейти к оплате',
    submittingLabel: 'Создаём оплату...',
    cancelLabel: 'Отмена',
    unavailableLabel: 'Недоступно',
    soldOutLabel: 'Sold out',
    freeEntryLabel: 'Вход свободный',
    freeVenueButton: 'Регистрация',
    registerButton: 'Зарегистрироваться',
    registerModalTitle: 'Регистрация на спектакль',
    registerSubmitLabel: 'Зарегистрироваться',
    registerSubmittingLabel: 'Регистрируем...',
    registerEmailFailedLabel: 'Вы зарегистрированы, но письмо с билетом не отправилось. Напишите нам — мы пришлём билет вручную.',
    passedShowLabel: 'Спектакль прошел',
    recentPastHeading: 'Недавно прошли',
    lastSeasonHeading: 'Прошлый сезон',
    closedShowLabel: 'Для закрытых показов покупка недоступна',
    soldOutErrorLabel: 'На это событие билеты закончились.',
    qtyExceedsErrorPrefix: 'Можно выбрать максимум',
    qtyExceedsErrorSuffix: 'билет(а).',
    minimumPaymentErrorLabel: 'Минимальная сумма оплаты — {amount} ₪. Обновите страницу и попробуйте снова.',
    createErrorLabel: 'Не удалось создать оплату. Попробуйте ещё раз.',
    termsRequiredErrorLabel: 'Чтобы продолжить, нужно принять Условия и Политику конфиденциальности.',
    namePlaceholder: 'Ваше имя',
    emailPlaceholder: 'you@example.com',
  },
  he: {
    buyButton: 'קניית כרטיס',
    directionsLabel: 'איך מגיעים',
    buyColumn: 'כרטיסים',
    modalTitle: 'רכישת כרטיס',
    showLabel: 'הצגה',
    dateTimeLabel: 'תאריך ושעה',
    placeLabel: 'מקום',
    unitPriceLabel: 'מחיר',
    totalLabel: 'סה״כ',
    eventLabel: 'אירוע',
    nameLabel: 'שם',
    emailLabel: 'אימייל',
    phoneLabel: 'מספר הטלפון שלכם ליצירת קשר מהיר',
    phoneInvalidErrorLabel: 'בדקו את מספר הטלפון — נדרשות 7 עד 15 ספרות.',
    qtyLabel: 'כמות',
    termsConsentPrefix: 'אני מסכים/ה ל',
    termsLinkLabel: 'תנאים',
    privacyLinkLabel: 'מדיניות פרטיות',
    termsAndLabel: 'ו',
    termsConsentSuffix: '',
    marketingConsentLabel: 'אני מסכים/ה לקבל עדכונים שיווקיים',
    submitLabel: 'מעבר לתשלום',
    submittingLabel: 'יוצרים תשלום...',
    cancelLabel: 'ביטול',
    unavailableLabel: 'לא זמין',
    soldOutLabel: 'אזל',
    freeEntryLabel: 'כניסה חופשית',
    freeVenueButton: 'הרשמה',
    registerButton: 'להרשמה',
    registerModalTitle: 'הרשמה להצגה',
    registerSubmitLabel: 'להרשמה',
    registerSubmittingLabel: 'נרשמים...',
    registerEmailFailedLabel: 'נרשמתם, אבל המייל עם הכרטיס לא נשלח. כתבו לנו ונשלח את הכרטיס ידנית.',
    passedShowLabel: 'המופע כבר התקיים',
    recentPastHeading: 'הופעות אחרונות שהתקיימו',
    lastSeasonHeading: 'העונה הקודמת',
    closedShowLabel: 'אין רכישה למופעים סגורים',
    soldOutErrorLabel: 'אין יותר כרטיסים לאירוע הזה.',
    qtyExceedsErrorPrefix: 'ניתן לבחור עד',
    qtyExceedsErrorSuffix: 'כרטיסים.',
    minimumPaymentErrorLabel: 'סכום התשלום המינימלי הוא {amount} ₪. רעננו את העמוד ונסו שוב.',
    createErrorLabel: 'לא הצלחנו ליצור תשלום. נסו שוב.',
    termsRequiredErrorLabel: 'כדי להמשיך צריך לאשר תנאים ומדיניות פרטיות.',
    namePlaceholder: 'השם שלך',
    emailPlaceholder: 'you@example.com',
  },
  en: {
    buyButton: 'Buy ticket',
    directionsLabel: 'How to get there',
    buyColumn: 'Tickets',
    modalTitle: 'Ticket checkout',
    showLabel: 'Show',
    dateTimeLabel: 'Date and time',
    placeLabel: 'Venue',
    unitPriceLabel: 'Price',
    totalLabel: 'Total',
    eventLabel: 'Event',
    nameLabel: 'Name',
    emailLabel: 'Email',
    phoneLabel: 'Your phone number for prompt contact',
    phoneInvalidErrorLabel: 'Please check your phone number — it should have 7 to 15 digits.',
    qtyLabel: 'Quantity',
    termsConsentPrefix: 'I agree to the',
    termsLinkLabel: 'Terms',
    privacyLinkLabel: 'Privacy Policy',
    termsAndLabel: 'and',
    termsConsentSuffix: '',
    marketingConsentLabel: 'I agree to receive informational newsletters',
    submitLabel: 'Proceed to payment',
    submittingLabel: 'Creating payment...',
    cancelLabel: 'Cancel',
    unavailableLabel: 'Unavailable',
    soldOutLabel: 'Sold out',
    freeEntryLabel: 'Free entry',
    freeVenueButton: 'Register',
    registerButton: 'Register',
    registerModalTitle: 'Performance registration',
    registerSubmitLabel: 'Register',
    registerSubmittingLabel: 'Registering...',
    registerEmailFailedLabel: 'You are registered, but the ticket email failed to send. Please contact us and we will send your ticket manually.',
    passedShowLabel: 'Performance ended',
    recentPastHeading: 'Recently performed',
    lastSeasonHeading: 'Last season',
    closedShowLabel: 'Ticket purchase is unavailable for closed shows',
    soldOutErrorLabel: 'No tickets left for this event.',
    qtyExceedsErrorPrefix: 'You can select up to',
    qtyExceedsErrorSuffix: 'ticket(s).',
    minimumPaymentErrorLabel: 'The minimum payment amount is ₪{amount}. Refresh the page and try again.',
    createErrorLabel: 'Could not create payment. Please try again.',
    termsRequiredErrorLabel: 'To continue, you must accept the Terms and Privacy Policy.',
    namePlaceholder: 'Your name',
    emailPlaceholder: 'you@example.com',
  },
};

function isClosedShow(format: string): boolean {
  const normalized = format.toLowerCase();
  return normalized.includes('закрыт') || normalized.includes('סגור') || normalized.includes('private');
}

// Цена 0 — бесплатный показ / добровольный донат: регистрация через сайт без оплаты.
function isFreeEntry(row: ScheduleDisplayEntry): boolean {
  return row.priceIls === 0;
}

function isVenueTicketingMode(value: unknown): boolean {
  return typeof value === 'string' && value.trim().toLowerCase() === 'venue';
}

export default function ShowLandingClient({
  show,
  lang = 'ru',
  initialSchedule,
}: {
  show: ShowConfig;
  lang?: Lang;
  /** Расписание, загруженное на сервере. Если его нет — грузим в браузере, как раньше. */
  initialSchedule?: ScheduleEvent[];
}) {
  const availableLanguages = getShowLanguages(show.slug);
  const defaultLang = availableLanguages.includes('ru') ? 'ru' : availableLanguages[0];

  const serverSchedule = useMemo(
    () => (initialSchedule ? parseScheduleData({ schedule: initialSchedule as ScheduleYaml['schedule'] }, lang) : null),
    [initialSchedule, lang],
  );
  const [fetchedScheduleData, setScheduleData] = useState<ScheduleDisplayEntry[]>([]);
  const [fetchedScheduleLoading, setScheduleLoading] = useState(true);
  const scheduleData = serverSchedule ?? fetchedScheduleData;
  const scheduleLoading = serverSchedule ? false : fetchedScheduleLoading;
  const [availabilityByEvent, setAvailabilityByEvent] = useState<Record<string, EventAvailability>>({});
  const [availabilityLoaded, setAvailabilityLoaded] = useState(false);
  const deepLinkHandled = useRef(false);
  const [selectedRow, setSelectedRow] = useState<ScheduleDisplayEntry | null>(null);
  const [buyerName, setBuyerName] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [ticketQtyInput, setTicketQtyInput] = useState('1');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [marketingAccepted, setMarketingAccepted] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  // Скрытое поле-ловушка для ботов (люди его не видят).
  const [honeypot, setHoneypot] = useState('');

  // Используем контент для текущего языка или fallback на дефолтный
  const t = show.content[lang] ?? show.content[defaultLang]!;
  const checkoutT = CHECKOUT_LABELS[lang] ?? CHECKOUT_LABELS.ru;

  // Цвета кнопок (по умолчанию янтарные)
  const buttonBg = show.buttonColors?.bg ?? 'bg-amber-600';
  const buttonHover = show.buttonColors?.hover ?? 'hover:bg-amber-500';
  const buttonText = show.buttonColors?.text ?? 'text-white';
  const textColor = show.textColor ?? 'text-amber-50';
  const cardBg = show.cardBg ?? 'bg-[rgba(0,0,0,0.35)]';
  const darkCardBg = show.darkCardBg ?? 'bg-[rgba(0,0,0,0.35)]';
  const headerBg = show.headerBg ?? 'bg-[rgba(32,20,12,0.96)]';
  const headingColor = show.headingColor ?? 'text-amber-100';

  const whatsappLink = useMemo(() => {
    const message = show.whatsappMessages[lang] ?? show.whatsappMessages[defaultLang];
    return show.whatsappLinkBase + encodeURIComponent(message ?? '');
  }, [lang, defaultLang, show.whatsappLinkBase, show.whatsappMessages]);

  const isRTL = lang === 'he';
  const badgeSpacingClass = isRTL ? 'mr-2' : 'ml-2';
  const textDirectionClass = isRTL ? 'text-right' : '';
  const scheduleAlignClass = isRTL ? 'text-right' : 'text-left';
  const buyCellItemsClass = isRTL ? 'items-end' : 'items-start';

  useEffect(() => {
    // Расписание уже пришло с сервера — второй запрос не нужен.
    if (serverSchedule) return;

    let isMounted = true;
    setScheduleLoading(true);

    const loadSchedule = async () => {
      try {
        const response = await fetch(`/api/schedule?show=${encodeURIComponent(show.slug)}`);
        if (!response.ok) throw new Error('Failed to load schedule');
        const parsedJson = (await response.json()) as {
          ok?: boolean;
          schedule?: ScheduleYaml['schedule'];
        };
        if (!parsedJson.ok || !Array.isArray(parsedJson.schedule)) throw new Error('Invalid schedule payload');
        const parsed = { schedule: parsedJson.schedule } as ScheduleYaml;
        const schedule = parseScheduleData(parsed, lang);

        if (isMounted) {
          setScheduleData(schedule);
          setScheduleLoading(false);
        }
      } catch (error) {
        console.error('Error loading schedule:', error);
        if (isMounted) {
          setScheduleData([]);
          setScheduleLoading(false);
        }
      }
    };

    loadSchedule();

    return () => {
      isMounted = false;
    };
  }, [lang, show.slug, serverSchedule]);

  useEffect(() => {
    let isMounted = true;

    const loadAvailability = async () => {
      try {
        const response = await fetch(`/api/schedule/availability?show=${encodeURIComponent(show.slug)}`);
        if (!response.ok) throw new Error('Failed to load schedule availability');
        const data = (await response.json()) as {
          ok?: boolean;
          events?: Record<string, EventAvailability>;
        };

        if (isMounted && data.ok && data.events) {
          setAvailabilityByEvent(data.events);
        }
      } catch (error) {
        console.error('Error loading availability:', error);
        if (isMounted) {
          setAvailabilityByEvent({});
        }
      } finally {
        if (isMounted) setAvailabilityLoaded(true);
      }
    };

    loadAvailability();

    return () => {
      isMounted = false;
    };
  }, [show.slug]);

  const fallbackScheduleData: ScheduleDisplayEntry[] = t.scheduleRows.map((row, index) => ({
    id: row.id ?? `fallback-${index}`,
    date: row.date,
    dateIso: '',
    time: row.time,
    place: row.place,
    format: row.format,
    formatOriginal: row.format,
    language: row.language,
    priceIls: null,
    capacity: null,
    ticketMode: 'self',
    ticketUrl: null,
    wazeUrl: null,
  }));
  const displayScheduleBase: ScheduleDisplayEntry[] = scheduleData.length > 0 ? scheduleData : fallbackScheduleData;
  const afisha = selectAfisha(displayScheduleBase);
  const displaySchedule: ScheduleDisplayEntry[] = [...afisha.upcoming, ...afisha.past];
  const pastHeading = afisha.pastKind === 'season' ? checkoutT.lastSeasonHeading : checkoutT.recentPastHeading;
  // Past dates always carry the year, so last winter's "12 December" is never mistaken for this one.
  const scheduleDateText = (row: ScheduleDisplayEntry) =>
    isPastPerformance(row) && !/\d{4}/.test(row.date) ? `${row.date} ${row.dateIso.slice(0, 4)}` : row.date;
  const galleryPhotos = show.galleryPhotos.length > 0 ? show.galleryPhotos : show.carouselPhotos;

  const scrollToSchedule = () => {
    const scheduleSection = document.getElementById('schedule');
    if (scheduleSection) {
      scheduleSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const closeCheckout = () => {
    setSelectedRow(null);
    setCheckoutLoading(false);
    setCheckoutError(null);
    setTermsAccepted(false);
    setMarketingAccepted(false);
  };

  const getAvailability = (eventId: string): EventAvailability | null => {
    if (!eventId) return null;
    return availabilityByEvent[eventId] ?? null;
  };

  const isSoldOut = (eventId: string): boolean => {
    const availability = getAvailability(eventId);
    return availability?.soldOut === true;
  };

  const formatQtyExceedsError = (remaining: number): string => {
    return `${checkoutT.qtyExceedsErrorPrefix} ${remaining} ${checkoutT.qtyExceedsErrorSuffix}`;
  };

  const openCheckout = (row: ScheduleDisplayEntry) => {
    if (isClosedShow(row.formatOriginal) || isPastPerformance(row) || isSoldOut(row.id) || row.ticketMode === 'venue') {
      return;
    }
    setSelectedRow(row);
    setCheckoutError(null);
    setTicketQtyInput('1');
    setTermsAccepted(false);
    setMarketingAccepted(false);
    setHoneypot('');
    // Бесплатная регистрация — не покупка, в воронку оплаты Meta не пишем.
    if (isFreeEntry(row)) return;
    trackMetaEvent('InitiateCheckout', {
      content_ids: [show.slug],
      content_type: 'product',
      ...(row.priceIls != null ? { value: row.priceIls, currency: 'ILS' } : {}),
    });
  };

  // Прямая ссылка на покупку: /ru/zlata?buy=<id показа> — сразу открывает окно оформления этого показа.
  // Ждём доступность мест, чтобы не открыть оплату на распроданный показ.
  useEffect(() => {
    if (deepLinkHandled.current || scheduleLoading || !availabilityLoaded) return;
    const eventId = new URLSearchParams(window.location.search).get('buy')?.trim();
    deepLinkHandled.current = true;
    if (!eventId) return;
    scrollToSchedule();
    const row = displayScheduleBase.find((entry) => entry.id === eventId);
    if (row) openCheckout(row);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scheduleLoading, availabilityLoaded, scheduleData]);

  const submitCheckout = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedRow || checkoutLoading) return;

    const safeName = buyerName.trim();
    const safeEmail = buyerEmail.trim();
    const safePhone = normalizePhone(buyerPhone);
    if (!safeName || !safeEmail || !safePhone) return;
    if (!isValidPhone(safePhone)) {
      setCheckoutError(checkoutT.phoneInvalidErrorLabel);
      return;
    }
    if (!termsAccepted) {
      setCheckoutError(checkoutT.termsRequiredErrorLabel);
      return;
    }

    setCheckoutLoading(true);
    setCheckoutError(null);

    try {
      const eventId = selectedRow.id || `${selectedRow.dateIso}-${selectedRow.time}`;
      const response = await fetch('/api/checkout/create', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          showSlug: show.slug,
          eventId,
          qty: ticketQty,
          lang,
          returnPath:
            typeof window !== 'undefined'
              ? `${window.location.origin}${window.location.pathname}${window.location.search}`
              : `/${show.slug}`,
          buyer: {
            name: safeName,
            email: safeEmail,
            phone: safePhone,
          },
          consents: {
            termsAccepted,
            marketingAccepted,
          },
          website: honeypot,
        }),
      });

      const result = (await response.json()) as {
        ok?: boolean;
        reason?: string;
        paymentUrl?: string;
        redirectUrl?: string;
        registered?: boolean;
        remaining?: number;
        minimumAmount?: number;
      };

      // Бесплатная регистрация: оплаты нет, сразу на страницу подтверждения.
      if (response.ok && result.ok && result.registered && result.redirectUrl) {
        window.location.href = result.redirectUrl;
        return;
      }
      if (result.reason === 'email_send_failed' && result.registered) {
        setCheckoutError(checkoutT.registerEmailFailedLabel);
        setCheckoutLoading(false);
        return;
      }

      if (!response.ok || !result.ok || !result.paymentUrl) {
        if (result.reason === 'sold_out') {
          setCheckoutError(checkoutT.soldOutErrorLabel);
          setAvailabilityByEvent((prev) => ({
            ...prev,
            [eventId]: {
              capacity: prev[eventId]?.capacity ?? selectedRow.capacity,
              soldQty: prev[eventId]?.soldQty ?? 0,
              remaining: 0,
              soldOut: true,
            },
          }));
          setCheckoutLoading(false);
          return;
        }

        if (result.reason === 'qty_exceeds_remaining' && typeof result.remaining === 'number') {
          const safeRemaining = Math.max(1, result.remaining);
          setTicketQtyInput(String(safeRemaining));
          setCheckoutError(formatQtyExceedsError(result.remaining));
          setCheckoutLoading(false);
          return;
        }

        if (result.reason === 'buyer_phone_invalid') {
          setCheckoutError(checkoutT.phoneInvalidErrorLabel);
          setCheckoutLoading(false);
          return;
        }

        if (result.reason === 'amount_below_minimum') {
          const minimumAmount = result.minimumAmount ?? ALLPAY_MIN_AMOUNT_ILS;
          setCheckoutError(checkoutT.minimumPaymentErrorLabel.replace('{amount}', formatIlsAmount(minimumAmount)));
          setCheckoutLoading(false);
          return;
        }

        throw new Error(result.reason ?? 'checkout_create_failed');
      }

      trackMetaEvent('AddPaymentInfo', {
        content_ids: [show.slug],
        content_type: 'product',
        num_items: ticketQty,
        ...(selectedTotalPrice !== null ? { value: selectedTotalPrice, currency: 'ILS' } : {}),
      });
      window.location.href = result.paymentUrl;
    } catch (error) {
      console.error('Checkout create failed:', error);
      setCheckoutError(checkoutT.createErrorLabel);
      setCheckoutLoading(false);
    }
  };

  const selectedUnitPrice = selectedRow?.priceIls ?? null;
  const selectedAvailability = selectedRow ? getAvailability(selectedRow.id) : null;
  const selectedRemaining = selectedAvailability?.remaining ?? null;
  const selectedMaxQty = selectedRemaining === null ? 10 : Math.max(1, Math.min(10, selectedRemaining));
  const ticketQty = Math.max(1, Math.min(selectedMaxQty, Number.parseInt(ticketQtyInput, 10) || 1));
  const selectedTotalPrice = selectedUnitPrice !== null ? selectedUnitPrice * ticketQty : null;

  useEffect(() => {
    const parsed = Number.parseInt(ticketQtyInput, 10) || 1;
    if (parsed > selectedMaxQty) {
      setTicketQtyInput(String(selectedMaxQty));
    }
  }, [selectedMaxQty, ticketQtyInput]);

  return (
    <div lang={lang} dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-fixed bg-cover bg-center overflow-x-hidden" style={{ backgroundImage: show.backgroundStyle }}>
      <div className={`min-h-screen ${textColor} ${textDirectionClass}`}>
        <header className={`sticky top-0 z-50 ${headerBg} backdrop-blur-sm border-b border-[rgba(255,255,255,0.1)]`}>
          <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3 md:gap-4">
            <div className={`flex flex-col items-center md:flex-row md:items-center gap-1 md:gap-3 ${isRTL ? 'md:flex-row-reverse' : ''} flex-shrink min-w-0`}>
              <div className="flex flex-col gap-0.5">
                <Link
                  href={localizedPath(lang)}
                  className="text-[0.65rem] md:text-xs uppercase tracking-[0.15em] md:tracking-[0.2em] text-amber-200/80 whitespace-nowrap transition hover:text-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
                >
                  {t.theatreLabel}
                </Link>
                {t.theatreSubtitle && (
                  <div className="text-[0.55rem] md:text-[0.6rem] tracking-wide text-amber-200/80">{t.theatreSubtitle}</div>
                )}
              </div>
              <div
                className={`inline-flex items-center bg-[rgba(0,0,0,0.3)] rounded-full px-2 md:px-3 py-1 text-[0.45rem] md:text-[0.55rem] uppercase tracking-[0.1em] md:tracking-[0.18em] text-amber-100/85 text-center whitespace-normal md:whitespace-nowrap ${badgeSpacingClass}`}
              >
                <span>{t.heroBadge}</span>
              </div>
            </div>
            <div className={`flex flex-wrap items-center justify-center gap-1 sm:gap-2 ${isRTL ? 'flex-row-reverse' : ''} flex-shrink min-w-0`}>
              <LanguageSwitcher lang={lang} available={availableLanguages} slug={show.slug} />
              <WhatsAppGroupButton
                lang={lang}
                className={`inline-flex rounded-full ${buttonBg} ${buttonHover} ${buttonText} text-xs md:text-sm font-medium px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 shadow-md shadow-black/40 transition whitespace-nowrap cursor-pointer`}
              />
              <button
                onClick={scrollToSchedule}
                className={`inline-flex rounded-full ${buttonBg} ${buttonHover} ${buttonText} text-xs md:text-sm font-medium px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 shadow-md shadow-black/40 transition whitespace-nowrap cursor-pointer`}
              >
                {t.menuSchedule}
              </button>
              <a href={whatsappLink} className={`inline-flex rounded-full ${buttonBg} ${buttonHover} ${buttonText} text-xs md:text-sm font-medium px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 shadow-md shadow-black/40 transition whitespace-nowrap`}>
                {t.menuInvite}
              </a>
            </div>
          </div>
        </header>

        <main className="max-w-5xl mx-auto px-4 pb-24 pt-10 md:pt-12 space-y-16 overflow-x-hidden">
          <section className="grid md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-8 items-start">
            <div className="space-y-5">
              <div className="flex items-center gap-4 md:gap-6">
                <Image
                  src="/images/ryba-kiva-logo.jpg"
                  alt={t.theatreLabel}
                  width={180}
                  height={180}
                  priority
                  className="h-24 w-24 shrink-0 rounded-[2px] bg-white object-contain shadow-[0_12px_28px_rgba(0,0,0,.35)] md:h-28 md:w-28"
                />
                <h1 className="min-w-0 text-2xl font-semibold tracking-tight text-amber-100 drop-shadow-[0_0_20px_rgba(0,0,0,0.6)] sm:text-3xl md:text-[46px] md:leading-[1.05]">
                  {t.title}
                </h1>
              </div>

              <p className={`text-sm md:text-base text-amber-100/80 leading-relaxed ${darkCardBg} rounded-xl px-4 py-3 border border-amber-100/10`}>
                {t.seoSubtitle.split('\n').map((line, idx, arr) => (
                  <span key={idx}>
                    {line}
                    {idx < arr.length - 1 && <br />}
                  </span>
                ))}
              </p>
              <p className={`text-sm md:text-base text-amber-100/80 leading-relaxed ${darkCardBg} rounded-xl px-4 py-3 border border-amber-100/10`}>
                {t.heroSecondary.split('\n').map((line, idx, arr) => (
                  <span key={idx}>
                    {line}
                    {idx < arr.length - 1 && <br />}
                  </span>
                ))}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 md:gap-4 text-xs md:text-sm text-amber-100/90">
                <InfoBadge label={t.ageLabel} value={t.infoAgeValue} cardBg={darkCardBg} />
                <InfoBadge label={t.durationLabel} value={t.infoDurationValue} cardBg={darkCardBg} />
                <InfoBadge label={t.formatLabel} value={t.infoFormatValue} cardBg={darkCardBg} />
              </div>
            </div>

            <div className="flex flex-col items-center gap-4">
              <div className={`rounded-2xl overflow-hidden border border-amber-100/20 shadow-[0_18px_45px_rgba(0,0,0,0.75)] ${darkCardBg}`}>
                <Image src={t.posterImage} alt={`Афиша спектакля «${t.title}»`} width={640} height={960} className="w-full max-w-[280px] sm:max-w-xs md:max-w-sm object-cover" />
              </div>
              <a href={t.posterPdf} className="text-xs md:text-sm underline-offset-4 hover:underline text-amber-100/90" download>
                {t.posterDownload}
              </a>
            </div>
          </section>

          <section id="about">
            <div className={`space-y-6 ${cardBg} rounded-2xl px-6 py-6 border border-[rgba(0,0,0,0.08)]`}>
              <SectionTitle color={headingColor}>{t.sectionAbout}</SectionTitle>
              <div className="grid md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-8">
                <div className={`space-y-4 text-sm md:text-base leading-relaxed whitespace-pre-line ${textDirectionClass}`}>{t.aboutText}</div>
              <aside className="hidden md:block space-y-4 text-xs md:text-sm">
                <PhotoCarousel
                  photos={show.carouselPhotos}
                  labels={{
                    open: t.carouselOpenLabel,
                    download: t.carouselDownloadLabel,
                    prev: t.carouselPrevLabel,
                    next: t.carouselNextLabel,
                    close: t.carouselCloseLabel,
                  }}
                  rtl={isRTL}
                  buttonColors={show.buttonColors}
                  darkCardBg={darkCardBg}
                />
              </aside>
              </div>
            </div>
          </section>

          <section className="space-y-6">
            <SectionTitle>{t.sectionTeaser}</SectionTitle>
            <div className="aspect-video rounded-2xl overflow-hidden border border-amber-100/20 bg-black/70 shadow-[0_18px_45px_rgба(0,0,0,0.8)]">
              <iframe
                src={t.teaserVideoUrl}
                title={`Тизер спектакля «${t.title}»`}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </section>

          <section id="schedule" className="space-y-6">
            <SectionTitle>{t.sectionSchedule}</SectionTitle>
            {scheduleLoading ? (
              <p className="text-sm md:text-base text-amber-50/85 text-center py-8">
                {lang === 'ru' && 'Загрузка расписания...'}
                {lang === 'he' && 'טוען לוח הופעות...'}
                {lang === 'en' && 'Loading schedule...'}
              </p>
            ) : displaySchedule.length > 0 ? (
              <>
                {/* Мобильные карточки (< md) */}
                <div className="md:hidden space-y-3">
                  {displaySchedule.map((row, index) => (
                    <React.Fragment key={row.id || `m-${row.date}-${row.time}-${row.place}`}>
                    {index === afisha.upcoming.length && (
                      <h3 className={`pt-3 text-xs font-semibold uppercase tracking-wider text-amber-100/60 ${textDirectionClass}`}>{pastHeading}</h3>
                    )}
                    <div
                      className={`rounded-2xl border border-amber-100/15 ${darkCardBg} p-4 space-y-2 ${textDirectionClass} ${isPastPerformance(row) ? 'opacity-55' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-amber-100">{parseLinksInText(scheduleDateText(row), isPastPerformance(row))}</span>
                        <span className="text-sm text-amber-50/90">{parseLinksInText(row.time, isPastPerformance(row))}</span>
                      </div>
                      <p className="text-sm text-amber-50/90">{parseLinksInText(row.place, isPastPerformance(row))}</p>
                      {row.wazeUrl && (
                        <a
                          href={row.wazeUrl}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className="text-xs underline hover:text-amber-300 transition text-amber-100/70"
                        >
                          {checkoutT.directionsLabel}
                        </a>
                      )}
                      <p className="text-xs text-amber-100/60">
                        {parseLinksInText(row.format, isPastPerformance(row))} · {parseLinksInText(row.language, isPastPerformance(row))}
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        {typeof row.priceIls === 'number' && (
                          <span className="text-sm text-amber-100/85">
                            {isFreeEntry(row) ? checkoutT.freeEntryLabel : `₪ ${formatIlsAmount(row.priceIls)}`}
                          </span>
                        )}
                        {isPastPerformance(row) ? (
                          <span className="text-xs text-amber-100/60">{checkoutT.passedShowLabel}</span>
                        ) : isClosedShow(row.formatOriginal) ? (
                          <span className="text-xs text-amber-100/60">{checkoutT.unavailableLabel}</span>
                        ) : isSoldOut(row.id) ? (
                          <span className="text-xs text-amber-100/60">{checkoutT.soldOutLabel}</span>
                        ) : row.ticketMode === 'venue' && !row.ticketUrl ? (
                          <span className="text-xs text-amber-100/60">{checkoutT.unavailableLabel}</span>
                        ) : row.ticketMode === 'venue' && row.ticketUrl ? (
                          <a
                            href={row.ticketUrl}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className={`inline-flex rounded-full ${buttonBg} ${buttonHover} ${buttonText} text-xs font-medium px-3 py-2 shadow-md shadow-black/40 transition whitespace-nowrap cursor-pointer`}
                          >
                            {isFreeEntry(row) ? checkoutT.freeVenueButton : checkoutT.buyButton}
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openCheckout(row)}
                            className={`inline-flex rounded-full ${buttonBg} ${buttonHover} ${buttonText} text-xs font-medium px-3 py-2 shadow-md shadow-black/40 transition whitespace-nowrap cursor-pointer`}
                          >
                            {isFreeEntry(row) ? checkoutT.registerButton : checkoutT.buyButton}
                          </button>
                        )}
                      </div>
                    </div>
                    </React.Fragment>
                  ))}
                </div>
                {/* Десктопная таблица (>= md) */}
                <div className={`hidden md:block overflow-x-auto rounded-2xl border border-amber-100/15 ${darkCardBg}`}>
                  <table className="min-w-full text-base">
                    <thead className="bg-[rgba(0,0,0,0.6)] text-amber-100/90">
                      <tr>
                        <th className={`px-4 py-3 ${scheduleAlignClass}`}>{t.scheduleDateLabel}</th>
                        <th className={`px-4 py-3 ${scheduleAlignClass}`}>{t.scheduleTimeLabel}</th>
                        <th className={`px-4 py-3 ${scheduleAlignClass}`}>{t.schedulePlaceLabel}</th>
                        <th className={`px-4 py-3 ${scheduleAlignClass}`}>{t.scheduleFormatLabel}</th>
                        <th className={`px-4 py-3 ${scheduleAlignClass}`}>{t.scheduleLanguageLabel}</th>
                        <th className={`px-4 py-3 ${scheduleAlignClass}`}>{checkoutT.buyColumn}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-100/10 text-amber-50/90">
                      {displaySchedule.map((row, index) => (
                        <React.Fragment key={row.id || `${row.date}-${row.time}-${row.place}`}>
                        {index === afisha.upcoming.length && (
                          <tr className="bg-[rgba(0,0,0,0.35)]">
                            <th colSpan={6} scope="rowgroup" className={`px-4 py-2 text-xs font-semibold uppercase tracking-wider text-amber-100/60 ${scheduleAlignClass}`}>
                              {pastHeading}
                            </th>
                          </tr>
                        )}
                        <tr className={isPastPerformance(row) ? 'opacity-55' : undefined}>
                          <td className={`px-4 py-3 ${scheduleAlignClass}`}>{parseLinksInText(scheduleDateText(row), isPastPerformance(row))}</td>
                          <td className={`px-4 py-3 ${scheduleAlignClass}`}>{parseLinksInText(row.time, isPastPerformance(row))}</td>
                          <td className={`px-4 py-3 ${scheduleAlignClass}`}>
                            <div className={`flex flex-col gap-1 ${isRTL ? 'items-end' : 'items-start'}`}>
                              <span>{parseLinksInText(row.place, isPastPerformance(row))}</span>
                              {row.wazeUrl && (
                                <a
                                  href={row.wazeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer nofollow"
                                  className="text-xs underline hover:text-amber-300 transition"
                                >
                                  {checkoutT.directionsLabel}
                                </a>
                              )}
                            </div>
                          </td>
                          <td className={`px-4 py-3 ${scheduleAlignClass}`}>{parseLinksInText(row.format, isPastPerformance(row))}</td>
                          <td className={`px-4 py-3 ${scheduleAlignClass}`}>{parseLinksInText(row.language, isPastPerformance(row))}</td>
                          <td className={`px-4 py-3 ${scheduleAlignClass}`}>
                            {isClosedShow(row.formatOriginal) ? (
                              <span className="text-sm text-amber-100/60">{checkoutT.unavailableLabel}</span>
                            ) : isPastPerformance(row) ? (
                              <span className="text-sm text-amber-100/60">{checkoutT.passedShowLabel}</span>
                            ) : isSoldOut(row.id) ? (
                              <span className="text-sm text-amber-100/60">{checkoutT.soldOutLabel}</span>
                            ) : row.ticketMode === 'venue' && !row.ticketUrl ? (
                              <span className="text-sm text-amber-100/60">{checkoutT.unavailableLabel}</span>
                            ) : row.ticketMode === 'venue' && row.ticketUrl ? (
                              <div className={`inline-flex flex-col gap-2 ${buyCellItemsClass}`}>
                                {typeof row.priceIls === 'number' && (
                                  <span className="text-sm text-amber-100/85">
                                    {isFreeEntry(row) ? checkoutT.freeEntryLabel : `₪ ${formatIlsAmount(row.priceIls)}`}
                                  </span>
                                )}
                                <a
                                  href={row.ticketUrl}
                                  target="_blank"
                                  rel="noopener noreferrer nofollow"
                                  className={`inline-flex rounded-full ${buttonBg} ${buttonHover} ${buttonText} text-sm font-medium px-3 py-2 shadow-md shadow-black/40 transition whitespace-nowrap cursor-pointer`}
                                >
                                  {isFreeEntry(row) ? checkoutT.freeVenueButton : checkoutT.buyButton}
                                </a>
                              </div>
                            ) : (
                              <div className={`inline-flex flex-col gap-2 ${buyCellItemsClass}`}>
                                {typeof row.priceIls === 'number' && (
                                  <span className="text-sm text-amber-100/85">
                                    {isFreeEntry(row) ? checkoutT.freeEntryLabel : `₪ ${formatIlsAmount(row.priceIls)}`}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openCheckout(row)}
                                  className={`inline-flex rounded-full ${buttonBg} ${buttonHover} ${buttonText} text-sm font-medium px-3 py-2 shadow-md shadow-black/40 transition whitespace-nowrap cursor-pointer`}
                                >
                                  {isFreeEntry(row) ? checkoutT.registerButton : checkoutT.buyButton}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <p className="text-sm md:text-base text-amber-50/85 text-center py-8">
                {lang === 'ru' && 'Расписание пока не заполнено. Следите за обновлениями!'}
                {lang === 'he' && 'לוח הופעות עדיין לא מלא. עקבו אחרי עדכונים!'}
                {lang === 'en' && 'Schedule not yet available. Stay tuned!'}
              </p>
            )}
          </section>

          <section id="media" className="space-y-6">
            <SectionTitle small>{t.sectionPhotos}</SectionTitle>
            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
              {galleryPhotos.map((photo) => (
                <a key={photo.src} href={photo.src} download className="group relative rounded-2xl border border-amber-100/20 bg-black/60">
                  <div className="relative h-48 sm:h-56 md:h-60 overflow-hidden rounded-2xl">
                    <Image
                      src={photo.src}
                      alt={photo.alt ?? `Кадр спектакля «${t.title}»`}
                      fill
                      sizes="(min-width: 768px) 33vw, 50vw"
                      className="object-cover transition	duration-500 group-hover:scale-105 group-hover:brightness-110"
                    />
                  </div>
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition flex items-end justify-end p-3">
                    <span className="text-[10px] bg-[rgba(0,0,0,0.6)] px-2 py-1 rounded-full text-amber-50/95">{t.photoDownloadLabel}</span>
                  </div>
                </a>
              ))}
            </div>
          </section>

          <section id="team" className="space-y-6">
            <SectionTitle>{t.sectionTeam}</SectionTitle>
            <div className={`space-y-5 text-sm md:text-base text-amber-50/90 leading-relaxed ${darkCardBg} border border-amber-100/15 rounded-2xl p-5 ${textDirectionClass}`}>
              <div>
                <p className="text-xs uppercase tracking-[0.25em] text-amber-100/70">{t.teamAuthorTitle}</p>
                <p className="text-lg text-amber-50 mt-1">{t.teamAuthorName}</p>
              </div>
              {t.songsTitle && t.songsName && (
                <div>
                  <p className="text-xs uppercase tracking-[0.25em] text-amber-100/70">{t.songsTitle}</p>
                  <p className="text-lg text-amber-50 mt-1">{t.songsName}</p>
                </div>
              )}
              <div>
                <p className="text-xs uppercase tracking-[0.25em] text-amber-100/70">{t.teamDirectorTitle}</p>
                <p className="text-lg text-amber-50 mt-1">{t.teamDirectorName}</p>
              </div>
              {t.masterTitle && t.masterName && (
                <div>
                  <p className="text-xs uppercase tracking-[0.25em] text-amber-100/70">{t.masterTitle}</p>
                  <p className="text-lg text-amber-50 mt-1">{t.masterName}</p>
                </div>
              )}
              <div>
                <p className="text-xs uppercase tracking-[0.25em] text-amber-100/70">{t.teamActorsTitle}</p>
                <ul className="mt-2 space-y-1 text-amber-50">
                  {t.teamActors.map((actor) => (
                    <li key={actor.name}>
                      {actor.name} — {actor.role}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          <section className="space-y-6">
            <SectionTitle>{t.faqTitle}</SectionTitle>
            <div className="space-y-3">
              {t.faqItems.map((item) => (
                <details key={item.q} className={`group ${darkCardBg} border border-amber-100/15 rounded-2xl px-4 py-3`}>
                  <summary className="cursor-pointer text-sm md:text-base font-medium text-amber-100 list-none flex items-center justify-between gap-3">
                    <span>{item.q}</span>
                    <span className="text-xs opacity-60 group-open:rotate-90 transition">❯</span>
                  </summary>
                  <p className="mt-2 text-xs md:text-sm text-amber-50/90 leading-relaxed">{item.a}</p>
                </details>
              ))}
            </div>
          </section>

          <section id="contact">
            <div className={`space-y-6 ${cardBg} rounded-2xl px-6 py-6 border border-[rgba(0,0,0,0.08)]`}>
              <SectionTitle color={headingColor}>{t.sectionContact}</SectionTitle>
              <p className="text-sm md:text-base leading-relaxed">{t.contactText}</p>
              <div className="flex flex-wrap gap-4">
                <a href={whatsappLink} className="inline-flex items-center justify-center rounded-full	bg-emerald-600 hover:bg-emerald-500 px-6 py-3 text-sm md:text-base font-semibold shadow-lg shadow-black/50 transition">
                  {t.contactWhatsappLabel}
                </a>
              </div>
            </div>
          </section>
        </main>
      </div>
      {selectedRow && (
        <div className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-center justify-center px-4 py-4 overflow-y-auto">
          <div className={`w-full max-w-md ${darkCardBg} border border-amber-100/20 rounded-2xl p-5 space-y-4 my-auto`}>
            <h3 className="text-xl font-semibold text-amber-100">
              {isFreeEntry(selectedRow) ? checkoutT.registerModalTitle : checkoutT.modalTitle}
            </h3>
            <div className="text-xs md:text-sm text-amber-100/85 space-y-1 rounded-xl border border-amber-100/20 bg-black/30 px-3 py-3">
              <p>
                <span className="text-amber-100/60">{checkoutT.showLabel}: </span>
                {t.title}
              </p>
              <p>
                <span className="text-amber-100/60">{checkoutT.dateTimeLabel}: </span>
                {selectedRow.date} {selectedRow.time}
              </p>
              <p>
                <span className="text-amber-100/60">{checkoutT.placeLabel}: </span>
                {selectedRow.place}
              </p>
              <p>
                <span className="text-amber-100/60">{checkoutT.unitPriceLabel}: </span>
                {isFreeEntry(selectedRow)
                  ? checkoutT.freeEntryLabel
                  : selectedRow.priceIls !== null
                    ? `₪ ${formatIlsAmount(selectedRow.priceIls)}`
                    : '—'}
              </p>
            </div>

            {isClosedShow(selectedRow.formatOriginal) ? (
              <p className="text-sm text-amber-100/80">{checkoutT.closedShowLabel}</p>
            ) : isSoldOut(selectedRow.id) ? (
              <p className="text-sm text-amber-100/80">{checkoutT.soldOutErrorLabel}</p>
            ) : (
              <form className="space-y-3" onSubmit={submitCheckout}>
                <label className="block space-y-1">
                  <span className="text-xs text-amber-100/80">{checkoutT.nameLabel}</span>
                  <input
                    required
                    value={buyerName}
                    onChange={(event) => setBuyerName(event.target.value)}
                    placeholder={checkoutT.namePlaceholder}
                    className="w-full rounded-xl bg-black/40 border border-amber-100/20 px-3 py-2 text-amber-50 placeholder:text-amber-50/40 outline-none focus:border-amber-300/60"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-amber-100/80">{checkoutT.emailLabel}</span>
                  <input
                    required
                    type="email"
                    value={buyerEmail}
                    onChange={(event) => setBuyerEmail(event.target.value)}
                    placeholder={checkoutT.emailPlaceholder}
                    className="w-full rounded-xl bg-black/40 border border-amber-100/20 px-3 py-2 text-amber-50 placeholder:text-amber-50/40 outline-none focus:border-amber-300/60"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-amber-100/80">{checkoutT.phoneLabel}</span>
                  <input
                    required
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    dir="ltr"
                    value={buyerPhone}
                    onChange={(event) => setBuyerPhone(event.target.value)}
                    placeholder="050-123-4567"
                    className={`w-full rounded-xl bg-black/40 border border-amber-100/20 px-3 py-2 text-amber-50 placeholder:text-amber-50/40 outline-none focus:border-amber-300/60 ${isRTL ? 'text-right' : ''}`}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-amber-100/80">{checkoutT.qtyLabel}</span>
                  <input
                    required
                    min={1}
                    max={selectedMaxQty}
                    type="number"
                    inputMode="numeric"
                    value={ticketQtyInput}
                    onChange={(e) => setTicketQtyInput(e.target.value)}
                    onBlur={() => {
                      const parsed = Number.parseInt(ticketQtyInput, 10);
                      if (!parsed || parsed < 1) {
                        setTicketQtyInput('1');
                      } else if (parsed > selectedMaxQty) {
                        setTicketQtyInput(String(selectedMaxQty));
                      } else {
                        setTicketQtyInput(String(parsed));
                      }
                    }}
                    className="w-full rounded-xl bg-black/40 border border-amber-100/20 px-3 py-2 text-amber-50 outline-none focus:border-amber-300/60"
                  />
                </label>
                {!isFreeEntry(selectedRow) && (
                  <div className="rounded-xl border border-amber-100/20 bg-black/30 px-3 py-2 text-sm text-amber-100/90">
                    <span className="text-amber-100/70">{checkoutT.totalLabel}: </span>
                    {selectedTotalPrice !== null ? `₪ ${formatIlsAmount(selectedTotalPrice)}` : '—'}
                  </div>
                )}
                {/* Ловушка для ботов: скрыта от людей и скринридеров. */}
                <input
                  type="text"
                  name="website"
                  value={honeypot}
                  onChange={(event) => setHoneypot(event.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="sr-only"
                />
                <label className="flex items-start gap-2 text-xs md:text-sm text-amber-100/85">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(event) => setTermsAccepted(event.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-amber-100/30 bg-black/40"
                  />
                  <span>
                    {checkoutT.termsConsentPrefix}{' '}
                    <Link href="/terms" target="_blank" className="underline hover:text-amber-200">
                      {checkoutT.termsLinkLabel}
                    </Link>{' '}
                    {checkoutT.termsAndLabel}{' '}
                    <Link href="/privacy" target="_blank" className="underline hover:text-amber-200">
                      {checkoutT.privacyLinkLabel}
                    </Link>
                    {checkoutT.termsConsentSuffix}
                  </span>
                </label>
                <label className="flex items-start gap-2 text-xs md:text-sm text-amber-100/85">
                  <input
                    type="checkbox"
                    checked={marketingAccepted}
                    onChange={(event) => setMarketingAccepted(event.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-amber-100/30 bg-black/40"
                  />
                  <span>{checkoutT.marketingConsentLabel}</span>
                </label>
                {checkoutError && <p className="text-xs text-red-300">{checkoutError}</p>}
                <div className={`flex flex-col sm:flex-row gap-2 ${isRTL ? 'sm:flex-row-reverse' : ''}`}>
                  <button
                    type="button"
                    onClick={closeCheckout}
                    className="inline-flex justify-center rounded-full bg-black/40 hover:bg-black/60 text-amber-50 text-xs md:text-sm font-medium px-4 py-2 transition"
                  >
                    {checkoutT.cancelLabel}
                  </button>
                  <button
                    disabled={checkoutLoading}
                    type="submit"
                    className={`inline-flex justify-center rounded-full ${buttonBg} ${buttonHover} ${buttonText} text-xs md:text-sm font-medium px-4 py-2 shadow-md shadow-black/40 transition disabled:opacity-60`}
                  >
                    {isFreeEntry(selectedRow)
                      ? checkoutLoading
                        ? checkoutT.registerSubmittingLabel
                        : checkoutT.registerSubmitLabel
                      : checkoutLoading
                        ? checkoutT.submittingLabel
                        : checkoutT.submitLabel}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SectionTitle({ children, small, color }: { children: React.ReactNode; small?: boolean; color?: string }) {
  const textColor = color ?? 'text-amber-100';
  return (
    <h2 className={`${small ? 'text-xl' : 'text-2xl'} md:text-2xl font-semibold tracking-tight ${textColor}`}>
      {children}
    </h2>
  );
}

function InfoBadge({ label, value, cardBg }: { label: string; value: string; cardBg?: string }) {
  const bg = cardBg ?? 'bg-[rgba(0,0,0,0.4)]';
  return (
    <div className={`${bg} border border-amber-100/15 rounded-2xl px-2 md:px-3 py-2`}>
      <div className="text-[0.6rem] md:text-[0.65rem] uppercase tracking-[0.08em] md:tracking-[0.18em] text-amber-100/70 mb-1">{label}</div>
      <div className="text-xs md:text-sm text-amber-50/90">{value}</div>
    </div>
  );
}

function PhotoCarousel({
  photos,
  labels,
  rtl,
  buttonColors,
  darkCardBg,
}: {
  photos: { src: string; alt: string }[];
  labels: {
    open: string;
    download: string;
    prev: string;
    next: string;
    close: string;
  };
  rtl?: boolean;
  buttonColors?: {
    bg: string;
    hover: string;
    text: string;
  };
  darkCardBg?: string;
}) {
  const buttonBg = buttonColors?.bg ?? 'bg-amber-600';
  const buttonHover = buttonColors?.hover ?? 'hover:bg-amber-500';
  const buttonText = buttonColors?.text ?? 'text-white';
  const bg = darkCardBg ?? 'bg-[rgba(0,0,0,0.45)]';
  const [current, setCurrent] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  if (photos.length === 0) {
    return null;
  }

  const move = (delta: number) => {
    setCurrent((prev) => (prev + delta + photos.length) % photos.length);
  };

  const prev = () => move(-1);
  const next = () => move(1);
  const openZoom = () => setIsZoomed(true);
  const closeZoom = () => setIsZoomed(false);

  return (
    <>
      <div className={`${bg} border border-[rgba(0,0,0,0.15)] rounded-2xl px-4 py-4 flex flex-col gap-3`}>
        <div className="relative overflow-hidden rounded-2xl border border-amber-100/20 min-h-[18rem] bg-black/50 flex items-center justify-center">
          <Image
            src={photos[current].src}
            alt={photos[current].alt}
            fill
            sizes="(min-width: 768px) 320px, 100vw"
            className="object-contain cursor-zoom-in"
            onClick={openZoom}
          />
          <button
            type="button"
            onClick={prev}
            className={`absolute ${rtl ? 'right-2' : 'left-2'} top-1/2 -translate-y-1/2 bg-black/60 hover:bg-black/80 text-amber-50 rounded-full w-9 h-9 flex items-center justify-center transition`}
            aria-label={labels.prev}
          >
            ‹
          </button>
          <button
            type="button"
            onClick={next}
            className={`absolute ${rtl ? 'left-2' : 'right-2'} top-1/2 -translate-y-1/2 bg-black/60 hover:bg-black/80 text-amber-50 rounded-full w-9 h-9 flex items-center justify-center transition`}
            aria-label={labels.next}
          >
            ›
          </button>
        </div>
        <button
          type="button"
          onClick={openZoom}
          className={`text-xs md:text-sm text-amber-100/80 underline-offset-4 hover:underline ${rtl ? 'self-end' : 'self-start'}`}
        >
          {labels.open}
        </button>
        <div className="flex items-center justify-center gap-1">
          {photos.map((_, idx) => (
            <span key={idx} className={`h-1.5 w-4 rounded-full ${idx === current ? 'bg-amber-400' : 'bg-amber-100/30'}`} />
          ))}
        </div>
      </div>
      {isZoomed && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center px-4">
          <button
            type="button"
            onClick={closeZoom}
            className={`absolute top-6 ${rtl ? 'left-6' : 'right-6'} text-4xl text-amber-50 hover:text-amber-300 transition z-10`}
            aria-label={labels.close}
          >
            ×
          </button>
          <div className="relative w-full max-w-6xl">
            <div className="relative w-full" style={{ height: 'min(88vh, 95vw)', minHeight: '60vh' }}>
              <Image
                src={photos[current].src}
                alt={photos[current].alt}
                fill
                sizes="(min-width: 768px) 70vw, 100vw"
                className="object-contain rounded-2xl border border-amber-100/30"
              />
              <button
                type="button"
                onClick={prev}
                className={`absolute ${rtl ? 'right-6' : 'left-6'} top-1/2 -translate-y-1/2 bg-black/70 hover:bg-black/90 text-amber-50 rounded-full w-14 h-14 flex items-center justify-center text-3xl transition`}
                aria-label={labels.prev}
              >
                ‹
              </button>
              <button
                type="button"
                onClick={next}
                className={`absolute ${rtl ? 'left-6' : 'right-6'} top-1/2 -translate-y-1/2 bg-black/70 hover:bg-black/90 text-amber-50 rounded-full w-14 h-14 flex items-center justify-center text-3xl transition`}
                aria-label={labels.next}
              >
                ›
              </button>
            </div>
            <div className={`mt-4 flex flex-wrap items-center justify-between gap-3 ${rtl ? 'flex-row-reverse text-right' : ''}`}>
              <span className="text-sm text-amber-100/80">{photos[current].alt}</span>
              <a href={photos[current].src} download className={`inline-flex items-center gap-2 rounded-full ${buttonBg} ${buttonHover} ${buttonText} text-sm font-semibold px-4 py-2`}>
                {labels.download}
                <span>↓</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function parseScheduleData(yamlData: ScheduleYaml, lang: Lang): ScheduleDisplayEntry[] {
  if (!yamlData?.schedule || !Array.isArray(yamlData.schedule)) {
    return [];
  }

  return yamlData.schedule
    .map((event) => {
      const entry = event.entries?.[lang] ?? event.entries?.ru ?? event.entries?.he;
      if (!entry) return null;
      const dateIso = normalizeDateIso(event.date_iso);
      if (!dateIso) return null;

      return {
        id: event.id,
        dateIso,
        date: entry.date_text || formatDate(dateIso, lang),
        time: entry.time,
        place: placeWithCity(entry.place, entry.city),
        format: entry.format,
        formatOriginal: entry.format_original || entry.format,
        language: entry.language,
        priceIls: parsePriceIls(event.price_ils),
        capacity: parseCapacity(event.capacity),
        ticketMode: isVenueTicketingMode(event.ticket_mode) ? 'venue' : 'self',
        ticketUrl: typeof event.ticket_url === 'string' && event.ticket_url.trim() ? event.ticket_url.trim() : null,
        wazeUrl: typeof event.waze_url === 'string' && event.waze_url.trim() ? event.waze_url.trim() : null,
      };
    })
    .filter((item): item is ScheduleDisplayEntry => item !== null)
    .sort((a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime());
}

function parseCapacity(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) return value;
  if (typeof value === 'string') {
    const parsed = Number.parseInt(value, 10);
    if (Number.isInteger(parsed) && parsed > 0) return parsed;
  }
  return null;
}

function normalizeDateIso(value: unknown): string {
  if (typeof value === 'string') {
    const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : '';
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }

  return '';
}

function parsePriceIls(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Number.isInteger(value) ? value : Number.parseFloat(value.toFixed(2));
  }

  if (typeof value === 'string') {
    const normalized = value
      .trim()
      .replace(/\s+/g, '')
      .replace(/[^\d.,-]/g, '')
      .replace(',', '.');
    const parsed = Number.parseFloat(normalized);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return Number.isInteger(parsed) ? parsed : Number.parseFloat(parsed.toFixed(2));
    }
  }

  return null;
}

function formatIlsAmount(amount: number): string {
  if (Number.isInteger(amount)) {
    return String(amount);
  }
  return amount.toFixed(2).replace(/\.00$/, '');
}

function formatDate(dateIso: string, lang: Lang): string {
  const date = new Date(dateIso);

  const monthNames: Record<Lang, string[]> = {
    ru: [
      'января',
      'февраля',
      'марта',
      'апреля',
      'мая',
      'июня',
      'июля',
      'августа',
      'сентября',
      'октября',
      'ноября',
      'декабря',
    ],
    he: [
      'בינואר',
      'בפברואר',
      'במרץ',
      'באפריל',
      'במאי',
      'ביוני',
      'ביולי',
      'באוגוסט',
      'בספטמבר',
      'באוקטובר',
      'בנובמבר',
      'בדצמבר',
    ],
    en: [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ],
  };

  // dateIso — календарная дата (полночь UTC). UTC-геттеры дают одну и ту же дату на сервере
  // и у зрителя в любом часовом поясе (иначе в Америке показ сдвигался на день раньше).
  const day = date.getUTCDate();
  const month = monthNames[lang][date.getUTCMonth()];

  return `${day} ${month}`;
}

function parseLinksInText(text: string, disableLinks = false): React.ReactNode {
  const linkPattern = /\[([^\]]+)\]\(([^)]+)\)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;

  while ((match = linkPattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.substring(lastIndex, match.index));
    }

    const linkText = match[1];
    const url = match[2];
    parts.push(disableLinks ? linkText : (
      <a key={match.index} href={url} target="_blank" rel="noopener noreferrer" className="underline hover:text-amber-300 transition">
        {linkText}
      </a>
    ));

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}
