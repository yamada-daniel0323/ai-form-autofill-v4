import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import Settings from './pages/Settings';
import Submission from './pages/Submission';
import Results from './pages/Results';
import './index.css';

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen" style={{ backgroundColor: 'var(--color-background)' }}>
        {/* Header */}
        <header className="bg-white shadow-sm">
          <div className="max-w-7xl mx-auto px-4 py-4">
            <h1 className="text-2xl font-bold" style={{ color: 'var(--color-primary)' }}>お問い合わせフォーム自動送信ツール</h1>
            <nav className="mt-2 flex space-x-4">
              <Link to="/" className="text-gray-600 hover:text-blue-600 transition">設定</Link>
              <Link to="/submission" className="text-gray-600 hover:text-blue-600 transition">実行</Link>
              <Link to="/results" className="text-gray-600 hover:text-blue-600 transition">結果</Link>
            </nav>
          </div>
        </header>

        {/* Main Content */}
        <main className="max-w-7xl mx-auto px-4 py-8">
          <Routes>
            <Route path="/" element={<Settings />} />
            <Route path="/submission" element={<Submission />} />
            <Route path="/results" element={<Results />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
