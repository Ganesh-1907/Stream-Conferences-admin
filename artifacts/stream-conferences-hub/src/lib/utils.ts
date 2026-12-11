import { twMerge } from 'tailwind-merge';
import { clsx, type ClassValue } from 'clsx';
import { SERVER_ORIGIN, ROOT_DOMAIN } from './constants';
import { Conference } from './types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const mediaUrl = (u: string): string =>
  !u ? '' : u.startsWith('http') ? u : `${SERVER_ORIGIN}${u}`;

// Adds ?name=<short-name>-<kind> to a stored-file URL so the backend serves it
// with Content-Disposition, and the browser saves it under a readable name
// (e.g. "icmlhs-scientificprogram.pdf") instead of the random storage key.
// URLs not served by our file routes are returned unchanged.
export const withDownloadName = (
  url: string,
  event: { shortTitle?: string; subdomain?: string },
  kind: 'brochure' | 'scientificprogram',
): string => {
  if (!url) return url;
  const slug = (v?: string) =>
    String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  try {
    const parsed = new URL(url, window.location.origin);
    if (!/\/(api\/files|uploads)\/[^/]+$/.test(parsed.pathname)) return url;
    parsed.searchParams.set('name', `${slug(event.shortTitle) || slug(event.subdomain) || 'event'}-${kind}`);
    return parsed.toString();
  } catch {
    return url;
  }
};

// Compress an image file client-side so it stays under `maxSizeBytes` (default 2MB).
// Non-image files are returned unchanged. Uses Canvas to downscale + re-encode.
export const compressImage = async (
  file: File,
  maxSizeBytes: number = 5 * 1024 * 1024,
): Promise<File> => {
  if (!file) throw new Error('No file selected');
  const FIVE_MB = 5 * 1024 * 1024;

  if (file.type.startsWith('image/') && file.type !== 'image/gif' && file.type !== 'image/svg+xml') {
    if (file.size > 1.5 * 1024 * 1024) {
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        });

        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = () => reject(new Error('Failed to load image'));
          image.src = dataUrl;
        });

        let width = img.naturalWidth;
        let height = img.naturalHeight;
        const MAX_DIM = 1920;
        if (width > MAX_DIM || height > MAX_DIM) {
          const scale = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const originalType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          let quality = 0.85;
          let blob: Blob | null = null;

          while (quality >= 0.4) {
            blob = await new Promise<Blob | null>((resolve) =>
              canvas.toBlob(resolve, originalType, quality),
            );
            if (blob && blob.size <= FIVE_MB) break;
            quality -= 0.1;
          }

          if (blob) {
            const ext = originalType === 'image/png' ? 'png' : 'jpg';
            const name = file.name.replace(/\.[^.]+$/, '') || 'image';
            const compressed = new File([blob], `${name}.${ext}`, { type: originalType });
            if (compressed.size <= FIVE_MB) return compressed;
          }
        }
      } catch (err) {
        console.warn('Image compression skipped:', err);
      }
    }
  }

  if (file.size > FIVE_MB) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(`File size (${sizeMb} MB) exceeds maximum allowed limit of 5 MB.`);
  }

  return file;
};

