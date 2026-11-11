import {cp,mkdir,writeFile,rm} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});await mkdir('dist',{recursive:true});await cp('public','dist',{recursive:true});await mkdir('dist/api',{recursive:true});await writeFile('dist/api/config',JSON.stringify({demo:true}));console.log('Built labeled static demo in dist/.');
