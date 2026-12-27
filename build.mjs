import { mkdir, cp, rm } from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});
await mkdir('dist',{recursive:true});
for(const file of ['index.html','styles.css','roster.js','anim.js','audio-hq.js','game.js','campaign.js','online.js','manifest.webmanifest','assets'])
  await cp(file,'dist/'+file,{recursive:true});
console.log('Static game assets staged in dist/; server files excluded.');
