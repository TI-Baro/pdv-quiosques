import React from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import './ds/styles.css';
import './app.css';
import { TotemHome } from './totem/Totem';
import { PainelHome } from './painel/Painel';

const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/totem" replace /> },
  { path: '/totem/*', element: <TotemHome /> },
  { path: '/painel/*', element: <PainelHome /> },
  { path: '*', element: <Navigate to="/totem" replace /> },
]);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
);
