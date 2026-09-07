const route = window.location.pathname.replace(/\/+$/, '') || '/';
if (route === '/' || route === '/funciones') {
  import('./marketing-bootstrap.jsx');
} else {
  import('./app-bootstrap.jsx');
}
