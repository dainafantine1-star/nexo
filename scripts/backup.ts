import {instanceLock} from '../server/instance-lock.ts';
import {uploadBackup,verifySealed,type S3Config} from '../server/s3-backup.ts';
import {platformSecret} from '../server/platform.ts';
import{readFileSync}from'node:fs';
import { resolve,join } from 'node:path';
import { existsSync } from 'node:fs';
import { Store } from '../server/database.ts';
import { createBackup,verifyBackup,restoreBackup } from '../server/backups.ts';
const root=resolve('.'),directory=resolve(process.env.NEXO_DATA_DIR||join(root,'.data')),[command,id]=process.argv.slice(2);
if(command!=='unseal'&&!existsSync(join(directory,'agency.sqlite')))throw Error('O NexoCRM ainda não foi inicializado.');
if(command==='external'){const release=instanceLock(directory);let store:Store|undefined;try{store=new Store(directory,root);const c=platformSecret<S3Config|null>(store,'backup',null);if(!c)throw Error('Configure o destino no acesso da plataforma.');const result=await uploadBackup(store,c);console.log('Backup externo verificado: '+result.id);}finally{store?.close();release();}}
else if(command==='unseal'&&id&&process.argv[4]){const target=resolve(directory,'external-restores',crypto.randomUUID()),manifest=await verifySealed(resolve(id),readFileSync(resolve(process.argv[4])),target);console.log('Cópia recuperada com integrações pausadas: '+restoreBackup(target,manifest.id));}
else if(command==='create'){const release=instanceLock(directory);let store:Store|undefined;try{store=new Store(directory,root);const result=createBackup(store);console.log('Backup verificado: '+result.id);}finally{store?.close();release();}}
else if(command==='verify'&&id){const result=verifyBackup(directory,id);console.log('Integridade confirmada: '+result.files.length+' arquivos.');}
else if(command==='restore'&&id){console.log('Cópia restaurada isolada em: '+restoreBackup(directory,id));console.log('A instalação ativa não foi alterada. Integrações estão desativadas na cópia restaurada.');}
else console.log('Uso: node scripts/backup.ts create | external | verify ID | restore ID | unseal ARQUIVO CHAVE');
