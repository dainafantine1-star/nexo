import {cpSync,mkdirSync,rmSync,existsSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {spawnSync} from 'node:child_process';
const root=resolve('.'),target=join(root,'dist','public');
for(const file of readdirSync(join(root,'public')).filter(f=>f.endsWith('.js')).map(f=>'public/'+f)){const check=spawnSync(process.execPath,['--check',file],{stdio:'inherit'});if(check.status!==0)process.exit(check.status||1);}
if(!existsSync(join(root,'public/index.html')))throw new Error('Interface ausente.');
mkdirSync(target,{recursive:true});cpSync(join(root,'public'),target,{recursive:true});
console.log('Interface validada e copiada para dist/public. O servidor TypeScript executa com Node.js 24.');

if(process.platform==='win32'){const plugin=spawnSync('powershell',['-NoProfile','-ExecutionPolicy','Bypass','-File',join(root,'scripts','build-plugin.ps1')],{stdio:'inherit',windowsHide:true});if(plugin.status!==0)process.exit(plugin.status||1);}
