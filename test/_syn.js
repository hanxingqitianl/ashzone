const fs = require('fs');
const path = require('path');
const s = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const m = s.match(/<script>([\s\S]*)<\/script>/);
try { new Function(m[1]); console.log('syntax OK', m[1].length); } catch (e) { console.log('SYNTAX ERROR', e.message); process.exit(1); }
