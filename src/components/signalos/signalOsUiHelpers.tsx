import type { ArchiveCategory } from '../../data/signalOsData';

export const ARCHIVE_CATEGORIES_LIST: ArchiveCategory[] = [
  'Missing Persons',
  'Experiments',
  'Bunker Records',
  'Personnel',
  'Incidents',
  'Temporal Anomalies',
  'Power Plant',
  'Surveillance',
  'Correspondence',
  'Newspaper',
];

export function SignalOsStatusTag({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'warn' | 'danger' | 'teal' | 'ok';
}) {
  const cls =
    tone === 'ok'
      ? 'border-[#5aa878]/65 bg-[#0c2015] text-[#9be0b5]'
      : tone === 'teal'
      ? 'border-[#5ba4a4]/65 bg-[#091c1e] text-[#9ee0d8]'
      : tone === 'warn'
      ? 'border-[#d99b43]/65 bg-[#1e1508] text-[#f7cf80]'
      : tone === 'danger'
      ? 'border-[#c75a4a]/65 bg-[#240e0b] text-[#f29688]'
      : 'border-[#3a4658] bg-black/40 text-[#cbd5e1]';
  return (
    <span className={`inline-block border px-1.5 py-0.5 font-mono text-[10px] leading-none ${cls}`}>
      {label}
    </span>
  );
}
