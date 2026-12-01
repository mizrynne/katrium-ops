import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import type { ChannelAuthorizationCallback } from 'pusher-js';
import { isOfflineDemoMode } from '@/lib/axios';

type ChannelAuthData = Parameters<ChannelAuthorizationCallback>[1];

declare global {
  interface Window {
    Pusher: typeof Pusher;
  }
}

let cachedEchoClient: Echo<'reverb'> | null = null;

export function getEchoClient(): Echo<'reverb'> | null {
  const apiUrl = import.meta.env.VITE_API_URL?.trim();
  const reverbKey = import.meta.env.VITE_REVERB_APP_KEY?.trim();

  if (isOfflineDemoMode() || !apiUrl || !reverbKey) {
    return null;
  }

  if (cachedEchoClient) {
    return cachedEchoClient;
  }

  window.Pusher = Pusher;

  cachedEchoClient = new Echo({
    broadcaster: 'reverb',
    key: reverbKey,
    wsHost: import.meta.env.VITE_REVERB_HOST || 'localhost',
    wsPort: import.meta.env.VITE_REVERB_PORT ?? 8080,
    wssPort: import.meta.env.VITE_REVERB_PORT ?? 8080,
    forceTLS: (import.meta.env.VITE_REVERB_SCHEME ?? 'https') === 'https',
    enabledTransports: ['ws', 'wss'],
    authorizer: (channel: { name: string }) => ({
      authorize: (socketId: string, callback: ChannelAuthorizationCallback) => {
        if (isOfflineDemoMode()) {
          callback(new Error('Offline demo mode active'), { auth: '' });
          return;
        }

        fetch(`${apiUrl}/broadcasting/auth`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('katrium_token')}`,
            Accept: 'application/json',
          },
          body: JSON.stringify({
            socket_id: socketId,
            channel_name: channel.name,
          }),
        })
          .then((response) => {
            if (!response.ok) {
              throw new Error(`Broadcasting auth failed: ${response.status}`);
            }
            return response.json() as Promise<ChannelAuthData>;
          })
          .then((data) => callback(null, data))
          .catch((error) => {
            const err = error instanceof Error ? error : new Error(String(error));
            callback(err, { auth: '' });
          });
      },
    }),
  });

  return cachedEchoClient;
}