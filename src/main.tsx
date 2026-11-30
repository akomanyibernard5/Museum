import React from 'react';
import ReactDOM from 'react-dom/client';

// Fonts are bundled locally (no internet needed): a serif for the museum's
// titles. Cloudscape brings its own interface font (Open Sans).
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/400-italic.css';

// AWS Cloudscape (dark mode + museum theme) for the interface. Its stylesheet
// loads first so the museum's own styles can sit on top.
import './styles/cloudscape';
import './styles/global.css';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