export const dateToString = (date: Date | undefined): string => {
  if (!date) return '';
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export const stringToDate = (str: string): Date | undefined => {
  if (!str) return undefined;
  const parts = str.split('-');
  if (parts.length !== 3) return undefined;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const d = new Date(year, month, day);
  return isNaN(d.getTime()) ? undefined : d;
};

export const formatDisplayDate = (str: string): string => {
  if (!str) return 'mm/dd/yyyy';
  const parts = str.split('-');
  if (parts.length !== 3) return 'mm/dd/yyyy';
  return `${parts[1]}/${parts[2]}/${parts[0]}`;
};

export const subdomainUrlFor = (item: Conference): string | null => {
  if (!item.subdomain) return null;
  const protocol = ROOT_DOMAIN === 'localhost' ? 'http' : 'https';
  return `${protocol}://${item.subdomain}.${ROOT_DOMAIN}`;
};

export const cohortSubdomainUrlFor = (subdomain: string | null | undefined): string | null => {
  if (!subdomain) return null;
  const protocol = ROOT_DOMAIN === 'localhost' ? 'http' : 'https';
  return `${protocol}://${subdomain}.${ROOT_DOMAIN}`;
};

// Build the public site URL for a specific cohort. The primary (isCurrent)
// cohort opens at the subdomain root; other cohorts are year-qualified under
// the parent event's subdomain, e.g. https://orthopedics.streamconferences.com/2026/b1.
export const cohortSiteUrlFor = (
  eventSubdomain: string | null | undefined,
  cohort: { year?: number; batchNo: number; isCurrent?: boolean },
): string | null => {
  if (!eventSubdomain) return null;
  const protocol = ROOT_DOMAIN === 'localhost' ? 'http' : 'https';
  const base = `${protocol}://${eventSubdomain}.${ROOT_DOMAIN}`;
  if (cohort.isCurrent) return base;
  // Year-qualified so multiple years coexist unambiguously (/2026/b1 vs /2027/b1).
  return cohort.year ? `${base}/${cohort.year}/b${cohort.batchNo}` : `${base}/b${cohort.batchNo}`;
};

export const registerLinkFor = (item: Conference): string =>
  subdomainUrlFor(item) ||
  item.registrationLink ||
  `${window.location.origin}/register?event=${item.eventId || item.slug || item._id}`;

export const parseStartAndEndDates = (
  eventDateStr: string,
  dayRangeStr: string,
): { start: string; end: string } => {
  if (!eventDateStr) return { start: '', end: '' };
  const baseDate = new Date(eventDateStr);
  if (isNaN(baseDate.getTime())) return { start: '', end: '' };

  const year = baseDate.getFullYear();
  const month = baseDate.getMonth();

  let startDay = baseDate.getDate();
  let endDay = startDay;

  if (dayRangeStr) {
    const parts = dayRangeStr.split(/[-–—]/).map((p) => p.trim());
    if (parts.length > 0 && !isNaN(parseInt(parts[0], 10))) {
      startDay = parseInt(parts[0], 10);
    }
    if (parts.length > 1 && !isNaN(parseInt(parts[1], 10))) {
      endDay = parseInt(parts[1], 10);
    } else {
      endDay = startDay;
    }
  }

  const formatLocalISO = (d: Date) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  return {
    start: formatLocalISO(new Date(year, month, startDay)),
    end: formatLocalISO(new Date(year, month, endDay)),
  };
};

export const computeDayAndMonth = (
  startDateStr: string,
  endDateStr: string,
): { day: string; month: string } => {
  const monthsAbbrev = [
    'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
  ];
  if (!startDateStr) return { day: '', month: '' };

  const start = new Date(startDateStr);
  if (isNaN(start.getTime())) return { day: '', month: '' };

  const monthName = monthsAbbrev[start.getMonth()];
  const yearSuffix = String(start.getFullYear()).slice(-2);
  const monthVal = `${monthName} ${yearSuffix}`;

  let dayVal = String(start.getDate());
  if (endDateStr && endDateStr !== startDateStr) {
    const end = new Date(endDateStr);
    if (!isNaN(end.getTime())) {
      dayVal = `${start.getDate()}–${end.getDate()}`;
    }
  }

  return { day: dayVal, month: monthVal };
};

export function formatTime12h(timeStr?: string): string {
  if (!timeStr || !timeStr.trim()) return '';
  const trimmed = timeStr.trim();

  if (/[-–—]/.test(trimmed) && !/am|pm/i.test(trimmed)) {
    const parts = trimmed.split(/[-–—]/).map((p) => p.trim());
    if (parts.length === 2 && /^\d{1,2}:\d{2}/.test(parts[0]) && /^\d{1,2}:\d{2}/.test(parts[1])) {
      return `${formatTime12h(parts[0])} – ${formatTime12h(parts[1])}`;
    }
  }

  if (/am|pm/i.test(trimmed)) {
    return trimmed;
  }

  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) return trimmed;

  let hours = parseInt(match[1], 10);
  const minutes = match[2];
  if (isNaN(hours) || hours < 0 || hours > 23) return trimmed;

  const period = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;

  const formattedHours = hours < 10 ? `0${hours}` : `${hours}`;
  return `${formattedHours}:${minutes} ${period}`;
}

