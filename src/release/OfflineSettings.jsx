import React, {useSyncExternalStore} from 'react';
import {installGame, offlineState, retryOffline, subscribeOffline} from './registerOffline.js';

const labels = {
  checking: 'Preparing offline play…',
  failed: 'Offline files incomplete',
  ready: 'Ready to play offline',
  update: 'Update ready',
  unsupported: 'Offline play unavailable',
};

export function OfflineSettings({ios}) {
  const {status, prompt, installed} = useSyncExternalStore(subscribeOffline, offlineState);
  let help;
  if (status === 'update') help = 'Close all Overswing windows and reopen to update.';
  else if (status === 'failed') help = 'Check your connection and free space, then retry.';
  else if (status === 'checking') help = 'Keep the game open until the download finishes.';
  else if (status === 'unsupported') help = 'Open the game in a browser with site storage enabled.';
  else if (!installed && !prompt) help = ios
    ? 'Tap Share, then Add to Home Screen. Open the app once while online.'
    : 'Look for Install or Add to Home Screen in your browser menu.';
  return <div className="offlineSettings" data-offline={status}>
    <div role="status">
      <strong>{labels[status]}</strong>
      {help && <small>{help}</small>}
    </div>
    {status === 'failed' && <button type="button" onClick={retryOffline}>RETRY</button>}
    {!installed && prompt && status === 'ready' &&
      <button type="button" onClick={installGame}>INSTALL</button>}
  </div>;
}
