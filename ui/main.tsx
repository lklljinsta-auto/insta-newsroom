import {createRoot} from 'react-dom/client';
import Dashboard from './Dashboard';
import './panels.css';
import {startGoogleSession} from './drive';
startGoogleSession(()=>createRoot(document.getElementById('root')!).render(<Dashboard/>));
