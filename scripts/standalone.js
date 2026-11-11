import {readFile,writeFile} from 'node:fs/promises';
const html=await readFile('public/index.html','utf8'),css=await readFile('public/style.css','utf8'),js=await readFile('public/app.js','utf8');
await writeFile('../Relay-preview.html',html.replace('<link rel="stylesheet" href="/style.css">',`<style>${css}</style>`).replace('<script src="/app.js" defer></script>','').replace('</body>',`<script>window.RELAY_DEMO=true;${js}</script></body>`));
console.log('Standalone preview written.');
