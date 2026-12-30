import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

// Ask the browser not to clear saved bits when the device runs low on space.
navigator.storage?.persist?.().catch(() => undefined);

const container = document.getElementById('root');
const root = createRoot(container!);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
