import { SCHEDULE_DAYS, SCHEDULE_SLOTS } from '../utils/schedule';

/**
 * Interactive Excel-style 4x6 schedule grid.
 * Blank cell = Free/Available; Colored cell = Busy/In Class.
 */
export default function ScheduleGrid({ value = [], onChange, readOnly = false }) {
  const busySet = new Set(Array.isArray(value) ? value : []);

  function toggleCell(dayKey, slotIndex) {
    if (readOnly || !onChange) return;
    const key = `${dayKey}_${slotIndex}`;
    const next = new Set(busySet);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onChange(Array.from(next));
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between flex-wrap gap-2 text-[11px]">
        <span className="font-bold text-slate-700 dark:text-slate-200">
          جدول الحصص والانشغال الأسبوعي
        </span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <span className="w-3 h-3 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 inline-block" />
            <span>متاح / فارغ</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-semibold">
            <span className="w-3 h-3 rounded bg-rose-500 inline-block" />
            <span>مشغول / لديه حصة</span>
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080e1c]">
        <table className="w-full border-collapse text-center text-[11px]">
          <thead>
            <tr className="bg-slate-100/80 dark:bg-[#0f172a] border-b border-slate-200 dark:border-slate-800">
              <th className="p-2.5 font-bold text-slate-600 dark:text-slate-300 border-l border-slate-200 dark:border-slate-800 w-28">
                الفترة
              </th>
              {SCHEDULE_DAYS.map((day) => (
                <th
                  key={day.key}
                  className="p-2.5 font-bold text-slate-700 dark:text-slate-200 border-l last:border-l-0 border-slate-200 dark:border-slate-800"
                >
                  {day.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SCHEDULE_SLOTS.map((slot) => (
              <tr
                key={slot.index}
                className="border-b last:border-b-0 border-slate-200 dark:border-slate-800"
              >
                <td
                  dir="ltr"
                  className="p-2 font-mono text-[10px] sm:text-[11px] font-bold text-slate-600 dark:text-slate-300 bg-slate-50/60 dark:bg-[#0b1222] border-l border-slate-200 dark:border-slate-800 whitespace-nowrap"
                >
                  {slot.label}
                </td>
                {SCHEDULE_DAYS.map((day) => {
                  const isBusy = busySet.has(`${day.key}_${slot.index}`);
                  return (
                    <td
                      key={day.key}
                      className="p-1 border-l last:border-l-0 border-slate-200 dark:border-slate-800"
                    >
                      <button
                        type="button"
                        disabled={readOnly}
                        onClick={() => toggleCell(day.key, slot.index)}
                        className={`w-full h-8 rounded-lg text-[10px] font-bold transition-all duration-150 ${
                          readOnly ? 'cursor-default' : 'cursor-pointer active:scale-95'
                        } ${
                          isBusy
                            ? 'bg-rose-500/90 text-white shadow-sm hover:bg-rose-600'
                            : 'bg-slate-50 dark:bg-slate-900/70 text-slate-400 hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400 border border-slate-200/70 dark:border-slate-800'
                        }`}
                      >
                        {isBusy ? 'مشغول' : 'متاح'}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
