const http = require('http'); 
const options = {
  hostname: '127.0.0.1',
  port: 3000,
  path: '/api/auth/login',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  }
};

const req = http.request(options, res => {
  let data = '';
  res.on('data', d => data += d);
  res.on('end', () => console.log('Login Response:', data));
});

req.on('error', console.error);
req.write(JSON.stringify({ usuario: 'pizzeria_test_qa', password: 'demo123' }));
req.end();