import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Settings from './pages/Settings';
import Submission from './pages/Submission';
import Results from './pages/Results';
import { Layout } from './components/Layout';
import './index.css';

function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Settings />} />
          <Route path="/submission" element={<Submission />} />
          <Route path="/results" element={<Results />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
