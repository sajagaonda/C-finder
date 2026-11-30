const path = require('node:path');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');
process.env.NODE_PATH = [path.resolve(__dirname, '..'), process.env.NODE_PATH].filter(Boolean).join(path.delimiter);
Module._initPaths();
require.extensions['.ts'] = (mod, filename) => mod._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true } }).outputText, filename);
const assert = require('node:assert/strict');
const { PRESET_MIDDLE_1111 } = require('../data/uniqMiddle.ts');
const { PRESET_HIGH_2222 } = require('../data/uniqHigh.ts');
const { parseAnswersString, buildScoredFromMiddleTemplate, aggregateBySubFactor, aggregateValuesBySubFactor, computeFinalRIASECByRules } = require('../utils/util.ts');
for (const [name, preset] of [['middle', PRESET_MIDDLE_1111], ['high', PRESET_HIGH_2222]]) {
 for (const mode of ['min','max','mixed']) {
 const answers = preset.map((q,i) => {const [min,max]=q.scoreRange; const n=mode==='min'?min:mode==='max'?max:min+i%(max-min+1);return `${i+1}=${n}`}).join(' ');
 const map=parseAnswersString(answers); assert.equal(Object.keys(map).length,preset.length);
 const scored=buildScoredFromMiddleTemplate(preset,map,{startFrom:7});
 assert.equal(scored.length,preset.length-6);
 const interest=aggregateBySubFactor(scored,'흥미'), aptitude=aggregateBySubFactor(scored,'적성'), values=aggregateValuesBySubFactor(scored);
 assert.ok(interest.length && aptitude.length && values.length);
 const result=computeFinalRIASECByRules(scored,{weights:[1,1,1],highThreshold:5,take:2});
 assert.match(result.code,/^[RIASEC]{1,2}$/);
 console.log(name,mode, 'questions='+preset.length,'scored='+scored.length,'type='+result.code);
 }
}
