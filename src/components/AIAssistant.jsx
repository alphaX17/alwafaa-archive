import { useEffect, useRef, useState } from 'react';
import { Mic, Send, Sparkles, X } from 'lucide-react';
import { postAction } from '../api/client';
import { sanitizeExternalUrl } from '../utils/security';

const MAX_PROMPT_CHARS = 800;

function extractSpeechTranscript(results) {
  let finalText = '';
  let interimText = '';
  let lastFinal = '';

  for (let i = 0; i < results.length; i += 1) {
    const chunk = String(results[i]?.[0]?.transcript || '').trim();
    if (!chunk) continue;
    if (results[i].isFinal) {
      // Android Chrome sometimes repeats or emits cumulative final chunks
      if (chunk === lastFinal || (finalText && finalText.endsWith(chunk))) {
        continue;
      }
      if (lastFinal && chunk.startsWith(lastFinal)) {
        finalText = `${finalText.slice(0, finalText.length - lastFinal.length)}${chunk}`.trim();
      } else {
        finalText = finalText ? `${finalText} ${chunk}` : chunk;
      }
      lastFinal = chunk;
    } else {
      interimText = interimText ? `${interimText} ${chunk}` : chunk;
    }
  }

  return { finalText, interimText };
}

function renderFormattedReply(rawText) {
  const lines = String(rawText || '').split('\n');
  const tokenRegex =
    /(https:\/\/[^\s<>"'`]+|[a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9._-]+|\*\*[^*]+\*\*)/g;

  return lines.map((line, lineIdx) => {
    const parts = [];
    let lastIndex = 0;
    let match;
    tokenRegex.lastIndex = 0;

    while ((match = tokenRegex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push(line.slice(lastIndex, match.index));
      }
      const token = match[0];
      if (token.startsWith('https://')) {
        const safeHref = sanitizeExternalUrl(token);
        if (safeHref) {
          parts.push(
            <a
              key={`${lineIdx}-${match.index}`}
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="text-gold-500 hover:underline font-bold break-all"
            >
              {token}
            </a>
          );
        } else {
          parts.push(token);
        }
      } else if (token.includes('@') && !token.startsWith('**')) {
        parts.push(
          <a
            key={`${lineIdx}-${match.index}`}
            href={`mailto:${token}`}
            className="text-gold-500 hover:underline font-bold"
          >
            {token}
          </a>
        );
      } else if (token.startsWith('**') && token.endsWith('**')) {
        parts.push(<strong key={`${lineIdx}-${match.index}`}>{token.slice(2, -2)}</strong>);
      } else {
        parts.push(token);
      }
      lastIndex = tokenRegex.lastIndex;
    }

    if (lastIndex < line.length) {
      parts.push(line.slice(lastIndex));
    }

    return (
      <span key={lineIdx}>
        {parts}
        {lineIdx < lines.length - 1 && <br />}
      </span>
    );
  });
}

export default function AIAssistant({ token, adminName = '', onUnauthorized }) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [messages, setMessages] = useState([]);
  const [speechSupported, setSpeechSupported] = useState(false);

  const historyRef = useRef([]);
  const recognitionRef = useRef(null);
  const shouldRecordRef = useRef(false);
  const sessionPrefixRef = useRef('');
  const currentFinalRef = useRef('');
  const restartTimerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    setSpeechSupported(true);

    const rec = new SpeechRecognition();
    rec.lang = 'ar-LB';
    rec.continuous = true;
    rec.interimResults = true;

    rec.onstart = () => {
      currentFinalRef.current = '';
      setIsRecording(true);
    };
    rec.onresult = (event) => {
      const { finalText, interimText } = extractSpeechTranscript(event.results);
      currentFinalRef.current = finalText;
      const combined = [sessionPrefixRef.current, finalText, interimText].filter(Boolean).join(' ').trim();
      setInput(combined.slice(0, MAX_PROMPT_CHARS));
    };
    rec.onerror = (e) => {
      const fatalErrors = ['not-allowed', 'service-not-allowed', 'audio-capture'];
      if (fatalErrors.includes(e.error)) {
        shouldRecordRef.current = false;
        setIsRecording(false);
      }
    };
    rec.onend = () => {
      if (currentFinalRef.current) {
        sessionPrefixRef.current = [sessionPrefixRef.current, currentFinalRef.current]
          .filter(Boolean)
          .join(' ')
          .trim();
        currentFinalRef.current = '';
      }
      if (shouldRecordRef.current) {
        clearTimeout(restartTimerRef.current);
        restartTimerRef.current = setTimeout(() => {
          if (!shouldRecordRef.current) return;
          try {
            rec.start();
          } catch {
            shouldRecordRef.current = false;
            setIsRecording(false);
          }
        }, 120);
      } else {
        setIsRecording(false);
      }
    };

    recognitionRef.current = rec;
    return () => {
      shouldRecordRef.current = false;
      clearTimeout(restartTimerRef.current);
      try {
        rec.stop();
      } catch {}
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      if (window.innerWidth >= 640) inputRef.current?.focus();
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else if (recognitionRef.current && (isRecording || shouldRecordRef.current)) {
      shouldRecordRef.current = false;
      clearTimeout(restartTimerRef.current);
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsRecording(false);
    }
  }, [isOpen, isRecording]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isBusy]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [input, isOpen]);

  if (!token) return null;

  function toggleVoice() {
    if (!recognitionRef.current) return;
    if (!isRecording && !shouldRecordRef.current) {
      try {
        shouldRecordRef.current = true;
        sessionPrefixRef.current = inputRef.current?.value?.trim() || '';
        currentFinalRef.current = '';
        recognitionRef.current.start();
      } catch {
        shouldRecordRef.current = false;
        setIsRecording(false);
      }
    } else {
      shouldRecordRef.current = false;
      clearTimeout(restartTimerRef.current);
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsRecording(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const userPrompt = input.trim();
    if (!userPrompt || isBusy) return;

    setMessages((prev) => [...prev, { id: Date.now(), isUser: true, text: userPrompt }]);
    setInput('');
    sessionPrefixRef.current = '';
    currentFinalRef.current = '';
    if (recognitionRef.current && (isRecording || shouldRecordRef.current)) {
      shouldRecordRef.current = false;
      clearTimeout(restartTimerRef.current);
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsRecording(false);
    }
    setIsBusy(true);

    const nextHistory = [
      ...historyRef.current,
      { role: 'user', parts: [{ text: userPrompt }] },
    ].slice(-4);
    historyRef.current = nextHistory;

    try {
      const data = await postAction({
        action: 'ask_ai',
        adminToken: token,
        prompt: userPrompt,
        history: nextHistory.slice(0, -1),
      });

      if (data?.status === 'unauthorized') {
        onUnauthorized?.();
        return;
      }

      if (data?.status === 'success' && data.reply) {
        setMessages((prev) => [...prev, { id: Date.now() + 1, isUser: false, text: data.reply }]);
        historyRef.current = [
          ...nextHistory,
          { role: 'model', parts: [{ text: data.reply }], sig: data.turnSig || '' },
        ].slice(-4);
      } else {
        historyRef.current = nextHistory.slice(0, -1);
        setMessages((prev) => [
          ...prev,
          { id: Date.now() + 1, isUser: false, text: data?.message || 'تعذر الاتصال بالمساعد الذكي.' },
        ]);
      }
    } catch {
      historyRef.current = nextHistory.slice(0, -1);
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, isUser: false, text: 'تعذر الاتصال بالخادم، يرجى المحاولة مجدداً.' },
      ]);
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <>
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition-opacity"
        />
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="مساعد الأرشيف الذكي"
        className="fixed bottom-5 left-5 z-50 flex items-center gap-2 px-5 py-2.5 rounded-full border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0e1726]/95 backdrop-blur-md text-slate-900 dark:text-white text-xs font-bold shadow-2xl hover:scale-105 active:scale-95 transition-all cursor-pointer"
      >
        <Sparkles className="w-4 h-4 text-gold-500" />
        <span>مساعد الأرشيف AI</span>
      </button>

      {isOpen && (
        <div className="fixed bottom-16 left-4 sm:bottom-20 sm:left-6 z-50 flex flex-col items-start pointer-events-none">
          <div className="pointer-events-auto mb-3 w-[calc(100vw-2rem)] sm:w-[390px] max-w-sm h-[70dvh] sm:h-[490px] max-h-[550px] rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1427] shadow-2xl flex flex-col overflow-hidden">
            <div className="p-3.5 bg-slate-100 dark:bg-[#0e1726] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-gold-500/15 text-gold-500 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    مساعد الأرشيف الذكي
                  </h3>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>متصل مباشرة ببيانات الأرشيف الحية</span>
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-full text-slate-500 hover:text-rose-500 hover:bg-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              data-lenis-prevent
              className="flex-1 p-3.5 space-y-3 overflow-y-auto text-xs leading-relaxed custom-scrollbar"
            >
              <div className="p-3.5 rounded-2xl rounded-tr-none bg-slate-100 dark:bg-[#131e3a] text-slate-800 dark:text-slate-200 border border-slate-200/50 dark:border-slate-800">
                {adminName ? `أهلاً بك ${adminName}! ` : 'أهلاً بك! '}أنا مطّلع لحظياً على كل الأعضاء، جداول فراغهم، مواهبهم، الأغراض، الأفكار، والرزنامة. اسألني أي سؤال!
              </div>

              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={msg.isUser ? 'flex justify-end' : 'flex items-start gap-2 max-w-[92%]'}
                >
                  <div
                    className={
                      msg.isUser
                        ? 'p-3 rounded-2xl rounded-tl-none bg-clubNavy-light dark:bg-gold-500 text-white dark:text-slate-950 font-medium'
                        : 'p-3 rounded-2xl rounded-tr-none bg-slate-100 dark:bg-[#131e3a] text-slate-800 dark:text-slate-200 border border-slate-200/50 dark:border-slate-800'
                    }
                  >
                    {msg.isUser ? msg.text : renderFormattedReply(msg.text)}
                  </div>
                </div>
              ))}

              {isBusy && (
                <div className="flex items-center gap-2 text-slate-400 text-[11px] p-2">
                  <span className="inline-block w-2 h-2 rounded-full bg-gold-500 animate-ping" />
                  <span>جاري البحث في الأرشيف...</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-2.5 bg-slate-50 dark:bg-[#080e1c] border-t border-slate-200 dark:border-slate-800 flex items-end gap-2 shrink-0"
            >
              <textarea
                ref={inputRef}
                data-lenis-prevent
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    handleSubmit(e);
                  }
                }}
                maxLength={MAX_PROMPT_CHARS}
                disabled={isBusy}
                placeholder="مثال: من متاح يوم الثلاثاء الساعة 11؟"
                required
                className="flex-1 text-xs py-2.5 px-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-gold-500 resize-none max-h-32 overflow-y-auto custom-scrollbar"
              />
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleVoice}
                  className={`p-2.5 rounded-full transition shrink-0 cursor-pointer ${
                    isRecording
                      ? 'bg-rose-500 text-white animate-pulse'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-gold-500'
                  }`}
                >
                  <Mic className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                disabled={isBusy}
                className="p-2.5 rounded-full bg-[#0d172a] dark:bg-gold-500 text-white dark:text-slate-950 hover:opacity-90 transition shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
