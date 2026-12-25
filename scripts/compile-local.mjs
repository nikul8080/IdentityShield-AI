import {readFile,writeFile} from 'node:fs/promises';
import ts from 'typescript';
const source=(await readFile('app/api/[...path]/route.ts','utf8')).replace('import { env } from "cloudflare:workers";','import { env } from "./env.mjs";');
const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
await writeFile('local/api.mjs','// Generated from app/api/[...path]/route.ts by scripts/compile-local.mjs\n'+code);
console.log('Compiled portable local API');
