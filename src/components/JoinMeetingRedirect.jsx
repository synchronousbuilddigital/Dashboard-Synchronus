import React, { useEffect, useState } from 'react';
import { Video, AlertTriangle, ExternalLink, Loader2 } from 'lucide-react';
import { api } from '../api/client';

export default function JoinMeetingRedirect({ roomId }) {
  const [status, setStatus] = useState('checking'); // 'checking' | 'valid' | 'invalid'
  const [meeting, setMeeting] = useState(null);
  const [targetUrl, setTargetUrl] = useState('');

  useEffect(() => {
    let active = true;
    async function verify() {
      try {
        const res = await api.getPublicMeeting(roomId);
        if (!active) return;
        if (!res?.valid || !res?.redirectUrl) {
          setStatus('invalid');
          return;
        }
        setMeeting({ roomName: res.roomName, title: res.title, hostName: res.hostName });
        setTargetUrl(res.redirectUrl);
        setStatus('valid');
        window.location.replace(res.redirectUrl);
      } catch {
        if (active) setStatus('invalid');
      }
    }
    if (roomId) verify();
    else setStatus('invalid');
    return () => {
      active = false;
    };
  }, [roomId]);

  return (
    <div className="min-h-screen bg-[#100e1b] text-white flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#171426] p-8 text-center space-y-4 shadow-2xl">
        {status === 'checking' && (
          <>
            <Loader2 size={36} className="mx-auto text-[#635BFF] animate-spin" />
            <h1 className="text-lg font-bold">Verifying Meeting Room...</h1>
            <p className="text-xs text-white/55">Checking invite link for {roomId}</p>
          </>
        )}

        {status === 'valid' && (
          <>
            <div className="w-12 h-12 rounded-2xl bg-[#635BFF]/20 text-[#635BFF] flex items-center justify-center mx-auto">
              <Video size={24} />
            </div>
            <h1 className="text-lg font-bold">Redirecting to {meeting?.title || roomId}...</h1>
            <p className="text-xs text-white/55">
              If your browser does not redirect automatically, click below.
            </p>
            <a
              href={targetUrl}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#635BFF] hover:bg-[#5249f5] text-white transition"
            >
              <ExternalLink size={14} />
              Join Video Call
            </a>
          </>
        )}

        {status === 'invalid' && (
          <>
            <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle size={24} />
            </div>
            <h1 className="text-lg font-bold">Meeting Invalid or Ended</h1>
            <p className="text-xs text-white/55">
              This meeting room ({roomId || 'unknown'}) does not exist or has already been ended by the host.
            </p>
            <a
              href="/"
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-white transition"
            >
              Go to Synchronous Dashboard
            </a>
          </>
        )}
      </div>
    </div>
  );
}
