import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  KeyRound,
  Lock,
  MessageCircle,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { postAction, verifyAdminToken } from '../api/client';
import AIAssistant from '../components/AIAssistant';
import DeleteConfirmModal from '../components/DeleteConfirmModal';
import Layout from '../components/Layout';
import {
  BlurTextReveal,
  MagneticButton,
  SpotlightCard,
  useCardStagger,
} from '../components/motion/ReactBits';
import { useArchive } from '../context/ArchiveContext';
import { useToast } from '../context/ToastContext';
import {
  clearAdminSession,
  getAdminSession,
  logoutAdminSession,
  setAdminSession,
} from '../utils/auth';
import {
  SCHEDULE_DAYS,
  SCHEDULE_SLOTS,
  getAvailableMembersForSlot,
  getCurrentBeirutSlot,
} from '../utils/schedule';
import { getDirectWhatsAppUrl } from '../utils/security';

const INITIAL_EVENT_FORM = {
  title: '',
  date: '',
  type: 'استحقاق',
  owner: '',
  status: 'قادم',
  notes: '',
};

const EVENT_STATUS_STYLES = {
  قادم: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
  'قيد العمل': 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
  منجز: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
  مؤجل: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
};

export default function HomePage() {
  const { showToast } = useToast();
  const { members, calendar, loading, loaded, loadArchiveData, clearArchiveData } = useArchive();
  const scopeRef = useRef(null);

  const [session, setSession] = useState(getAdminSession);
  const [verified, setVerified] = useState(false);
  const [verifying, setVerifying] = useState(() => Boolean(getAdminSession()?.token));

  const [studentId, setStudentId] = useState('');
  const [passcode, setPasscode] = useState('');
  const [loginError, setLoginError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const nowSlot = useMemo(() => getCurrentBeirutSlot(), []);
  const [selectedDay, setSelectedDay] = useState(nowSlot.dayKey);
  const [slotModal, setSlotModal] = useState(null); // { dayLabel, slotLabel, freeMembers }

  const [eventModal, setEventModal] = useState(null); // { mode: 'add' | 'edit', id?, form }
  const [eventSaving, setEventSaving] = useState(false);
  const [deleteEventTarget, setDeleteEventTarget] = useState(null);

  function handleUnauthorized(msg = 'انتهت صلاحية الجلسة، يرجى إعادة تسجيل الدخول.') {
    logoutAdminSession();
    clearArchiveData();
    setSession(null);
    setVerified(false);
    showToast(msg, 'error');
  }

  useEffect(() => {
    if (!session?.token) {
      setVerified(false);
      setVerifying(false);
      return undefined;
    }
    if (verified) {
      setVerifying(false);
      return undefined;
    }

    let active = true;
    setVerifying(true);
    verifyAdminToken(session.token).then((valid) => {
      if (!active) return;
      if (valid === true) {
        setVerified(true);
        setVerifying(false);
      } else {
        if (valid === false) {
          clearAdminSession();
          setSession(null);
        } else {
          setLoginError('تعذر الاتصال بالخادم للتحقق من الجلسة.');
        }
        setVerified(false);
        setVerifying(false);
      }
    });

    return () => {
      active = false;
    };
  }, [session?.token, verified]);

  useEffect(() => {
    if (verified && session?.token && !loaded) {
      loadArchiveData(session.token, handleUnauthorized);
    }
  }, [verified, session?.token, loaded, loadArchiveData]);

  async function handleLoginSubmit(e) {
    e.preventDefault();
    setLoginError('');
    setSubmitting(true);
    try {
      const data = await postAction({
        action: 'admin_login',
        studentId: studentId.trim(),
        passcode: passcode.trim(),
      });
      if (data?.status === 'success' && data.adminToken) {
        const adminName = data.adminName || 'مشرف الأرشيف';
        setAdminSession(adminName, data.adminToken);
        setVerified(true);
        setSession({ adminName, token: data.adminToken });
        setStudentId('');
        setPasscode('');
        showToast(`مرحباً، ${adminName}`, 'success');
      } else {
        setLoginError(data?.message || 'بيانات الدخول غير صحيحة.');
      }
    } catch {
      setLoginError('تعذر الاتصال بالخادم، تأكد من إعداد VITE_SCRIPT_URL واتصالك بالإنترنت.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await logoutAdminSession();
    clearArchiveData();
    setSession(null);
    setVerified(false);
  }

  const activeMembers = useMemo(
    () => members.filter((m) => String(m['الحالة'] || 'نشط').trim() === 'نشط'),
    [members]
  );

  const availableNowCount = useMemo(() => {
    if (nowSlot.slotIndex === null || nowSlot.isWeekendOrOff) return activeMembers.length;
    return getAvailableMembersForSlot(activeMembers, nowSlot.dayKey, nowSlot.slotIndex).length;
  }, [activeMembers, nowSlot]);

  const slotCounts = useMemo(() => {
    return SCHEDULE_SLOTS.map((slot) => {
      const freeMembers = getAvailableMembersForSlot(activeMembers, selectedDay, slot.index);
      return { ...slot, count: freeMembers.length, freeMembers };
    });
  }, [activeMembers, selectedDay]);

  const maxCount = Math.max(1, ...slotCounts.map((s) => s.count));

  useCardStagger(scopeRef, '.js-home-card', [verified, loading]);

  async function handleEventSubmit(e) {
    e.preventDefault();
    if (!eventModal || !session?.token) return;
    setEventSaving(true);
    try {
      const isEdit = eventModal.mode === 'edit';
      const res = await postAction({
        action: isEdit ? 'edit_event' : 'add_event',
        adminToken: session.token,
        ...(isEdit ? { id: eventModal.id } : {}),
        ...eventModal.form,
      });
      if (res?.status === 'unauthorized') {
        handleUnauthorized();
        return;
      }
      if (res?.status === 'success') {
        showToast(isEdit ? 'تم تحديث الاستحقاق.' : 'تمت إضافة الاستحقاق للرزنامة.', 'success');
        setEventModal(null);
        await loadArchiveData(session.token, handleUnauthorized);
      } else {
        showToast(res?.message || 'تعذر الحفظ.', 'error');
      }
    } catch {
      showToast('تعذر الاتصال بالخادم.', 'error');
    } finally {
      setEventSaving(false);
    }
  }

  async function handleDeleteEvent() {
    if (!deleteEventTarget || !session?.token) return;
    const id = deleteEventTarget.id;
    setDeleteEventTarget(null);
    try {
      const res = await postAction({ action: 'delete_event', adminToken: session.token, id });
      if (res?.status === 'unauthorized') {
        handleUnauthorized();
        return;
      }
      if (res?.status === 'success') {
        showToast('تم حذف الاستحقاق.', 'success');
        await loadArchiveData(session.token, handleUnauthorized);
      }
    } catch {
      showToast('تعذر الحذف.', 'error');
    }
  }

  const isAuthenticated = Boolean(session?.token) && verified;

  return (
    <Layout isAuthenticated={isAuthenticated} adminName={session?.adminName} onLogout={handleLogout}>
      {verifying ? (
        <div className="min-h-[65vh] flex flex-col items-center justify-center gap-3 text-xs text-slate-400">
          <div className="w-8 h-8 rounded-full border-2 border-gold-500 border-t-transparent animate-spin" />
          <span>جاري التحقق من الجلسة...</span>
        </div>
      ) : !isAuthenticated ? (
        <div className="min-h-[70vh] flex items-center justify-center py-6">
          <SpotlightCard className="w-full max-w-md rounded-3xl">
            <div className="p-7 sm:p-9 rounded-3xl border border-amber-900/10 dark:border-[#1e293b] bg-white/90 dark:bg-[#0c1427]/95 backdrop-blur-md shadow-2xl space-y-6">
              <div className="text-center space-y-2.5">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-gold-500/10 border border-gold-500/20 flex items-center justify-center text-gold-500">
                  <ShieldCheck className="w-7 h-7" />
                </div>
                <h1 className="text-xl font-black text-slate-900 dark:text-white">
                  <BlurTextReveal text="بوابة أرشيف نادي الوفاء" delay={0.05} stagger={0.05} />
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  سجل داخلي خاص بالإدارة — أدخل بياناتك المعتمدة للمتابعة.
                </p>
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                    المعرف الجامعي *
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      placeholder="42130000"
                      className="w-full text-xs p-3.5 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-gold-500 font-mono text-left"
                    />
                    <User className="w-4 h-4 text-slate-400 absolute top-3.5 right-3 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                    الرمز السري *
                  </label>
                  <div className="relative">
                    <input
                      type="password"
                      required
                      dir="ltr"
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      placeholder="••••••••"
                      className="w-full text-xs p-3.5 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-gold-500 font-mono text-left"
                    />
                    <Lock className="w-4 h-4 text-slate-400 absolute top-3.5 right-3 pointer-events-none" />
                  </div>
                </div>

                {loginError && (
                  <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs text-center font-medium">
                    {loginError}
                  </div>
                )}

                <MagneticButton strength={0.18} className="w-full">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 rounded-xl bg-clubNavy-light dark:bg-gold-500 text-white dark:text-slate-950 font-bold text-xs flex items-center justify-center gap-2 hover:opacity-95 transition shadow-md cursor-pointer disabled:opacity-60"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>{submitting ? 'جاري التحقق...' : 'دخول إلى الأرشيف'}</span>
                  </button>
                </MagneticButton>
              </form>
            </div>
          </SpotlightCard>
        </div>
      ) : (
        <div ref={scopeRef} className="space-y-6 sm:space-y-8">
          {/* Minimalist Admin Greeting */}
          <div className="js-home-card flex items-center justify-between px-1">
            <div>
              <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                مرحباً، {session?.adminName || 'مشرف الأرشيف'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                نظرة سريعة على حالة الأرشيف والأعضاء المتاحين الآن
              </p>
            </div>
          </div>

          {/* Top Minimalist Card: Active Members */}
          <SpotlightCard className="js-home-card rounded-3xl">
            <Link
              to="/members?filter=active"
              className="service-card p-6 sm:p-7 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[11px] font-bold text-gold-600 dark:text-gold-400">
                    الأعضاء النشطون
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-0.5">
                    {loading && !loaded ? '...' : `${activeMembers.length} عضو نشط`}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {nowSlot.isWeekendOrOff
                      ? 'اضغط لعرض قائمة الأعضاء النشطين والتواصل المباشر معهم'
                      : `متاح الآن في هذه الفترة: ${availableNowCount} عضو — اضغط لعرضهم والتواصل`}
                  </p>
                </div>
              </div>

              <span className="self-start sm:self-center px-4 py-2 rounded-full bg-clubNavy-light dark:bg-gold-500 text-white dark:text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-sm">
                <span>عرض الأعضاء</span>
                <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
              </span>
            </Link>
          </SpotlightCard>

          {/* Availability Bar Chart (6 Periods) */}
          <section className="js-home-card p-6 sm:p-8 rounded-3xl border border-amber-900/10 dark:border-[#152033] bg-white/85 dark:bg-[#0a0f1d]/90 backdrop-blur-md shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-[11px] font-bold text-gold-500">توزيع أوقات الفراغ</span>
                <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5">
                  الأعضاء المتوفرون حسب الفترات الجامعية
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  اضغط على أي عمود لعرض أسماء المتوفرين في تلك الفترة والتواصل معهم عبر واتساب
                </p>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {SCHEDULE_DAYS.map((d) => {
                  const active = selectedDay === d.key;
                  return (
                    <button
                      key={d.key}
                      type="button"
                      onClick={() => setSelectedDay(d.key)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                        active
                          ? 'bg-clubNavy-light dark:bg-gold-500 text-white dark:text-slate-950 shadow-sm'
                          : 'bg-slate-100 dark:bg-[#131e3a] text-slate-600 dark:text-slate-300 hover:border-gold-500/40 border border-transparent'
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4">
              <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-56 border-b border-slate-200 dark:border-slate-800 pb-2">
                {slotCounts.map((slot) => {
                  const heightPct = slot.count === 0 ? 6 : Math.max(14, Math.round((slot.count / maxCount) * 100));
                  const dayObj = SCHEDULE_DAYS.find((d) => d.key === selectedDay);
                  return (
                    <button
                      key={slot.index}
                      type="button"
                      onClick={() =>
                        setSlotModal({
                          dayLabel: dayObj?.label || '',
                          slotLabel: slot.label,
                          freeMembers: slot.freeMembers,
                        })
                      }
                      className="h-full flex flex-col items-center justify-end group cursor-pointer focus:outline-none"
                    >
                      <span className="text-xs sm:text-sm font-black font-mono text-slate-800 dark:text-gold-400 mb-1.5 group-hover:scale-110 transition-transform">
                        {slot.count}
                      </span>
                      <div className="w-full max-w-[52px] h-full flex items-end justify-center">
                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-full rounded-t-2xl transition-all duration-500 ${
                            slot.count > 0
                              ? 'bg-gradient-to-t from-gold-600 to-gold-400 group-hover:brightness-110 shadow-md shadow-amber-500/15'
                              : 'bg-slate-200 dark:bg-slate-800/70'
                          }`}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-6 gap-2 sm:gap-4 pt-2.5 text-center">
                {slotCounts.map((slot) => (
                  <span
                    key={slot.index}
                    dir="ltr"
                    className="text-[9px] sm:text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400 leading-tight"
                  >
                    {slot.label}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Minimalist Milestones Calendar */}
          <section className="js-home-card p-6 sm:p-8 rounded-3xl border border-amber-900/10 dark:border-[#152033] bg-white/85 dark:bg-[#0a0f1d]/90 backdrop-blur-md shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gold-500/10 border border-gold-500/20 text-gold-500 flex items-center justify-center shrink-0">
                  <CalendarDays className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                    رزنامة الاستحقاقات والمناسبات
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    متابعة المواعيد والمهام القادمة للنادي
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEventModal({ mode: 'add', form: INITIAL_EVENT_FORM })}
                className="self-start sm:self-auto px-4 py-2 rounded-full bg-clubNavy-light dark:bg-gold-500 text-white dark:text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-sm hover:opacity-95 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة استحقاق</span>
              </button>
            </div>

            {calendar.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                لا توجد استحقاقات مسجلة في الرزنامة حالياً.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {calendar.map((ev) => {
                  const id = ev['المعرف'];
                  const title = ev['عنوان الاستحقاق'] || 'استحقاق';
                  const date = ev['التاريخ'] || '';
                  const type = ev['النوع'] || 'استحقاق';
                  const owner = ev['المسؤول'] || '';
                  const status = ev['الحالة'] || 'قادم';
                  const notes = ev['ملاحظات'] || '';

                  return (
                    <div
                      key={id || title}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0c1427] flex items-start justify-between gap-3 hover:border-gold-500/40 transition"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                              EVENT_STATUS_STYLES[status] || EVENT_STATUS_STYLES['قادم']
                            }`}
                          >
                            {status}
                          </span>
                          <span className="text-[10px] font-semibold text-gold-600 dark:text-gold-400">
                            {type}
                          </span>
                          {date && (
                            <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>{date}</span>
                            </span>
                          )}
                        </div>
                        <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                          {title}
                        </h3>
                        {(owner || notes) && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                            {owner ? `المسؤول: ${owner}` : ''}
                            {owner && notes ? ' • ' : ''}
                            {notes}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setEventModal({
                              mode: 'edit',
                              id,
                              form: { title, date, type, owner, status, notes },
                            })
                          }
                          className="p-1.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-gold-500 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteEventTarget({ id, title })}
                          className="p-1.5 rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-600 hover:text-white cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Available Members in Clicked Slot Modal */}
      {slotModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSlotModal(null);
          }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1427] p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  المتوفرون يوم {slotModal.dayLabel}
                </h3>
                <p dir="ltr" className="text-xs font-mono text-gold-500 mt-0.5 text-right">
                  {slotModal.slotLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSlotModal(null)}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-2.5 custom-scrollbar">
              {slotModal.freeMembers.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  لا يوجد أعضاء متاحون في هذه الفترة.
                </p>
              ) : (
                slotModal.freeMembers.map((m) => {
                  const waUrl = getDirectWhatsAppUrl(m['رقم الهاتف']);
                  return (
                    <div
                      key={m['المعرف'] || m['الاسم الكامل']}
                      className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111b33] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                          {m['الاسم الكامل']}
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {m['الاختصاص والسنة'] || 'عضو'}
                          {m['المواهب والملاحظات'] ? ` • ${m['المواهب والملاحظات']}` : ''}
                        </p>
                      </div>
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 transition"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>واتساب</span>
                        </a>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Milestone Modal */}
      {eventModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEventModal(null);
          }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1427] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {eventModal.mode === 'edit' ? 'تعديل الاستحقاق' : 'إضافة استحقاق للرزنامة'}
              </h3>
              <button
                type="button"
                onClick={() => setEventModal(null)}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEventSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">عنوان الاستحقاق / المناسبة *</label>
                <input
                  type="text"
                  required
                  value={eventModal.form.title}
                  onChange={(e) =>
                    setEventModal((p) => ({ ...p, form: { ...p.form, title: e.target.value } }))
                  }
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">التاريخ</label>
                  <input
                    type="date"
                    value={eventModal.form.date}
                    onChange={(e) =>
                      setEventModal((p) => ({ ...p, form: { ...p.form, date: e.target.value } }))
                    }
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">الحالة</label>
                  <select
                    value={eventModal.form.status}
                    onChange={(e) =>
                      setEventModal((p) => ({ ...p, form: { ...p.form, status: e.target.value } }))
                    }
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  >
                    {['قادم', 'قيد العمل', 'منجز', 'مؤجل'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">النوع</label>
                  <input
                    type="text"
                    value={eventModal.form.type}
                    onChange={(e) =>
                      setEventModal((p) => ({ ...p, form: { ...p.form, type: e.target.value } }))
                    }
                    placeholder="اجتماع / فعالية / تسليم"
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">المسؤول</label>
                  <input
                    type="text"
                    value={eventModal.form.owner}
                    onChange={(e) =>
                      setEventModal((p) => ({ ...p, form: { ...p.form, owner: e.target.value } }))
                    }
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">ملاحظات</label>
                <textarea
                  rows={2}
                  value={eventModal.form.notes}
                  onChange={(e) =>
                    setEventModal((p) => ({ ...p, form: { ...p.form, notes: e.target.value } }))
                  }
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEventModal(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={eventSaving}
                  className="px-5 py-2 rounded-xl bg-gold-500 text-slate-950 font-bold cursor-pointer disabled:opacity-60"
                >
                  {eventSaving ? 'جاري الحفظ...' : 'حفظ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DeleteConfirmModal
        isOpen={Boolean(deleteEventTarget)}
        message={deleteEventTarget ? `حذف "${deleteEventTarget.title}" من الرزنامة؟` : ''}
        onCancel={() => setDeleteEventTarget(null)}
        onConfirm={handleDeleteEvent}
      />

      {isAuthenticated && (
        <AIAssistant
          token={session.token}
          adminName={session?.adminName}
          onUnauthorized={handleUnauthorized}
        />
      )}
    </Layout>
  );
}
