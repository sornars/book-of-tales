import { CodexApp } from '@book-of-tales/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { scheherazadeConfig } from './config';
import './theme.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CodexApp config={scheherazadeConfig} />
  </StrictMode>,
);
