import '@fontsource/lora/400.css';
import '@fontsource/lora/600.css';
import '@fontsource/rye';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installSound } from './audio/sound';
import './ui/hud.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
installSound();
createRoot(root).render(<App />);
