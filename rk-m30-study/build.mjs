import { mkdir, readFile, writeFile, cp } from 'node:fs/promises';
const read = (name) => readFile(name,'utf8');
const [baseline,next,html,roadmap,cloudAccessPage,client,curriculum,study,cloudRead,worker] = await Promise.all([
  'src/baseline.json','src/next.json','src/page.html','src/roadmap.html','src/cloud-access.html','src/client.js','src/curriculum.mjs','src/study.mjs','src/cloud-read.mjs','src/worker.mjs'
].map(read));
const omitImports=(s)=>s.replace(/^import .+;\r?\n/gm,'');
const page=html.replace('/* CLIENT_SCRIPT */',()=>client);
await mkdir('dist/server',{recursive:true});
await mkdir('dist/.openai',{recursive:true});
await Promise.all([
  writeFile('dist/server/index.js','const baseline = '+baseline+';\nconst nextRows = '+next+';\nconst page = '+JSON.stringify(page)+';\nconst roadmap = '+JSON.stringify(roadmap)+';\n'+'const cloudAccessPage = '+JSON.stringify(cloudAccessPage)+';\n'+curriculum+omitImports(cloudRead)+omitImports(study)+omitImports(worker)),
  cp('.openai/hosting.json','dist/.openai/hosting.json'),
  cp('drizzle','dist/drizzle',{recursive:true}),
]);
