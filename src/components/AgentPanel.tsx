import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { AgentMessage } from '../types';

interface AgentPanelProps {
  isOpen: boolean;
  onClose: () => void;
  messages: AgentMessage[];
  onSendCommand: (text: string, isVoice?: boolean) => Promise<void>;
  isProcessing: boolean;
  autoCheckout: boolean;
  onToggleAutoCheckout: (v: boolean) => void;
  voiceReplyEnabled: boolean;
  onToggleVoiceReply: (v: boolean) => void;
}

const QUICK_PROMPTS = [
  {
    label: '🍕 2 Paneer Pizza & 1 Coke order karo',
    command: '2 paneer tikka pizza aur 1 coke add karo aur best coupon lagao',
  },
  {
    label: '🌶️ Teekha veg under ₹300 dikhao',
    command: 'Mujhe kuch teekha veg khana hai 300 ke andar dikhao',
  },
  {
    label: '⚡ Order dinner for 2 under ₹700',
    command: 'Order veg dinner for 2 under 700 and apply best coupon',
  },
  {
    label: '🚀 Place order to Office (Express)',
    command: 'Set address to office, express delivery, pay via UPI and place my order',
  },
  {
    label: '📍 Track my order',
    command: 'Where is my order? Track it now',
  },
];

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const AgentPanel: React.FC<AgentPanelProps> = ({
  isOpen,
  onClose,
  messages,
  onSendCommand,
  isProcessing,
  autoCheckout,
  onToggleAutoCheckout,
  voiceReplyEnabled,
  onToggleVoiceReply,
}) => {
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechLang, setSpeechLang] = useState<'en-IN' | 'hi-IN'>('hi-IN');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isProcessing, isOpen]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const toggleListening = () => {
    setSpeechError(null);
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSpeechError('Voice recognition requires Chrome, Edge, or Safari. Type below anytime!');
      return;
    }

    try {
      const recognition: SpeechRecognitionInstance = new SpeechRecognition();
      recognition.lang = speechLang;
      recognition.interimResults = true;
      recognition.continuous = false;

      let finalText = '';

      recognition.onresult = (event: any) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalText += transcript + ' ';
          } else {
            interim += transcript;
          }
        }
        setInterimTranscript(interim || finalText);
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        setInterimTranscript('');
        if (event.error === 'not-allowed') {
          setSpeechError('Microphone permission denied. Please allow mic access or type your command.');
        } else if (event.error !== 'aborted') {
          setSpeechError(`Mic issue (${event.error}). You can type or tap a quick command below.`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        const trimmed = finalText.trim();
        setInterimTranscript('');
        if (trimmed) {
          onSendCommand(trimmed, true);
        }
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setSpeechError('Could not start microphone. Please type your command.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isProcessing) return;
    setInput('');
    await onSendCommand(trimmed, false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-zinc-200/80 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-xl shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-200/80 dark:border-zinc-800 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-rose-600 text-white shadow-md shadow-orange-500/25">
            <Bot className="h-5 w-5" />
            <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white dark:border-zinc-950 bg-emerald-500" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="font-display text-base font-bold text-zinc-900 dark:text-white">
                ZestAgent AI
              </h2>
              <span className="rounded-full bg-orange-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                Autonomous
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Speak in Hindi, Hinglish, or English
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onToggleVoiceReply(!voiceReplyEnabled)}
            title={voiceReplyEnabled ? 'Mute voice replies' : 'Enable voice replies'}
            className={`rounded-xl p-2 text-xs transition ${
              voiceReplyEnabled
                ? 'bg-orange-500/10 text-orange-600 dark:text-orange-400'
                : 'text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            {voiceReplyEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Autonomous Controls Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/80 dark:bg-zinc-900/50 px-5 py-2.5">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
          <button
            type="button"
            role="switch"
            aria-checked={autoCheckout}
            onClick={() => onToggleAutoCheckout(!autoCheckout)}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              autoCheckout ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                autoCheckout ? 'translate-x-4.5' : 'translate-x-1'
              }`}
            />
          </button>
          <span className="flex items-center gap-1">
            <Zap className={`h-3.5 w-3.5 ${autoCheckout ? 'text-emerald-500' : 'text-zinc-400'}`} />
            Auto-Place Order
          </span>
        </label>

        <div className="flex items-center rounded-lg bg-zinc-200/70 dark:bg-zinc-800 p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setSpeechLang('hi-IN')}
            className={`rounded-md px-2 py-1 transition ${
              speechLang === 'hi-IN'
                ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-xs'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            हिन्दी / HI
          </button>
          <button
            type="button"
            onClick={() => setSpeechLang('en-IN')}
            className={`rounded-md px-2 py-1 transition ${
              speechLang === 'en-IN'
                ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-xs'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            EN
          </button>
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-gradient-to-br from-orange-500 to-rose-500 text-white shadow-sm'
                  : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 border border-zinc-200/70 dark:border-zinc-800'
              }`}
            >
              {msg.isVoice && msg.role === 'user' && (
                <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-white/80">
                  <Mic className="h-3 w-3" /> Voice Command
                </div>
              )}
              <p>{msg.text}</p>

              {/* Autonomous Tool Execution Trace */}
              {msg.steps && msg.steps.length > 0 && (
                <div className="mt-3 space-y-1.5 border-t border-zinc-200/80 dark:border-zinc-800 pt-2.5">
                  <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    <Sparkles className="h-3 w-3 text-orange-500" />
                    Agent Actions
                  </div>
                  {msg.steps.map((step) => (
                    <div
                      key={step.id}
                      className="flex items-start gap-2 rounded-xl bg-white/80 dark:bg-zinc-950/70 px-2.5 py-1.5 text-xs border border-zinc-200/60 dark:border-zinc-800/80"
                    >
                      {step.status === 'running' ? (
                        <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-orange-500" />
                      ) : (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-zinc-800 dark:text-zinc-100">
                          {step.label}
                        </div>
                        <div className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                          {step.detail}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <span className="mt-1 px-1 text-[10px] text-zinc-400">{msg.timestamp}</span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Quick Suggestions */}
      <div className="border-t border-zinc-100 dark:border-zinc-800/80 px-4 pt-2.5 pb-1">
        <div className="flex gap-1.5 overflow-x-auto pb-2 no-scrollbar">
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp.label}
              type="button"
              disabled={isProcessing}
              onClick={() => onSendCommand(qp.command, false)}
              className="shrink-0 rounded-full border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-orange-400 hover:bg-orange-50/70 dark:hover:bg-orange-500/10 transition disabled:opacity-50"
            >
              {qp.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Voice Feedback Banner */}
      {(isListening || interimTranscript || speechError) && (
        <div className="mx-4 mb-2 rounded-xl border border-orange-200 dark:border-orange-900/50 bg-orange-50 dark:bg-orange-950/30 px-3.5 py-2.5">
          {isListening ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex items-center gap-0.5 h-6">
                  <span className="wave-bar w-1 rounded-full bg-orange-500" style={{ animationDelay: '0ms' }} />
                  <span className="wave-bar w-1 rounded-full bg-orange-500" style={{ animationDelay: '150ms' }} />
                  <span className="wave-bar w-1 rounded-full bg-rose-500" style={{ animationDelay: '300ms' }} />
                  <span className="wave-bar w-1 rounded-full bg-orange-500" style={{ animationDelay: '450ms' }} />
                </div>
                <span className="text-xs font-medium text-orange-800 dark:text-orange-200">
                  {interimTranscript || (speechLang === 'hi-IN' ? 'सुन रहा हूँ... बोलिए' : 'Listening... speak now')}
                </span>
              </div>
              <button
                type="button"
                onClick={toggleListening}
                className="text-xs font-bold text-rose-600 hover:underline"
              >
                Stop
              </button>
            </div>
          ) : (
            <p className="text-xs text-rose-600 dark:text-rose-400">{speechError}</p>
          )}
        </div>
      )}

      {/* Input & Voice Mic Bar */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4"
      >
        <button
          type="button"
          onClick={toggleListening}
          disabled={!speechSupported && !isListening}
          title={speechSupported ? 'Speak your food order' : 'Speech API unavailable in this browser'}
          className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition ${
            isListening
              ? 'bg-rose-600 text-white shadow-lg shadow-rose-500/30'
              : 'bg-orange-500/10 text-orange-600 dark:text-orange-400 hover:bg-orange-500/20'
          }`}
        >
          {isListening && (
            <span className="animate-pulse-ring absolute inset-0 rounded-2xl bg-rose-500/40" />
          )}
          {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            speechLang === 'hi-IN'
              ? 'बोलें या लिखें: "2 बिरयानी ऑर्डर करो"...'
              : 'Ask ZestAgent: "Order 2 masala dosa"...'
          }
          className="flex-1 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-4 py-2.5 text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:border-orange-500 focus:outline-none"
        />

        <button
          type="submit"
          disabled={!input.trim() || isProcessing}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-zinc-900 dark:bg-orange-500 text-white hover:opacity-90 transition disabled:opacity-40"
        >
          {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
};
