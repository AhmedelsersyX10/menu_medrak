import {copyFileSync, mkdirSync} from 'node:fs';
for (const route of ['menu','admin','loyalty','cashier','loyalty-settings']) {
  mkdirSync('dist/'+route,{recursive:true});
  copyFileSync('dist/index.html','dist/'+route+'/index.html');
}
