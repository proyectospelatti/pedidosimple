const http = require('http'); 
http.get('http://127.0.0.1:3000/api/comercios', res => { 
  let data = ''; 
  res.on('data', c => data+=c); 
  res.on('end', () => console.log('Response:', data.substring(0, 200)));
}).on('error', console.error);