export const SCHEDULE_DAYS = [
  { key: 'mon', label: 'الإثنين', short: 'إثنين' },
  { key: 'tue', label: 'الثلاثاء', short: 'ثلاثاء' },
  { key: 'wed', label: 'الأربعاء', short: 'أربعاء' },
  { key: 'thu', label: 'الخميس', short: 'خميس' },
];

export const SCHEDULE_SLOTS = [
  { index: 0, label: '08:00 – 09:15', startMin: 8 * 60, endMin: 9 * 60 + 15 },
  { index: 1, label: '09:30 – 10:45', startMin: 9 * 60 + 30, endMin: 10 * 60 + 45 },
  { index: 2, label: '11:00 – 12:15', startMin: 11 * 60, endMin: 12 * 60 + 15 },
  { index: 3, label: '12:30 – 13:45', startMin: 12 * 60 + 30, endMin: 13 * 60 + 45 },
  { index: 4, label: '14:00 – 15:15', startMin: 14 * 60, endMin: 15 * 60 + 15 },
  { index: 5, label: '15:30 – 16:45', startMin: 15 * 60 + 30, endMin: 16 * 60 + 45 },
];

export function parseBusySlots(rawSchedule) {
  if (Array.isArray(rawSchedule)) {
    return new Set(rawSchedule.map((s) => String(s).trim()));
  }
  try {
    const parsed = JSON.parse(String(rawSchedule || '[]'));
    if (Array.isArray(parsed)) {
      return new Set(parsed.map((s) => String(s).trim()));
    }
  } catch {}
  return new Set();
}

export function isMemberFreeInSlot(member, dayKey, slotIdx) {
  if (!member) return false;
  const status = String(member['الحالة'] || 'نشط').trim();
  if (status !== 'نشط') return false;
  const busy = parseBusySlots(member['جدول الانشغال']);
  return !busy.has(`${dayKey}_${slotIdx}`);
}

export function getAvailableMembersForSlot(members = [], dayKey, slotIdx) {
  return members.filter((m) => isMemberFreeInSlot(m, dayKey, slotIdx));
}

export function getCurrentBeirutSlot() {
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Beirut',
      weekday: 'short',
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    }).formatToParts(now);

    let weekday = 'mon';
    let hour = 0;
    let minute = 0;
    for (const p of parts) {
      if (p.type === 'weekday') weekday = p.value.toLowerCase();
      if (p.type === 'hour') hour = parseInt(p.value, 10);
      if (p.type === 'minute') minute = parseInt(p.value, 10);
    }

    const validDay = ['mon', 'tue', 'wed', 'thu'].includes(weekday) ? weekday : 'mon';
    const mins = hour * 60 + minute;
    const activeSlot = SCHEDULE_SLOTS.find((s) => mins >= s.startMin && mins <= s.endMin);
    return {
      dayKey: validDay,
      slotIndex: activeSlot ? activeSlot.index : null,
      isWeekendOrOff: !['mon', 'tue', 'wed', 'thu'].includes(weekday) || !activeSlot,
    };
  } catch {
    return { dayKey: 'mon', slotIndex: null, isWeekendOrOff: true };
  }
}
