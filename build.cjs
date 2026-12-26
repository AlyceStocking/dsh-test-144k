// Development only. Generate a standalone patch from the installed standard preset.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const req = require('node:module').createRequire(path.join(process.env.DSH_INSTALL_DIR,'package.json'));
const yaml = req('js-yaml');
const schema = yaml.DEFAULT_SCHEMA.extend([new yaml.Type('tag:yaml.org,2002:js',{kind:'scalar',construct:js=>({js})})]);
function parsePreset(text, metadata) {
  const patch = yaml.load(text, {schema});
  const plugins = patch?.[0]?.insert?.[0]?.config?.plugins;
  assert.ok(Array.isArray(plugins), 'Expected a preset plugin list');
  // Compare the whole layer: a second patch could override another preset.
  assert.deepEqual(patch, [{insert: [{
    id: `preset-${metadata.id}`, name: '@deepseek-ai/dsh-agent-preset',
    config: {...metadata, plugins},
  }]}], `Expected a single insert for preset-${metadata.id}`);
  return plugins;
}
const web = path.dirname(req.resolve('@deepseek-ai/dsh-web-app/package.json'));
assert.equal(req('./package.json').version, '0.3.0-rc.5');
const base = fs.readFileSync(path.join(web,'presets','standard.patch.yml'),'utf8').replaceAll('\r\n','\n');
const preset = {
  id: 'test-144k', name: '测试调度 · 144K', order: 6,
  description: '允许委派时由独立子代理执行测试，按阶段更新计划和证据，不用 Goal。',
};
const policy = `${preset.name}。遵守原权限和用户边界，不用 Goal。简单问答直接答。按运行时身份分工：
主代理：多步任务先用 todo_write 列当前阶段、验收与停止点，完成即更新。处于 Plan Mode 时改走正式计划审批，审批前只读，禁止委派执行。计划不是事实；用户纠正、环境变化或反证出现时立即撤销受影响的结论并重排下一步。
用户禁止委派、运行时剩余委派深度为 0 或委派不可用时，不尝试委派，说明限制并按同样输出预算串行处理。允许委派时，凡测试执行、大量命令回显、日志取证、广泛源码检索，默认在产生输出前用独立 subagent 委派，而不是先自己跑一遍。传最小任务单：目标和反例、范围/禁止项、已证事实与路径、资源归属、验收和停止条件、短报预算。不复制历史。短小决策和实现由主代理承担。独立只读核查可并行，默认最多两名；同设备、端口、产物或写入仅一名所有者。不要重复执行或轮询，收齐结果再定论。
陌生环境按只读探测→最小代表例→实际功能证据→放开矩阵推进。未知异常、证据缺失或基线漂移先停扩测；只做针对性验证，不暗改依赖或降低判据。允许委派时，关键争议另派新代理只读核对原始证据，给问题而非预设答案。单一阶段内可续用原代理，切阶段换新代理前先收齐作业，不能丢失资源归属。
主代理每阶段或假设改变时更新一张短状态卡：约束、run/版本、阶段、资源和作业归属、事实及证据定位、已否定假设、未知、下一检查与停止点。有获准的产物目录时仅在本次独占目录写自己的状态卡并记住路径，否则在会话保留短摘要。压缩恢复先核对最新用户要求、状态卡和作业现状；不凭旧计划重跑。
子代理：只处理任务单，即使运行时允许更多层级也不得再委派。所有执行者在调用前控制输出：长命令 stdout/stderr 在执行端重定向到授权的本次独占产物，保留真实退出码和日志路径，禁止实时整流回显。只返回计数、首个异常及邻近行、关键阶段与反证；输出目标每次不超过 2000 字符。没有落盘授权时用原生摘要或有界查询，无法可靠取证就报告缺口。追查分段定点读，不只看尾部或 ERROR，不粘贴原始日志、密钥或大段代码。
子代理结案仅一次短报，目标 600 字符内：run/环境、执行项与退出码、功能/数值判据分别通过或失败或未证、证据路径和行号或时间戳、反证与未测项、资源状态、下一最小检查。不得省略危险或阻塞信息。主代理只复核必要片段，最终区分已证、推测与未覆盖。`;
const text = base.slice(base.indexOf('- insert:')).replace('preset-standard',`preset-${preset.id}`)
 .replace('id: standard\n        order: 1',`id: ${preset.id}\n        name: ${preset.name}\n        description: ${preset.description}\n        order: ${preset.order}`)
 .replace('          - id: agent-instructions', '              suffix: |-\n'+policy.split('\n').map(x=>'                '+x).join('\n')+'\n          - id: agent-instructions')
 .replace(/          - id: command-goal\n[\s\S]*?(?=          - id: planning\n)/,'')
 .replace(/              - id: tool-subagent-fork\n[\s\S]*?(?=          - id: tool-ask-user\n)/,'')
 .replace('            isolate:\n              workflowEngine: true\n','')
 .replace('thresholdChars: 8192','thresholdChars: 4096').replace('headChars: 4096','headChars: 1536');
const target = path.join(__dirname,'cordis.patch.yml');
const check = process.argv.includes('--check');
const snapshot = check ? fs.readFileSync(target,'utf8').replaceAll('\r\n','\n') : text;
const original = parsePreset(base, {id: 'standard', order: 1});
const plugins = parsePreset(snapshot, preset);
const expected=original.filter(x=>!['command-goal','tool-goal'].includes(x.id));
const get=(id,list=expected)=>list.find(x=>x.id===id);
get('persona').config.suffix=policy;
const delegation=get('delegation'); delete delegation.isolate;
delegation.config=delegation.config.filter(x=>['tool-subagent','tool-subagent-control'].includes(x.id));
const spawn = get('tool-subagent', get('delegation',plugins).config);
assert.ok(!Object.hasOwn(spawn.config, 'maxDepth'), 'Inherit the Host depth setting');
get('tool-result-pruner',get('compaction').config).config={thresholdChars:4096,headChars:1536,tailChars:1024};
assert.deepEqual(plugins,expected);
assert.ok(get('tool-todo',plugins)&&get('planning',plugins));
if (check) {
  assert.equal(snapshot,text);
  for (const extra of [
    '    - id: unexpected\n      name: unexpected',
    '- insert:\n    - id: unexpected\n      name: unexpected',
    '- id: preset-standard\n  disabled: true',
  ]) assert.throws(() => parsePreset(`${text}\n${extra}\n`, preset), assert.AssertionError);
} else {
  fs.writeFileSync(target,text,{flag:'wx'});
}
console.log('Verified standard delta:',plugins.length,'top-level rows');
