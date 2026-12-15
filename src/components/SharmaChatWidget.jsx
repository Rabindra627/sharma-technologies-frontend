"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import ChatSupportAvatar from "@/components/ChatSupportAvatar";
import RichTextDisplay from "@/app/dashboard/RichTextDisplay";
import RichTextEditor from "@/app/dashboard/RichTextEditor";
import { getRichTextText } from "@/lib/richText";
import { usePublicTranslation } from "@/app/PublicLanguageContext";
import {
  FaMicrophone,
  FaPaperPlane,
  FaRobot,
  FaStop,
  FaTimes,
} from "react-icons/fa";

function formatTime(value, locale) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
}

export default function SharmaChatWidget() {
  const { language, locale, t } = usePublicTranslation();
  const reduceMotion = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [conversation, setConversation] = useState(null);
  const [authStatus, setAuthStatus] = useState("loading");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const messageRef = useRef("");
  const endOfMessagesRef = useRef(null);
  const recognitionRef = useRef(null);
  const voiceBaseMessageRef = useRef("");
  const voiceTranscriptRef = useRef("");
  const sendVoiceOnEndRef = useRef(false);
  const sendingRef = useRef(false);
  const latestChatDetailsRef = useRef({ conversation, name, email });
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");

  function translateChatError(message) {
    const lengthError = message.match(
      /^Your message must be between 1 and (\d+) characters\.$/
    );
    if (lengthError) {
      return t("Your message must be between 1 and {max} characters.", {
        max: lengthError[1],
      });
    }

    return t(message);
  }

  useEffect(() => {
    latestChatDetailsRef.current = { conversation, name, email };
  }, [conversation, email, name]);

  function updateMessage(value) {
    messageRef.current = value;
    setMessage(value);
  }

  useEffect(
    () => () => {
      sendVoiceOnEndRef.current = false;
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      recognition?.abort();
    },
    []
  );

  useEffect(() => {
    if (!isOpen && recognitionRef.current) {
      sendVoiceOnEndRef.current = false;
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      recognition.abort();
      setIsListening(false);
    }
  }, [isOpen]);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store", credentials: "include" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Unable to check your sign-in status.");
        }
        if (active) {
          setAuthStatus(result.user ? "authenticated" : "anonymous");
        }
      })
      .catch((authError) => {
        if (active) {
          console.error("Chatbot sign-in lookup failed:", authError);
          setAuthStatus("anonymous");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/chatbot", { cache: "no-store", credentials: "include" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.error || "Unable to load your conversation.");
        }
        if (active && result.data) {
          setConversation(result.data);
          setName(result.data.visitorName);
          setEmail(result.data.visitorEmail);
        }
      })
      .catch((loadError) => {
        if (active) {
          console.error("Chatbot conversation lookup failed:", loadError);
          setError(loadError.message || "Unable to load your conversation.");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isOpen || !conversation?.id) return undefined;
    let active = true;

    async function refreshConversation() {
      try {
        const response = await fetch("/api/chatbot", {
          cache: "no-store",
          credentials: "include",
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.error || "Unable to refresh your conversation.");
        }
        if (active && result.data) setConversation(result.data);
      } catch (refreshError) {
        if (active) {
          console.error("Chatbot conversation refresh failed:", refreshError);
          setError(refreshError.message || "Unable to refresh your conversation.");
        }
      }
    }

    const initialRefreshId = window.setTimeout(refreshConversation, 0);
    const intervalId = window.setInterval(refreshConversation, 2000);
    return () => {
      active = false;
      window.clearTimeout(initialRefreshId);
      window.clearInterval(intervalId);
    };
  }, [isOpen, conversation?.id]);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation?.messages?.length, isOpen]);

  async function sendMessage(value) {
    const text = value.trim();
    if (!getRichTextText(text).trim() || sendingRef.current) return;
    const { conversation: currentConversation, name: visitorName, email: visitorEmail } =
      latestChatDetailsRef.current;
    sendingRef.current = true;
    setIsSending(true);
    setError("");
    setVoiceError("");

    try {
      const response = await fetch("/api/chatbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          message: text,
          ...(!currentConversation && { name: visitorName, email: visitorEmail }),
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to send your message.");
      }

      setConversation(result.data);
      setName(result.data.visitorName);
      setEmail(result.data.visitorEmail);
      updateMessage("");
      voiceBaseMessageRef.current = "";
      voiceTranscriptRef.current = "";
    } catch (sendError) {
      console.error("Chatbot message failed:", sendError);
      setError(sendError.message || "Unable to send your message.");
    } finally {
      setIsSending(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const activeRecognition = recognitionRef.current;
    const voiceMessage = activeRecognition
      ? [voiceBaseMessageRef.current, voiceTranscriptRef.current]
          .filter(Boolean)
          .join(" ")
      : "";
    const text = voiceMessage || messageRef.current;

    if (activeRecognition) {
      sendVoiceOnEndRef.current = false;
      recognitionRef.current = null;
      setIsListening(false);
      try {
        activeRecognition.abort();
      } catch (recognitionError) {
        console.error("Voice recognition could not stop:", recognitionError);
      }
    }
    await sendMessage(text);
  }

  function toggleVoiceRecognition() {
    if (recognitionRef.current) {
      sendVoiceOnEndRef.current = true;
      try {
        recognitionRef.current.stop();
      } catch (recognitionError) {
        console.error("Voice recognition could not stop:", recognitionError);
        const completeMessage = [
          voiceBaseMessageRef.current,
          voiceTranscriptRef.current,
        ]
          .filter(Boolean)
          .join(" ");
        recognitionRef.current = null;
        sendVoiceOnEndRef.current = false;
        setIsListening(false);
        if (completeMessage) {
          updateMessage(completeMessage);
          void sendMessage(completeMessage);
        } else {
          setVoiceError("No speech was detected. Try speaking again.");
        }
      }
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError("Voice input is not supported by this browser.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang =
      ({ en: "en-US", ne: "ne-NP", hi: "hi-IN" })[language] || "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    voiceBaseMessageRef.current = getRichTextText(messageRef.current).trim();
    voiceTranscriptRef.current = "";
    sendVoiceOnEndRef.current = true;
    recognition.onstart = () => {
      if (recognitionRef.current !== recognition) return;
      setIsListening(true);
      setVoiceError("");
    };
    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) return;
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript || "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      voiceTranscriptRef.current = transcript;
      const completeMessage = [
        voiceBaseMessageRef.current,
        transcript,
      ]
        .filter(Boolean)
        .join(" ");
      updateMessage(completeMessage);
      if (
        sendVoiceOnEndRef.current &&
        Array.from(event.results).some((result) => result.isFinal) &&
        completeMessage
      ) {
        sendVoiceOnEndRef.current = false;
        recognitionRef.current = null;
        setIsListening(false);
        void sendMessage(completeMessage);
      }
    };
    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) return;
      const messages = {
        "not-allowed": "Allow microphone access in your browser to use voice input.",
        "service-not-allowed": "Voice recognition is unavailable for this browser.",
        "no-speech": "No speech was detected. Try speaking again.",
        "audio-capture": "No microphone was found. Check your audio device.",
      };
      const shouldSend = sendVoiceOnEndRef.current;
      const completeMessage = [
        voiceBaseMessageRef.current,
        voiceTranscriptRef.current.trim(),
      ]
        .filter(Boolean)
        .join(" ");
      sendVoiceOnEndRef.current = false;
      recognitionRef.current = null;
      setIsListening(false);
      if (shouldSend && completeMessage) {
        updateMessage(completeMessage);
        void sendMessage(completeMessage);
        return;
      }
      setVoiceError(
        messages[event.error] || "Voice input could not be completed. Try again."
      );
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      setIsListening(false);
      recognitionRef.current = null;
      const transcript = voiceTranscriptRef.current.trim();
      const shouldSend = sendVoiceOnEndRef.current;
      sendVoiceOnEndRef.current = false;
      const completeMessage = [
        voiceBaseMessageRef.current,
        transcript,
      ]
        .filter(Boolean)
        .join(" ");
      if (shouldSend && completeMessage) {
        updateMessage(completeMessage);
        void sendMessage(completeMessage);
      } else if (shouldSend) {
        setVoiceError("No speech was detected. Try speaking again.");
      }
    };

    recognitionRef.current = recognition;
    setVoiceError("");
    try {
      recognition.start();
    } catch (recognitionError) {
      console.error("Voice recognition could not start:", recognitionError);
      recognitionRef.current = null;
      sendVoiceOnEndRef.current = false;
      setIsListening(false);
      setVoiceError("Voice input could not start. Please try again.");
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-[60] font-sans">
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.section
            key="sharma-chat-panel"
            aria-label={t("Sharma Technologies assistant")}
            initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
            transition={{
              duration: reduceMotion ? 0.12 : 0.24,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="mb-3 flex h-[620px] max-h-[calc(100dvh-6rem)] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl sm:w-[380px]"
          >
          <header className="flex items-center justify-between gap-3 bg-gradient-to-r from-blue-950 via-blue-800 to-cyan-700 px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-3">
              <Image
                src="/images/sharma-tech.png"
                alt="Sharma Technologies"
                width={44}
                height={44}
                className="h-11 w-11 shrink-0 rounded-xl bg-white p-0.5 object-contain shadow-sm"
              />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-bold leading-5 tracking-tight">
                  Sharma Technologies
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-blue-100">
                  {t("Sales & support assistant")}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-[10px] text-white/75">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                  {t("Verified answers · Human support")}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label={t("Close chat")}
              className="rounded-full p-2 text-white/80 transition hover:bg-white/10 hover:text-white"
            >
              <FaTimes aria-hidden="true" />
            </button>
          </header>

          <div
            aria-live="polite"
            className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4"
          >
            <div className="max-w-[92%] rounded-2xl rounded-tl-sm border border-slate-100 bg-white p-3.5 text-[13px] leading-5 text-slate-700 shadow-sm">
              <p className="mb-1 font-semibold text-slate-900">
                {t("Welcome to Sharma Technologies")}
              </p>
              {t(
                "Ask about our services or tell us about your project. If I can’t find a verified answer, our team can follow up here."
              )}
            </div>
            {!conversation?.messages?.length && (
              <div className="flex flex-wrap gap-2 pl-1">
                {[
                  "What services do you offer?",
                  "I’d like to request a quote.",
                  "I’d like to talk to support.",
                ].map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => updateMessage(suggestion)}
                    className="rounded-full border border-blue-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-blue-800 transition hover:border-blue-400 hover:bg-blue-50"
                  >
                    {t(suggestion)}
                  </button>
                ))}
              </div>
            )}
            {conversation?.messages?.map((chatMessage, index) => (
              <div
                key={`${chatMessage.createdAt}-${index}`}
                className={`flex items-start gap-2 ${
                  chatMessage.role === "visitor" ? "justify-end" : "justify-start"
                }`}
              >
                {chatMessage.role === "support" && (
                  <ChatSupportAvatar
                    src={chatMessage.senderAvatarUrl}
                    name={chatMessage.senderName}
                    className="h-8 w-8"
                  />
                )}
                <div
                  className={`max-w-[90%] whitespace-pre-wrap break-words rounded-2xl p-3 text-sm leading-6 ${
                    chatMessage.role === "visitor"
                      ? "rounded-tr-sm bg-blue-700 text-white"
                      : "rounded-tl-sm bg-white text-slate-700 shadow-sm"
                  }`}
                >
                  {chatMessage.role === "support" && chatMessage.senderName && (
                    <p className="mb-1 text-[11px] font-bold text-cyan-700">
                      {chatMessage.senderName} · {t("Support")}
                    </p>
                  )}
                  <RichTextDisplay
                    value={chatMessage.content}
                    className="[&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
                  />
                  <time className="mt-1 block text-right text-[10px] opacity-60">
                    {formatTime(chatMessage.createdAt, locale)}
                  </time>
                </div>
              </div>
            ))}
            {conversation?.supportTyping &&
              conversation.messages[conversation.messages.length - 1]?.role !==
                "support" && (
                <div className="flex items-start gap-2">
                  <ChatSupportAvatar name="Support" className="h-8 w-8" />
                  <div
                    role="status"
                    aria-label={t("Support is typing")}
                    className="flex items-center gap-1 rounded-2xl rounded-bl-sm border border-slate-100 bg-white px-3.5 py-3 shadow-sm"
                  >
                    {[0, 1, 2].map((dot) => (
                      <span
                        key={dot}
                        aria-hidden="true"
                        className={`h-2 w-2 rounded-full bg-cyan-600 ${
                          reduceMotion ? "" : "animate-bounce"
                        }`}
                        style={{ animationDelay: `${dot * 140}ms` }}
                      />
                    ))}
                  </div>
                </div>
              )}
            <div ref={endOfMessagesRef} />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 border-t border-slate-200 bg-white p-4">
            {!conversation && authStatus === "anonymous" && (
              <div className="grid grid-cols-2 gap-2">
                <label className="sr-only" htmlFor="assistant-name">
                  {t("Your name")}
                </label>
                <input
                  id="assistant-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  maxLength={100}
                  minLength={2}
                  required
                  placeholder={t("Your name")}
                  className="min-w-0 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-500"
                />
                <label className="sr-only" htmlFor="assistant-email">
                  {t("Your email")}
                </label>
                <input
                  id="assistant-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  maxLength={254}
                  required
                  placeholder={t("Your email")}
                  className="min-w-0 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-500"
                />
              </div>
            )}
            {error && (
              <p role="alert" className="text-xs text-rose-600">
                {translateChatError(error)}
              </p>
            )}
            {isListening && (
              <p aria-live="polite" className="text-xs font-medium text-blue-700">
                {t("Listening… your question will send when recording finishes.")}
              </p>
            )}
            {voiceError && (
              <p role="alert" className="text-xs text-rose-600">
                {translateChatError(voiceError)}
              </p>
            )}
            <div className="flex items-end gap-2">
              <label id="assistant-message-label" className="sr-only" htmlFor="assistant-message">
                {t("Your question")}
              </label>
              <RichTextEditor
                id="assistant-message"
                value={message}
                onChange={updateMessage}
                readOnly={isListening}
                labelledBy="assistant-message-label"
                maxLength={2000}
                required
                compact
                placeholder={
                  isListening
                    ? t("Listening...")
                    : t("Ask us anything...")
                }
                className="min-w-0 flex-1"
              />
              <button
                type="button"
                onClick={toggleVoiceRecognition}
                disabled={isSending}
                aria-label={
                  isListening
                    ? t("Stop recording and send voice question")
                    : t("Start voice input")
                }
                aria-pressed={isListening}
                title={
                  isListening
                    ? t("Stop recording and send recognized question")
                    : t("Ask by voice")
                }
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 ${
                  isListening
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                }`}
              >
                {isListening ? (
                  <FaStop aria-hidden="true" />
                ) : (
                  <FaMicrophone aria-hidden="true" />
                )}
              </button>
              <button
                type="submit"
                disabled={isSending || !getRichTextText(message).trim()}
                aria-label={t("Send message")}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FaPaperPlane aria-hidden="true" />
              </button>
            </div>
            <p className="text-[10px] leading-4 text-slate-400">
              {t(
                "Your chat is stored for up to 90 days so our support team can follow up."
              )}
            </p>
          </form>
          </motion.section>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-label={
          isOpen
            ? t("Close Sharma Technologies chat")
            : t("Chat with Sharma Technologies")
        }
        animate={
          reduceMotion
            ? undefined
            : {
                scale: [1, 1.025, 1],
                boxShadow: [
                  "0 0 0 0 rgba(34, 211, 238, 0.38), 0 12px 28px rgba(30, 64, 175, 0.34)",
                  "0 0 0 7px rgba(34, 211, 238, 0), 0 16px 34px rgba(30, 64, 175, 0.42)",
                  "0 0 0 0 rgba(34, 211, 238, 0), 0 12px 28px rgba(30, 64, 175, 0.34)",
                ],
              }
        }
        transition={
          reduceMotion
            ? undefined
            : { duration: 2.8, repeat: Infinity, ease: "easeInOut" }
        }
        whileHover={reduceMotion ? undefined : { scale: 1.04, y: -3 }}
        whileTap={reduceMotion ? undefined : { scale: 0.97 }}
        className="group ml-auto flex h-16 items-center gap-3 rounded-full border border-white/30 bg-gradient-to-r from-blue-900 via-blue-800 to-blue-700 px-5 text-sm font-bold text-white ring-1 ring-blue-950/10 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300/70"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-base shadow-inner transition-colors group-hover:bg-white/25">
          {isOpen ? (
            <FaTimes aria-hidden="true" />
          ) : (
            <FaRobot aria-hidden="true" />
          )}
        </span>
        <span className="pr-1">
          {isOpen ? t("Close chat") : t("Chat with us")}
        </span>
      </motion.button>
    </div>
  );
}