export function formatConferenceSchedule(conf: {
  startDate?: string | Date | null;
  endDate?: string | Date | null;
  eventDate?: string | Date | null;
  month?: string | null;
  day?: string | null;
}): string {
  if (!conf) return '—';

  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];

  const monthMap: Record<string, number> = {
    JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5,
    JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11
  };

  const toDate = (val: any): Date | null => {
    if (!val) return null;
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  };

  const sDate = toDate(conf.startDate);
  const eDate = toDate(conf.endDate);
  const evDate = toDate(conf.eventDate);

  // Case 1: Both startDate and endDate are present
  if (sDate && eDate) {
    if (sDate.getTime() === eDate.getTime()) {
      return `${sDate.getDate()} ${monthNames[sDate.getMonth()]} ${sDate.getFullYear()}`;
    }
    if (sDate.getFullYear() === eDate.getFullYear()) {
      return `${sDate.getDate()} ${monthNames[sDate.getMonth()]} – ${eDate.getDate()} ${monthNames[eDate.getMonth()]} ${sDate.getFullYear()}`;
    }
    return `${sDate.getDate()} ${monthNames[sDate.getMonth()]} ${sDate.getFullYear()} – ${eDate.getDate()} ${monthNames[eDate.getMonth()]} ${eDate.getFullYear()}`;
  }

  // Case 2: Only one date exists with day range string (e.g., day: "12–14")
  const baseDate = sDate || evDate;
  if (baseDate && conf.day && /[-–—]/.test(conf.day)) {
    const parts = conf.day.split(/[-–—]/).map((p) => parseInt(p.trim(), 10)).filter((n) => !isNaN(n));
    if (parts.length === 2) {
      const startD = new Date(baseDate.getFullYear(), baseDate.getMonth(), parts[0]);
      const endD = new Date(baseDate.getFullYear(), baseDate.getMonth(), parts[1]);
      return `${startD.getDate()} ${monthNames[startD.getMonth()]} – ${endD.getDate()} ${monthNames[endD.getMonth()]} ${startD.getFullYear()}`;
    }
  }

  // Case 3: Only baseDate exists (e.g. recently added event with single date)
  if (baseDate) {
    return `${baseDate.getDate()} ${monthNames[baseDate.getMonth()]} ${baseDate.getFullYear()}`;
  }

  // Case 4: Legacy month and day strings (e.g., month: "JUN 27", day: "15–17")
  if (conf.month && conf.day) {
    const monthTokens = conf.month.trim().toUpperCase().split(/\s+/);
    if (monthTokens.length >= 2) {
      const mIdx = monthMap[monthTokens[0]];
      const rawYear = parseInt(monthTokens[1], 10);
      const fullYear = isNaN(rawYear) ? new Date().getFullYear() : rawYear < 100 ? 2000 + rawYear : rawYear;
      if (mIdx !== undefined) {
        if (/[-–—]/.test(conf.day)) {
          const parts = conf.day.split(/[-–—]/).map((p) => parseInt(p.trim(), 10)).filter((n) => !isNaN(n));
          if (parts.length === 2) {
            return `${parts[0]} ${monthNames[mIdx]} – ${parts[1]} ${monthNames[mIdx]} ${fullYear}`;
          }
        }
        return `${conf.day} ${monthNames[mIdx]} ${fullYear}`;
      }
    }
    return `${conf.month} ${conf.day}`;
  }

  return '—';
}

