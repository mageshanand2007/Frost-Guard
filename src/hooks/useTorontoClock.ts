import { useEffect, useState } from 'react';

function formatTorontoTime(date: Date): { time: string; zone: string; dateLabel: string } {
  const timeParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'short',
  }).formatToParts(date);

  const hour = timeParts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = timeParts.find((p) => p.type === 'minute')?.value ?? '00';
  const second = timeParts.find((p) => p.type === 'second')?.value ?? '00';
  const zone = timeParts.find((p) => p.type === 'timeZoneName')?.value ?? 'EST';

  const dateLabel = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(date);

  return {
    time: `${hour}:${minute}:${second}`,
    zone,
    dateLabel,
  };
}

export function useTorontoClock() {
  const [snapshot, setSnapshot] = useState(() => formatTorontoTime(new Date()));

  useEffect(() => {
    const id = window.setInterval(() => {
      setSnapshot(formatTorontoTime(new Date()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return snapshot;
}
