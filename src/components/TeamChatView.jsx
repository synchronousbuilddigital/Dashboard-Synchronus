import usePhoneViewport from '../usePhoneViewport';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Send,
  Users,
  MessageSquarePlus,
  Check,
  X,
  Trash2,
  ArrowLeft,
  Loader2,
  MessageSquare,
  CheckCheck,
  ImagePlus
} from 'lucide-react';
import { api } from '../api/client';

function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Converts any uploaded/pasted image to a compact WebP data URL right in the browser.
 * Resizes images wider/taller than maxDim to keep DB storage minimal.
 */
function convertImageToWebP(file, maxDim = 1280, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/webp', quality);
        const b64 = dataUrl.split(',')[1] || '';
        const webpSize = Math.round((b64.length * 3) / 4);
        resolve({
          dataUrl,
          originalSize: file.size || 0,
          webpSize,
          width,
          height
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function formatShortTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate()
  ) {
    return 'Yesterday';
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function formatDateDivider(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  if (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  ) {
    return 'Today';
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate()
  ) {
    return 'Yesterday';
  }
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

export default function TeamChatView({ isDark = true, currentUser, members = [] }) {
  const isPhone = usePhoneViewport();
  const [users, setUsers] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [search, setSearch] = useState('');
  const [composer, setComposer] = useState('');
  const [pendingImage, setPendingImage] = useState(null);
  const [convertingImg, setConvertingImg] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // New chat modal / drawer state
  const [showNewChat, setShowNewChat] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [groupName, setGroupName] = useState('');
  const [creating, setCreating] = useState(false);
  const [mobileShowThread, setMobileShowThread] = useState(false);

  const threadEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const handleImageFile = async (file) => {
    if (!file || !file.type?.startsWith('image/')) {
      setErrorMsg('Please select a valid image file.');
      return;
    }
    setConvertingImg(true);
    try {
      const converted = await convertImageToWebP(file);
      setPendingImage(converted);
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to convert image to WebP.');
    } finally {
      setConvertingImg(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleComposerPaste = (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type?.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          handleImageFile(file);
          return;
        }
      }
    }
  };

  const loadConversations = useCallback(async (silent = false) => {
    if (!silent) setLoadingList(true);
    try {
      const data = await api.getChatConversations();
      const arr = Array.isArray(data) ? data : [];
      setConversations(arr);
      setActiveConvId((prev) => {
        if (prev && arr.some((c) => c.id === prev)) return prev;
        return arr[0]?.id || null;
      });
      setErrorMsg('');
    } catch (err) {
      if (!silent) {
        setErrorMsg(err?.message || 'Chat API unavailable. Restart backend server to activate Team Chat.');
      }
    } finally {
      if (!silent) setLoadingList(false);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    try {
      const data = await api.getChatUsers();
      const arr = Array.isArray(data) ? data : [];
      if (arr.length > 0) {
        setUsers(arr);
        return;
      }
    } catch {
      // fallback below
    }
    const fallback = (members || [])
      .filter((m) => m.id !== currentUser?.id)
      .map((m) => ({
        id: m.id,
        name: m.name,
        email: m.email || '',
        role: m.role || 'MEMBER',
        department: m.department || '',
        avatar: m.avatar || String(m.name || 'U').charAt(0).toUpperCase(),
        avatarBg: m.avatarBg || 'bg-indigo-600'
      }));
    setUsers(fallback);
  }, [members, currentUser?.id]);

  const loadMessages = useCallback(async (convId, silent = false) => {
    if (!convId) {
      setMessages([]);
      return;
    }
    if (!silent) setLoadingMsgs(true);
    try {
      const data = await api.getChatMessages(convId);
      setMessages(Array.isArray(data) ? data : []);
      // Clear local unread count for active conversation
      setConversations((prev) => prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c)));
    } catch {
      // ignore transient errors
    } finally {
      if (!silent) setLoadingMsgs(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
    loadUsers();
  }, [loadConversations, loadUsers, currentUser?.id]);

  useEffect(() => {
    if (activeConvId) {
      loadMessages(activeConvId);
    } else {
      setMessages([]);
    }
  }, [activeConvId, loadMessages]);

  // Auto-scroll to newest message
  useEffect(() => {
    const history = threadEndRef.current?.parentElement;
    history?.scrollTo({ top: history.scrollHeight, behavior: 'smooth' });
  }, [messages.length, activeConvId, mobileShowThread]);

  // Live SSE updates when anyone sends a message
  useEffect(() => {
    const onDataChanged = (ev) => {
      const detail = ev?.detail || {};
      if (detail?.entity !== 'chat') return;
      loadConversations(true);
      if (activeConvId && (!detail.conversationId || detail.conversationId === activeConvId)) {
        loadMessages(activeConvId, true);
      }
    };
    window.addEventListener('syn_data_changed', onDataChanged);
    return () => window.removeEventListener('syn_data_changed', onDataChanged);
  }, [activeConvId, loadConversations, loadMessages]);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeConvId) || null,
    [conversations, activeConvId]
  );

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        String(c.displayName || '').toLowerCase().includes(q) ||
        String(c.lastMessageText || '').toLowerCase().includes(q)
    );
  }, [conversations, search]);

  const groupConvs = filteredConversations.filter((c) => c.isGroup);
  const dmConvs = filteredConversations.filter((c) => !c.isGroup);

  const handleToggleUser = (uid) => {
    setSelectedUserIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleStartChat = async (e) => {
    e?.preventDefault();
    if (selectedUserIds.length === 0 || creating) return;
    setCreating(true);
    try {
      const isGroup = selectedUserIds.length > 1 || Boolean(groupName.trim());
      const conv = await api.createChatConversation({
        memberIds: selectedUserIds,
        isGroup,
        name: isGroup ? groupName.trim() : ''
      });
      await loadConversations(true);
      if (conv?.id) {
        setActiveConvId(conv.id);
        setMobileShowThread(true);
      }
      setShowNewChat(false);
      setSelectedUserIds([]);
      setGroupName('');
    } catch (err) {
      setErrorMsg(err?.message || 'Could not start chat.');
    } finally {
      setCreating(false);
    }
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    const text = composer.trim();
    const imgUrl = pendingImage?.dataUrl || '';
    if ((!text && !imgUrl) || !activeConvId || sending || convertingImg) return;
    setSending(true);
    setComposer('');
    const prevPending = pendingImage;
    setPendingImage(null);
    const optimisticId = `tmp-${Date.now()}`;
    const optimistic = {
      id: optimisticId,
      conversationId: activeConvId,
      senderId: currentUser?.id,
      senderName: currentUser?.name || 'Me',
      senderAvatar: currentUser?.avatar || String(currentUser?.name || 'M').charAt(0).toUpperCase(),
      senderAvatarBg: currentUser?.avatarBg || 'bg-indigo-600',
      body: text,
      imageUrl: imgUrl,
      readBy: [currentUser?.id],
      createdAt: new Date().toISOString(),
      pending: true
    };
    setMessages((prev) => [...prev, optimistic]);
    setConversations((prev) =>
      prev
        .map((c) =>
          c.id === activeConvId
            ? { ...c, lastMessageText: text || '📷 Photo (WebP)', lastMessageAt: optimistic.createdAt }
            : c
        )
        .sort((a, b) => String(b.lastMessageAt || '').localeCompare(String(a.lastMessageAt || '')))
    );

    try {
      const saved = await api.sendChatMessage(activeConvId, text, imgUrl);
      setMessages((prev) => prev.map((m) => (m.id === optimisticId ? saved : m)));
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      setComposer(text);
      setPendingImage(prevPending);
      setErrorMsg(err?.message || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteConv = async (convId) => {
    if (!convId) return;
    try {
      await api.deleteChatConversation(convId);
      setConversations((prev) => {
        const next = prev.filter((c) => c.id !== convId);
        if (activeConvId === convId) {
          setActiveConvId(next[0]?.id || null);
          setMobileShowThread(false);
        }
        return next;
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to delete conversation.');
    }
  };

  const surface = isDark
    ? 'bg-[#14151f] border-white/[0.08] text-white'
    : 'bg-white border-zinc-200 text-zinc-900 shadow-sm';
  const muted = isDark ? 'text-zinc-400' : 'text-zinc-500';
  const divider = isDark ? 'border-white/[0.07]' : 'border-zinc-200/80';

  const renderConvItem = (conv) => {
    const isActive = conv.id === activeConvId;
    const avatarBg = conv.isGroup ? 'bg-gradient-to-br from-indigo-500 to-purple-600' : (conv.otherMember?.avatarBg || 'bg-indigo-600');
    const avatarText = conv.isGroup ? null : (conv.otherMember?.avatar || conv.displayName.charAt(0).toUpperCase());

    return (
      <button
        key={conv.id}
        type="button"
        onClick={() => {
          setActiveConvId(conv.id);
          setMobileShowThread(true);
        }}
        className={`w-full text-left px-3 py-2.5 rounded-2xl flex items-center gap-3 transition border ${
          isActive
            ? isDark
              ? 'bg-indigo-500/15 border-indigo-500/40'
              : 'bg-indigo-50 border-indigo-200'
            : 'border-transparent hover:bg-black/5 dark:hover:bg-white/[0.04]'
        }`}
      >
        <div className={`w-10 h-10 rounded-full text-white text-xs font-extrabold flex items-center justify-center shrink-0 ${avatarBg}`}>
          {conv.isGroup ? <Users className="w-4 h-4" /> : avatarText}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold truncate">{conv.displayName}</span>
            <span className={`text-[10px] shrink-0 ${muted}`}>{formatShortTime(conv.lastMessageAt)}</span>
          </div>
          <div className="flex items-center justify-between gap-2 mt-0.5">
            <p className={`text-[11px] truncate ${conv.unreadCount > 0 ? 'font-bold text-indigo-400' : muted}`}>
              {conv.lastMessageText || (conv.isGroup ? `${conv.members?.length || 0} members` : 'Start a conversation')}
            </p>
            {conv.unreadCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                {conv.unreadCount}
              </span>
            )}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="chat-screen space-y-4" data-thread={mobileShowThread && !!activeConv} data-creating={showNewChat}>
      <div className="chat-toolbar flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
            <MessageSquare className="w-7 h-7 text-indigo-500" />
            <span>Team Chat</span>
          </h1>
          <p className={`text-xs mt-1 ${muted}`}>
            Direct messages &amp; group conversations across your team — instant &amp; private to participants
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowNewChat((v) => !v);
            loadUsers();
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md"
        >
          <MessageSquarePlus className="w-4 h-4" />
          <span>New Chat</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-400 font-semibold flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} className="p-0.5 hover:opacity-80">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* New Chat Picker Panel */}
      {showNewChat && (
        <form
          onSubmit={handleStartChat}
          className={`rounded-3xl border p-4 space-y-3 motion-collapse-open ${surface}`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold">Start a Direct Message or Group Chat</span>
            <button
              type="button"
              onClick={() => {
                setShowNewChat(false);
                setSelectedUserIds([]);
                setGroupName('');
              }}
              className="p-1 rounded-lg hover:bg-white/10 text-zinc-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {users.map((u) => {
              const picked = selectedUserIds.includes(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleToggleUser(u.id)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                    picked
                      ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                      : isDark
                      ? 'bg-white/[0.04] border-white/10 text-zinc-200 hover:bg-white/[0.08]'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-800 hover:bg-zinc-100'
                  }`}
                >
                  <span className={`w-5 h-5 rounded-full text-[9px] font-extrabold text-white flex items-center justify-center ${u.avatarBg || 'bg-indigo-600'}`}>
                    {u.avatar || u.name.charAt(0).toUpperCase()}
                  </span>
                  <span>{u.name}</span>
                  <span className={`text-[9px] uppercase ${picked ? 'text-white/80' : 'opacity-50'}`}>{u.role}</span>
                  {picked && <Check className="w-3 h-3" />}
                </button>
              );
            })}
            {users.length === 0 && (
              <span className={`text-xs ${muted}`}>No other active team members found.</span>
            )}
          </div>

          {selectedUserIds.length > 1 && (
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Group name (optional, e.g. Content Team)..."
              className={`w-full sm:w-80 px-3 py-2 rounded-xl border text-xs outline-none ${
                isDark
                  ? 'bg-white/[0.04] border-white/10 text-white placeholder-white/40 focus:border-indigo-500'
                  : 'bg-zinc-50 border-zinc-200 text-zinc-900 focus:border-indigo-500'
              }`}
            />
          )}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={selectedUserIds.length === 0 || creating}
              className="px-4 py-2 rounded-full text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-40"
            >
              {creating
                ? 'Opening...'
                : selectedUserIds.length > 1
                ? `Create Group (${selectedUserIds.length + 1})`
                : 'Open Direct Message'}
            </button>
            <span className={`text-[11px] ${muted}`}>
              Pick 1 person for a DM, or 2+ for a group chat
            </span>
          </div>
        </form>
      )}

      {/* Outlook / Teams Split-Pane Chat Shell */}
      <div className={`chat-panels rounded-3xl border overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100dvh-230px)] md:h-[calc(100vh-235px)] min-h-[420px] md:min-h-[520px] ${surface}`}>
        {/* Left Conversation List */}
        <div className={`md:col-span-4 lg:col-span-3 border-r flex flex-col ${divider} ${mobileShowThread ? 'hidden md:flex' : 'flex'}`}>
          <div className={`p-3 border-b ${divider}`}>
            <div className={`flex items-center gap-2 px-3 py-2 rounded-full border text-xs ${
              isDark ? 'bg-white/[0.04] border-white/10' : 'bg-zinc-50 border-zinc-200'
            }`}>
              <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chats..."
                className="bg-transparent outline-none text-xs w-full"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
            {loadingList ? (
              <div className={`py-10 flex items-center justify-center gap-2 text-xs ${muted}`}>
                <Loader2 className="w-4 h-4 animate-spin" /> Loading chats...
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className={`py-10 px-4 text-center text-xs space-y-2 ${muted}`}>
                <MessageSquare className="w-7 h-7 mx-auto opacity-40" />
                <div>No conversations yet.</div>
                <button
                  type="button"
                  onClick={() => setShowNewChat(true)}
                  className="text-indigo-400 font-bold hover:underline"
                >
                  Start your first chat
                </button>
              </div>
            ) : (
              <>
                {groupConvs.length > 0 && (
                  <div className="space-y-1">
                    <div className={`px-2 text-[10px] font-bold uppercase tracking-wider ${muted}`}>
                      Groups ({groupConvs.length})
                    </div>
                    {groupConvs.map(renderConvItem)}
                  </div>
                )}
                {dmConvs.length > 0 && (
                  <div className="space-y-1">
                    <div className={`px-2 text-[10px] font-bold uppercase tracking-wider ${muted}`}>
                      Direct Messages ({dmConvs.length})
                    </div>
                    {dmConvs.map(renderConvItem)}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right Message Thread */}
        <div className={`md:col-span-8 lg:col-span-9 flex flex-col min-h-0 ${!mobileShowThread ? 'hidden md:flex' : 'flex'}`}>
          {!activeConv ? (
            <div className={`flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2 ${muted}`}>
              <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-1">
                <MessageSquare className="w-7 h-7" />
              </div>
              <div className="text-sm font-extrabold text-zinc-200 dark:text-zinc-100">
                Select a conversation
              </div>
              <p className="text-xs max-w-xs">
                Pick a teammate from the left or click <strong>+ New Chat</strong> to send a direct message or start a group chat.
              </p>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className={`px-5 py-3.5 border-b flex items-center justify-between gap-3 ${divider}`}>
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowThread(false)}
                    className="md:hidden p-1.5 rounded-lg hover:bg-white/10"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className={`w-9 h-9 rounded-full text-white text-xs font-extrabold flex items-center justify-center shrink-0 ${
                    activeConv.isGroup
                      ? 'bg-gradient-to-br from-indigo-500 to-purple-600'
                      : (activeConv.otherMember?.avatarBg || 'bg-indigo-600')
                  }`}>
                    {activeConv.isGroup
                      ? <Users className="w-4 h-4" />
                      : (activeConv.otherMember?.avatar || activeConv.displayName.charAt(0).toUpperCase())}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-extrabold truncate">{activeConv.displayName}</h2>
                    <p className={`text-[11px] truncate ${muted}`}>
                      {activeConv.isGroup
                        ? activeConv.members?.map((m) => m.name).join(', ')
                        : [activeConv.otherMember?.role, activeConv.otherMember?.department, activeConv.otherMember?.email]
                            .filter(Boolean)
                            .join(' • ')}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteConv(activeConv.id)}
                  title="Delete conversation"
                  className="p-2 rounded-xl text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
                {loadingMsgs ? (
                  <div className={`py-12 flex items-center justify-center gap-2 text-xs ${muted}`}>
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading messages...
                  </div>
                ) : messages.length === 0 ? (
                  <div className={`py-12 text-center text-xs ${muted}`}>
                    No messages yet. Say hi to start the conversation!
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const isMine = msg.senderId === currentUser?.id;
                    const prev = messages[idx - 1];
                    const dateLabel = formatDateDivider(msg.createdAt);
                    const prevDateLabel = prev ? formatDateDivider(prev.createdAt) : '';
                    const showDateDivider = dateLabel && dateLabel !== prevDateLabel;
                    const showSenderHeader = !prev || prev.senderId !== msg.senderId || showDateDivider;

                    return (
                      <React.Fragment key={msg.id}>
                        {showDateDivider && (
                          <div className="flex items-center justify-center my-2">
                            <span className={`px-3 py-0.5 rounded-full text-[10px] font-bold ${
                              isDark ? 'bg-white/[0.06] text-zinc-400' : 'bg-zinc-100 text-zinc-500'
                            }`}>
                              {dateLabel}
                            </span>
                          </div>
                        )}

                        <div className={`flex items-end gap-2.5 ${isMine ? 'justify-end' : 'justify-start'}`}>
                          {!isMine && (
                            showSenderHeader ? (
                              <div className={`w-7 h-7 rounded-full text-[10px] font-extrabold text-white flex items-center justify-center shrink-0 ${msg.senderAvatarBg || 'bg-indigo-600'}`}>
                                {msg.senderAvatar || msg.senderName.charAt(0).toUpperCase()}
                              </div>
                            ) : (
                              <div className="w-7 shrink-0" />
                            )
                          )}

                          <div className={`max-w-[75%] ${isMine ? 'items-end' : 'items-start'} flex flex-col`}>
                            {showSenderHeader && !isMine && (
                              <span className={`text-[10px] font-bold mb-0.5 ml-1 ${muted}`}>
                                {msg.senderName}
                              </span>
                            )}
                            <div
                              className={`px-3.5 py-2 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap break-words ${
                                isMine
                                  ? 'bg-indigo-600 text-white rounded-br-md shadow-sm'
                                  : isDark
                                  ? 'bg-white/[0.07] text-zinc-100 rounded-bl-md'
                                  : 'bg-zinc-100 text-zinc-900 rounded-bl-md'
                              } ${msg.pending ? 'opacity-70' : ''}`}
                            >
                              {msg.imageUrl && (
                                <button
                                  type="button"
                                  onClick={() => setLightboxUrl(msg.imageUrl)}
                                  className="block rounded-xl overflow-hidden mb-1.5 last:mb-0 hover:opacity-95 transition"
                                  title="Click to view full size"
                                >
                                  <img
                                    src={msg.imageUrl}
                                    alt="Shared image"
                                    className="max-w-[260px] sm:max-w-[320px] max-h-[260px] object-cover rounded-xl"
                                  />
                                </button>
                              )}
                              {msg.body && <div>{msg.body}</div>}
                            </div>
                            <span className={`text-[9px] mt-0.5 px-1 inline-flex items-center gap-1 ${muted}`}>
                              {formatShortTime(msg.createdAt)}
                              {isMine && <CheckCheck className="w-3 h-3 text-indigo-400" />}
                            </span>
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })
                )}
                <div ref={threadEndRef} />
              </div>

              {/* Pending WebP Image Preview */}
              {(pendingImage || convertingImg) && (
                <div className={`px-4 py-2.5 border-t flex items-center gap-3 ${divider}`}>
                  {convertingImg ? (
                    <div className={`flex items-center gap-2 text-xs ${muted}`}>
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                      <span>Converting image to WebP...</span>
                    </div>
                  ) : pendingImage && (
                    <>
                      <img
                        src={pendingImage.dataUrl}
                        alt="Preview"
                        className="w-12 h-12 rounded-xl object-cover border border-white/15 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-emerald-400">
                          Ready as WebP • {formatBytes(pendingImage.webpSize)}
                        </div>
                        <div className={`text-[10px] ${muted}`}>
                          {pendingImage.width}×{pendingImage.height}px
                          {pendingImage.originalSize > pendingImage.webpSize
                            ? ` • saved ${Math.round((1 - pendingImage.webpSize / pendingImage.originalSize) * 100)}% (was ${formatBytes(pendingImage.originalSize)})`
                            : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingImage(null)}
                        className="p-1.5 rounded-full hover:bg-white/10 text-zinc-400 hover:text-rose-400"
                        title="Remove image"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* Composer */}
              <form onSubmit={handleSend} className={`p-3 border-t flex items-end gap-2 ${divider}`}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImageFile(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={convertingImg}
                  className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 transition ${
                    isDark
                      ? 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/[0.1] hover:text-indigo-300'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                  }`}
                  title="Attach image (auto-converts to compact WebP)"
                >
                  <ImagePlus className="w-4 h-4" />
                </button>
                <textarea
                  rows={1}
                  value={composer}
                  onChange={(e) => setComposer(e.target.value)}
                  onPaste={handleComposerPaste}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend(e);
                    }
                  }}
                  aria-label={`Message ${activeConv.displayName}`}
                  placeholder={isPhone ? 'Write a message…' : `Message ${activeConv.displayName}... (Enter to send, paste screenshot)`}
                  title="Enter to send, Shift+Enter for a new line"
                  className={`flex-1 resize-none rounded-2xl border px-4 py-2.5 text-xs outline-none max-h-32 ${
                    isDark
                      ? 'bg-white/[0.04] border-white/10 text-white placeholder-white/40 focus:border-indigo-500'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder-zinc-400 focus:border-indigo-500'
                  }`}
                />
                <button
                  type="submit"
                  disabled={(!composer.trim() && !pendingImage) || sending || convertingImg}
                  className="w-10 h-10 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shrink-0 disabled:opacity-40 shadow-md"
                  title="Send message"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Fullscreen Image Lightbox */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl('')}
          className="fixed inset-0 z-[120] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl('')}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Full size"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-2xl shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
