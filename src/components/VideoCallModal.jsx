import React, { useEffect, useRef, useState } from 'react';
import { JitsiMeeting } from '@jitsi/react-sdk';
import { Copy, Check, PhoneOff, Video, ShieldAlert, Users, ExternalLink } from 'lucide-react';
import { api, getToken } from '../api/client';

export default function VideoCallModal({
  meeting,
  jaasTenant = '',
  currentUser,
  onClose,
  onEndMeeting,
  onParticipantJoin,
  onParticipantLeave,
}) {
  const [copied, setCopied] = useState(false);
  const [endedNotice, setEndedNotice] = useState(false);
  const [jitsiJwt, setJitsiJwt] = useState(null);
  const [jwtReady, setJwtReady] = useState(false);
  const joinedRef = useRef(false);
  const leftRef = useRef(false);
  const apiRef = useRef(null);

  const roomName = meeting?.roomName || '';
  const hasJaaS = Boolean(jaasTenant && jaasTenant.trim());
  const domain = hasJaaS ? '8x8.vc' : 'meet.jit.si';
  const fullRoomName = hasJaaS ? `${jaasTenant.trim()}/${roomName}` : roomName;
  const inviteUrl = `${window.location.origin}/join/${encodeURIComponent(roomName)}`;

  const isHostOrAdmin =
    currentUser?.role === 'ADMIN' ||
    (meeting?.hostId && currentUser?.id && meeting.hostId === currentUser.id) ||
    (meeting?.createdBy && currentUser?.email && meeting.createdBy.toLowerCase() === currentUser.email.toLowerCase());

  useEffect(() => {
    let active = true;
    joinedRef.current = false;
    leftRef.current = false;
    setEndedNotice(false);
    setJwtReady(false);

    if (roomName && hasJaaS) {
      api.getMeetingToken(roomName)
        .then((res) => { if (active) setJitsiJwt(res?.jwt || null); })
        .catch(() => { if (active) setJitsiJwt(null); })
        .finally(() => { if (active) setJwtReady(true); });
    } else {
      setJitsiJwt(null);
      setJwtReady(true);
    }

    const sendLeaveKeepalive = () => {
      if (joinedRef.current && !leftRef.current && roomName) {
        leftRef.current = true;
        const token = getToken();
        try {
          fetch(`/api/meetings/${encodeURIComponent(roomName)}/leave`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({
              participantName: currentUser?.name || 'Synchronous Member',
              participantEmail: currentUser?.email || '',
            }),
            keepalive: true,
          });
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('pagehide', sendLeaveKeepalive);
    window.addEventListener('beforeunload', sendLeaveKeepalive);

    return () => {
      active = false;
      window.removeEventListener('pagehide', sendLeaveKeepalive);
      window.removeEventListener('beforeunload', sendLeaveKeepalive);
      if (joinedRef.current && !leftRef.current && roomName && onParticipantLeave) {
        leftRef.current = true;
        onParticipantLeave(roomName);
      }
    };
  }, [roomName, hasJaaS]);

  if (!meeting) return null;

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleLeaveCall = async () => {
    if (joinedRef.current && !leftRef.current && onParticipantLeave) {
      leftRef.current = true;
      await onParticipantLeave(roomName);
    }
    try {
      apiRef.current?.executeCommand?.('hangup');
    } catch {
      // ignore
    }
    onClose?.();
  };

  const handleEndCall = async () => {
    if (joinedRef.current && !leftRef.current && onParticipantLeave) {
      leftRef.current = true;
      await onParticipantLeave(roomName);
    }
    if (onEndMeeting) {
      await onEndMeeting(meeting.id);
    }
    try {
      apiRef.current?.executeCommand?.('hangup');
    } catch {
      // ignore
    }
    setEndedNotice(true);
    onClose?.();
  };

  return (
    <div className="fixed inset-0 z-[80] bg-[#0b0914]/95 backdrop-blur-md flex flex-col">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-white/10 bg-[#141122]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#635BFF] to-[#EC4899] flex items-center justify-center text-white shrink-0">
            <Video size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                {meeting.title || roomName}
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Live
              </span>
            </div>
            <p className="text-[11px] text-white/50 truncate">
              Room: {roomName} {hasJaaS ? '• 8x8.vc JaaS' : '• Jitsi Meet'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleCopyInvite}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-white border border-white/10 transition"
          >
            {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
            {copied ? 'Invite Copied' : 'Copy Invite Link'}
          </button>

          {isHostOrAdmin && (
            <button
              type="button"
              onClick={handleEndCall}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition"
            >
              <ShieldAlert size={14} />
              End Call for All
            </button>
          )}

          <button
            type="button"
            onClick={handleLeaveCall}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 text-white transition"
          >
            <PhoneOff size={14} />
            Leave Call
          </button>
        </div>
      </div>

      {/* Embedded Jitsi Room */}
      <div className="flex-1 relative min-h-0">
        {endedNotice ? (
          <div className="h-full flex flex-col items-center justify-center text-white gap-3">
            <Users size={36} className="text-white/40" />
            <p className="text-sm font-semibold">Call ended.</p>
          </div>
        ) : !jwtReady ? (
          <div className="h-full flex flex-col items-center justify-center text-white gap-3">
            <Video size={32} className="text-[#635BFF] animate-pulse" />
            <p className="text-xs text-white/60">Preparing encrypted room...</p>
          </div>
        ) : !hasJaaS ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center text-white">
            <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#141122] p-8 space-y-5 shadow-2xl">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-[#635BFF] to-[#EC4899] flex items-center justify-center text-white shadow-lg">
                <Video size={26} />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-extrabold tracking-tight">{meeting.title || roomName}</h3>
                <p className="text-xs text-white/60 leading-relaxed">
                  Public <span className="font-mono text-white/80">meet.jit.si</span> blocks embedded frames in browsers.
                  Open this room in a new tab to join with full audio, video, and screen share.
                </p>
              </div>
              <a
                href={`https://meet.jit.si/${encodeURIComponent(roomName)}`}
                target="_blank"
                rel="noreferrer"
                onClick={() => {
                  if (!joinedRef.current) {
                    joinedRef.current = true;
                    onParticipantJoin?.(roomName);
                  }
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-sm font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/25 transition"
              >
                <span>Join Meeting in New Tab</span>
                <ExternalLink size={15} />
              </a>
              <div className="text-[11px] text-white/40 pt-1">
                Room: <span className="font-mono text-white/65">{roomName}</span> • Add <span className="font-mono text-white/65">JAAS_TENANT</span> to embed calls directly in-app.
              </div>
            </div>
          </div>
        ) : (
          <JitsiMeeting
            domain={domain}
            roomName={fullRoomName}
            {...(jitsiJwt ? { jwt: jitsiJwt } : {})}
            configOverwrite={{
              prejoinPageEnabled: false,
              startWithAudioMuted: false,
              startWithVideoMuted: false,
              disableDeepLinking: true,
              notifications: [],
            }}
            interfaceConfigOverwrite={{
              SHOW_JITSI_WATERMARK: false,
              SHOW_WATERMARK_FOR_GUESTS: false,
              SHOW_BRAND_WATERMARK: false,
              HIDE_INVITE_MORE_HEADER: true,
              DISABLE_JOIN_LEAVE_NOTIFICATIONS: true,
            }}
            userInfo={{
              displayName: currentUser?.name || 'Synchronous Member',
              email: currentUser?.email || '',
            }}
            onApiReady={(externalApi) => {
              apiRef.current = externalApi;
              externalApi.addListener('videoConferenceJoined', () => {
                if (!joinedRef.current) {
                  joinedRef.current = true;
                  onParticipantJoin?.(roomName);
                }
              });
              externalApi.addListener('videoConferenceLeft', async () => {
                if (joinedRef.current && !leftRef.current) {
                  leftRef.current = true;
                  await onParticipantLeave?.(roomName);
                }
                onClose?.();
              });
            }}
            getIFrameRef={(iframeRef) => {
              if (iframeRef) {
                iframeRef.style.height = '100%';
                iframeRef.style.width = '100%';
                iframeRef.style.border = '0';
              }
            }}
          />
        )}
      </div>
    </div>
  );
}
