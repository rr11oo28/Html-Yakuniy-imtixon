import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Student from './pages/Student.jsx';
import Admin from './pages/Admin.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Routes>
      <Route path="/admin" element={<Admin />} />
      <Route path="*" element={<Student />} />
    </Routes>
  </BrowserRouter>
);
