import {instanceLock} from '../server/instance-lock.ts';
import {Store} from '../server/database.ts';
import {resolve,join} from 'node:path';
const root=resolve('.'),directory=resolve(process.env.NEXO_DATA_DIR||join(root,'.data')),release=instanceLock(directory);try{const store=new Store(directory,root);try{await store.bootstrap();}finally{store.close();}}finally{release();}console.log('Ambiente local inicializado. Acessos privados em .data/ACESSOS-LOCAIS.txt.');
