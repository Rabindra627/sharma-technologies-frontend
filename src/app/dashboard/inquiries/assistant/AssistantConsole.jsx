"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FaArrowLeft, FaBook, FaComments, FaPaperPlane } from "react-icons/fa";
import ChatSupportAvatar from "@/components/ChatSupportAvatar";
import { useDashboardTranslation } from "@/app/dashboard/DashboardSettingsContext";
import RichTextDisplay from "@/app/dashboard/RichTextDisplay";
import RichTextEditor from "@/app/dashboard/RichTextEditor";
import { getRichTextText } from "@/lib/richText";

const STATUSES = ["open", "in_progress", "answered", "closed"];

function formatDate(value, locale) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString(locale, {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
}

function statusLabel(status, t) {
  const labels = {
    open: "Open",
    in_progress: "In Progress",
    answered: "Answered",
    closed: "Closed",
  };
  return t(labels[status] || status);
}

export default function AssistantConsole() {
  const { locale, t } = useDashboardTranslation();
  const [tab, setTab] = useState("inbox");
  const [conversations, setConversations] = useState([]);
  const [references, setReferences] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [reply, setReply] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [referenceId, setReferenceId] = useState("");
  const [question, setQuestion] = useState("");
  const [keywords, setKeywords] = useState("");
  const [answer, setAnswer] = useState("");
  const typingIntervalRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const typingConversationIdRef = useRef("");
  const messagesEndRef = useRef(null);

  const loadDashboard = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/chatbot", {
        cache: "no-store",
        credentials: "include",
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load assistant support data.");
      }
      setConversations(result.conversations);
      setReferences(result.references);
      setError("");
    } catch (loadError) {
      console.error("Assistant dashboard load failed:", loadError);
      setError(loadError.message || "Unable to load assistant support data.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadConversation = useCallback(async (id) => {
    if (!id) {
      setSelectedConversation(null);
      return;
    }
    try {
      const response = await fetch(`/api/auth/chatbot/${id}`, {
        cache: "no-store",
        credentials: "include",
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load this conversation.");
      }
      setSelectedConversation(result.data);
    } catch (loadError) {
      console.error("Assistant conversation load failed:", loadError);
      setError(loadError.message || "Unable to load this conversation.");
    }
  }, []);

  useEffect(() => {
    const initialLoadId = window.setTimeout(() => void loadDashboard(), 0);
    const intervalId = window.setInterval(loadDashboard, 20000);
    return () => {
      window.clearTimeout(initialLoadId);
      window.clearInterval(intervalId);
    };
  }, [loadDashboard]);

  useEffect(() => {
    if (!selectedId) return undefined;
    const initialLoadId = window.setTimeout(
      () => void loadConversation(selectedId),
      0
    );
    const intervalId = window.setInterval(
      () => loadConversation(selectedId),
      2000
    );
    return () => {
      window.clearTimeout(initialLoadId);
      window.clearInterval(intervalId);
    };
  }, [selectedId, loadConversation]);

  useEffect(
    () => () => {
      if (typingIntervalRef.current) {
        window.clearInterval(typingIntervalRef.current);
      }
      if (typingTimeoutRef.current) {
        window.clearTimeout(typingTimeoutRef.current);
      }
    },
    []
  );

  const messageCount = selectedConversation?.messages?.length || 0;
  useEffect(() => {
    if (tab === "inbox") {
      messagesEndRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    }
  }, [messageCount, selectedId, tab]);

  const visibleConversations = useMemo(
    () =>
      conversations.filter(
        (conversation) => filter === "all" || conversation.status === filter
      ),
    [conversations, filter]
  );

  function resetReferenceForm() {
    setReferenceId("");
    setQuestion("");
    setKeywords("");
    setAnswer("");
  }

  function editReference(reference) {
    setReferenceId(reference.id);
    setQuestion(reference.question);
    setKeywords(reference.keywords.join(", "));
    setAnswer(reference.answer);
  }

  async function saveReference(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const method = referenceId ? "PATCH" : "POST";
    const url = referenceId
      ? `/api/auth/chatbot/references/${referenceId}`
      : "/api/auth/chatbot/references";

    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          question,
          keywords: keywords.split(",").map((keyword) => keyword.trim()).filter(Boolean),
          answer,
          ...(referenceId && {
            active: references.find((item) => item.id === referenceId)?.active ?? true,
          }),
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to save this reference.");
      }
      resetReferenceForm();
      await loadDashboard();
    } catch (saveError) {
      console.error("Assistant reference save failed:", saveError);
      setError(saveError.message || "Unable to save this reference.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleReference(reference) {
    setError("");
    try {
      const response = await fetch(
        `/api/auth/chatbot/references/${reference.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            question: reference.question,
            keywords: reference.keywords,
            answer: reference.answer,
            active: !reference.active,
          }),
        }
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to update this reference.");
      }
      await loadDashboard();
    } catch (updateError) {
      console.error("Assistant reference update failed:", updateError);
      setError(updateError.message || "Unable to update this reference.");
    }
  }

  async function sendReply(event) {
    event.preventDefault();
    const text = getRichTextText(reply).trim();
    if (!text || !selectedId || saving) return;
    stopSupportTyping(selectedId, false);
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/auth/chatbot/${selectedId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ message: reply }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to send this reply.");
      }
      setSelectedConversation(result.data);
      setReply("");
      await loadDashboard();
    } catch (replyError) {
      console.error("Assistant support reply failed:", replyError);
      setError(replyError.message || "Unable to send this reply.");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(status) {
    if (!selectedId || saving) return;
    if (status === "closed") stopSupportTyping(selectedId, false);
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/auth/chatbot/${selectedId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to update conversation status.");
      }
      setSelectedConversation(result.data);
      await loadDashboard();
    } catch (statusError) {
      console.error("Assistant status update failed:", statusError);
      setError(statusError.message || "Unable to update conversation status.");
    } finally {
      setSaving(false);
    }
  }

  const setSupportTyping = useCallback(async (conversationId, typing) => {
    try {
      const response = await fetch(`/api/auth/chatbot/${conversationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ typing }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to update typing status.");
      }
    } catch (typingError) {
      console.error("Support typing status update failed:", typingError);
    }
  }, []);

  const stopSupportTyping = useCallback(
    (conversationId, notify = true) => {
      if (typingIntervalRef.current) {
        window.clearInterval(typingIntervalRef.current);
        typingIntervalRef.current = null;
      }
      if (typingTimeoutRef.current) {
        window.clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }

      const activeConversationId =
        conversationId || typingConversationIdRef.current;
      if (typingConversationIdRef.current === activeConversationId) {
        typingConversationIdRef.current = "";
      }
      if (notify && activeConversationId) {
        void setSupportTyping(activeConversationId, false);
      }
    },
    [setSupportTyping]
  );

  useEffect(() => {
    if (
      typingConversationIdRef.current &&
      typingConversationIdRef.current !== selectedId
    ) {
      stopSupportTyping(typingConversationIdRef.current);
    }
  }, [selectedId, stopSupportTyping]);

  function handleReplyChange(value) {
    setReply(value);
    if (!selectedId || !getRichTextText(value).trim()) {
      stopSupportTyping(selectedId);
      return;
    }

    if (
      typingConversationIdRef.current &&
      typingConversationIdRef.current !== selectedId
    ) {
      stopSupportTyping(typingConversationIdRef.current);
    }
    if (!typingIntervalRef.current) {
      typingConversationIdRef.current = selectedId;
      void setSupportTyping(selectedId, true);
      typingIntervalRef.current = window.setInterval(
        () => void setSupportTyping(selectedId, true),
        4000
      );
    }
    if (typingTimeoutRef.current) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = window.setTimeout(
      () => stopSupportTyping(selectedId),
      4000
    );
  }

  return (
    <main className="flex h-full min-h-0 flex-col gap-5 overflow-hidden bg-slate-50/50 p-1 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="flex shrink-0 flex-col gap-4 border-b border-slate-200 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/dashboard/inquiries"
            className="mb-2 inline-flex items-center gap-2 text-xs font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-300"
          >
            <FaArrowLeft aria-hidden="true" />
            {t("Inquiries")}
          </Link>
          <h1 className="text-2xl font-bold">{t("Sharma Technologies Assistant")}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t("Manage visitor conversations and verified answers from the database.")}
          </p>
        </div>
        <p className="rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-2 text-xs font-semibold text-cyan-800 dark:border-cyan-900 dark:bg-cyan-950/40 dark:text-cyan-200">
          {t("Chat data is retained for up to 90 days")}
        </p>
      </header>

      <nav className="flex shrink-0 gap-2" aria-label={t("Assistant dashboard sections")}>
        <button
          type="button"
          onClick={() => setTab("inbox")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${
            tab === "inbox"
              ? "bg-blue-700 text-white"
              : "border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          }`}
        >
          <FaComments aria-hidden="true" />
          {t("Support inbox")} ({conversations.length.toLocaleString(locale)})
        </button>
        <button
          type="button"
          onClick={() => setTab("references")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${
            tab === "references"
              ? "bg-blue-700 text-white"
              : "border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          }`}
        >
          <FaBook aria-hidden="true" />
          {t("Knowledge base")} ({references.length.toLocaleString(locale)})
        </button>
      </nav>

      {error && (
        <p role="alert" className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {t(error)}
        </p>
      )}

      {tab === "inbox" ? (
        <section className="grid min-h-0 flex-1 grid-rows-[minmax(0,0.38fr)_minmax(0,0.62fr)] gap-4 overflow-hidden lg:grid-cols-[minmax(260px,340px)_1fr] lg:grid-rows-1">
          <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-4 dark:border-slate-800">
              <h2 className="font-bold">{t("Visitor conversations")}</h2>
              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                aria-label={t("Filter conversations by status")}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="all">{t("All statuses")}</option>
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {statusLabel(status, t)}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {loading ? (
                <p className="p-5 text-sm text-slate-500">{t("Loading conversations...")}</p>
              ) : visibleConversations.length ? (
                visibleConversations.map((conversation) => (
                  <button
                    type="button"
                    key={conversation.id}
                    onClick={() => setSelectedId(conversation.id)}
                    className={`block w-full border-b border-slate-100 p-4 text-left transition hover:bg-blue-50/60 dark:border-slate-800 dark:hover:bg-slate-800/60 ${
                      selectedId === conversation.id ? "bg-blue-50 dark:bg-slate-800" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate text-sm font-bold">{conversation.visitorName}</span>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {statusLabel(conversation.status, t)}
                      </span>
                    </div>
                    <span className="mt-1 block truncate text-xs text-slate-500">
                      {conversation.visitorEmail}
                    </span>
                    <span className="mt-2 block truncate text-xs text-slate-600 dark:text-slate-400">
                      {getRichTextText(conversation.lastMessage?.content || "") ||
                        t("No messages")}
                    </span>
                    <time className="mt-2 block text-[10px] text-slate-400">
                      {formatDate(conversation.updatedAt, locale)}
                    </time>
                  </button>
                ))
              ) : (
                <p className="p-5 text-sm text-slate-500">{t("No conversations in this view yet.")}</p>
              )}
            </div>
          </div>

          <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {selectedConversation ? (
              <>
                <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
                  <div className="min-w-0">
                    <h2 className="truncate font-bold">{selectedConversation.visitorName}</h2>
                    <a
                      href={`mailto:${selectedConversation.visitorEmail}`}
                      className="text-xs text-blue-700 hover:underline dark:text-blue-300"
                    >
                      {selectedConversation.visitorEmail}
                    </a>
                  </div>
                  <select
                    value={selectedConversation.status}
                    onChange={(event) => void updateStatus(event.target.value)}
                    disabled={saving}
                    aria-label={t("Conversation status")}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs capitalize dark:border-slate-700 dark:bg-slate-950"
                  >
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {statusLabel(status, t)}
                      </option>
                    ))}
                  </select>
                </header>
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4 dark:bg-slate-950/50">
                  {selectedConversation.messages.map((chatMessage, index) => (
                    <div
                      key={`${chatMessage.createdAt}-${index}`}
                      className={`flex items-start gap-2 ${
                        chatMessage.role === "visitor" ? "justify-start" : "justify-end"
                      }`}
                    >
                      {chatMessage.role === "support" && (
                        <ChatSupportAvatar
                          src={chatMessage.senderAvatarUrl}
                          name={chatMessage.senderName}
                          className="h-9 w-9"
                        />
                      )}
                      <div
                        className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl p-3 text-sm leading-6 ${
                          chatMessage.role === "visitor"
                            ? "bg-white text-slate-800 shadow-sm dark:bg-slate-800 dark:text-slate-100"
                            : chatMessage.role === "support"
                              ? "bg-cyan-700 text-white"
                              : "bg-blue-700 text-white"
                        }`}
                      >
                        <p className="mb-1 text-[10px] font-bold opacity-70">
                          {chatMessage.role === "visitor"
                            ? selectedConversation.visitorName
                            : chatMessage.role === "support"
                              ? `${chatMessage.senderName || t("Support")} · ${t("team")}`
                              : t("Assistant")}
                        </p>
                        <RichTextDisplay
                          value={chatMessage.content}
                          className="whitespace-pre-wrap break-words [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
                        />
                        <time className="mt-1 block text-right text-[10px] opacity-60">
                          {formatDate(chatMessage.createdAt, locale)}
                        </time>
                      </div>
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </div>
                <form onSubmit={sendReply} className="flex shrink-0 items-end gap-2 border-t border-slate-200 p-4 dark:border-slate-800">
                  <label id="assistant-support-reply-label" className="sr-only" htmlFor="assistant-support-reply">
                    {t("Reply to visitor")}
                  </label>
                  <RichTextEditor
                    id="assistant-support-reply"
                    value={reply}
                    onChange={handleReplyChange}
                    labelledBy="assistant-support-reply-label"
                    maxLength={2000}
                    t={t}
                    placeholder={t("Write a reply...")}
                    className="min-w-0 flex-1"
                  />
                  <button
                    type="submit"
                    disabled={saving || !getRichTextText(reply).trim()}
                    className="flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    <FaPaperPlane aria-hidden="true" />
                    {t("Reply")}
                  </button>
                </form>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-slate-500">
                {t("Select a conversation to view its complete chat history and reply.")}
              </div>
            )}
          </div>
        </section>
      ) : (
        <section className="grid min-h-0 flex-1 gap-5 overflow-y-auto lg:grid-cols-[minmax(280px,420px)_1fr]">
          <form
            onSubmit={saveReference}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <h2 className="font-bold">
                {t(referenceId ? "Edit reference" : "Add a verified answer")}
              </h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                {t("Answers and matching keywords are stored in the database and used by the landing-page assistant.")}
              </p>
            </div>
            <label className="block text-xs font-semibold">
              {t("Example question")}
              <input
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                maxLength={200}
                required
                placeholder={t("What services do you offer?")}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
            <label className="block text-xs font-semibold">
              {t("Keywords (comma-separated)")}
              <input
                value={keywords}
                onChange={(event) => setKeywords(event.target.value)}
                maxLength={500}
                required
                placeholder={t("services, software, development")}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
            <label className="block text-xs font-semibold">
              {t("Verified answer")}
              <RichTextEditor
                id="assistant-reference-answer"
                value={answer}
                ariaLabel={t("Verified answer")}
                onChange={setAnswer}
                maxLength={2000}
                t={t}
                required
                placeholder={t("Write an accurate answer on behalf of Sharma Technologies.")}
                className="mt-1.5"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {t(saving ? "Saving..." : referenceId ? "Save changes" : "Add answer")}
              </button>
              {referenceId && (
                <button
                  type="button"
                  onClick={resetReferenceForm}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  {t("Cancel")}
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3">
            {references.length ? (
              references.map((reference) => (
                <article
                  key={reference.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{reference.question}</h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {t("Triggers")}: {reference.keywords.join(", ")}
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                      reference.active
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                        : "bg-slate-100 text-slate-500 dark:bg-slate-800"
                    }`}>
                      {t(reference.active ? "Active" : "Disabled")}
                    </span>
                  </div>
                  <RichTextDisplay
                    value={reference.answer}
                    className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
                  />
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => editReference(reference)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"
                    >
                      {t("Edit")}
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleReference(reference)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"
                    >
                      {t(reference.active ? "Disable" : "Enable")}
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">
                {t("No answers saved yet. Add verified service, pricing, and sales information to help the assistant respond automatically.")}
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
