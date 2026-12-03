#!/usr/bin/env node
/**
 * 聚合约束检查（规范条款 → 机器约束的落地入口）
 *
 * 设计原则：
 * - 依赖边界用 TypeScript 解析相对/包名 specifier 的实际落点，不做正则文本匹配；
 * - 文档链接与条款引用按文件真实存在性判定；
 * - 存量违规以显式基线冻结，只拦新增，不把红基线当绿。
 *
 * 用法：node scripts/check-constraints.mjs [--root <dir>] [--tracked-list <file>]
 * 退出码：0 全部通过；1 存在新增违规。
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import ts from 'typescript';

const argv = process.argv.slice(2);
function arg(name, fallback) {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
}

const ROOT = path.resolve(arg('--root', process.cwd()));
const TRACKED_LIST = arg('--tracked-list', null);
const WORKSPACES = ['apps/admin', 'apps/mall', 'packages/core', 'packages/domain'];

/** 已入库 .env 的存量基线（SEC-01：冻结，不再新增）。复审：Node 基线与凭据迁移完成后移除。 */
const ENV_BASELINE = new Set([
  '.env.development',
  '.env.production',
  '.env.test',
  'apps/admin/.env.development',
  'apps/admin/.env.production',
  'apps/admin/.env.test',
  'apps/mall/.env.development',
  'apps/mall/.env.production',
  'apps/mall/.env.test',
]);

const failures = [];
const notes = [];

function fail(check, message) {
  failures.push(`[${check}] ${message}`);
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) out.push(full);
  }
  return out;
}

function rel(p) {
  return path.relative(ROOT, p).split(path.sep).join('/');
}

/** 把 import specifier 解析成仓库内的落点目录；外部包返回 null。 */
function resolveSpecifier(spec, fromFile) {
  if (spec.startsWith('.')) {
    return path.resolve(path.dirname(fromFile), spec);
  }
  if (spec === '@gvray/core' || spec.startsWith('@gvray/core/')) {
    return path.join(ROOT, 'packages/core');
  }
  if (spec === '@gvray/domain' || spec.startsWith('@gvray/domain/')) {
    return path.join(ROOT, 'packages/domain');
  }
  return null;
}

function ownerOf(file) {
  const r = rel(file);
  return WORKSPACES.find((w) => r.startsWith(w + '/'));
}

const FORBIDDEN = [
  { owner: 'packages/core', target: 'packages/domain', rule: 'ARCH-01', why: 'core 不得依赖 domain' },
  { owner: 'packages/domain', target: 'apps/', rule: 'ARCH-01', why: 'packages 不得依赖 apps' },
  { owner: 'packages/core', target: 'apps/', rule: 'ARCH-01', why: 'packages 不得依赖 apps' },
  { owner: 'apps/admin', target: 'apps/mall', rule: 'ARCH-02', why: 'admin 不得引用 mall（含相对路径）' },
  { owner: 'apps/mall', target: 'apps/admin', rule: 'ARCH-02', why: 'mall 不得引用 admin（含相对路径）' },
];

function collectImports(file) {
  const text = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const specs = [];
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        specs.push({ spec: node.moduleSpecifier.text, pos: node.getStart(sf) });
      }
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const a = node.arguments[0];
      if (a && ts.isStringLiteral(a)) specs.push({ spec: a.text, pos: node.getStart(sf) });
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
  return specs;
}

function checkDependencyBoundaries() {
  for (const ws of WORKSPACES) {
    const dir = path.join(ROOT, ws);
    if (!fs.existsSync(dir)) continue;
    for (const file of walk(dir)) {
      const owner = ownerOf(file);
      for (const { spec } of collectImports(file)) {
        const target = resolveSpecifier(spec, file);
        if (!target) continue;
        const targetRel = rel(target);
        for (const rule of FORBIDDEN) {
          if (rule.owner !== owner) continue;
          if (!targetRel.startsWith(rule.target)) continue;
          fail(rule.rule, `${rel(file)} → '${spec}'：${rule.why}`);
        }
      }
    }
  }
  notes.push(`依赖边界：扫描 ${WORKSPACES.length} 个 workspace`);
}

function listTracked() {
  if (TRACKED_LIST) {
    return fs
      .readFileSync(TRACKED_LIST, 'utf8')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

const LINK_RE = /\]\(([^)\s]+)\)/g;
/** 不参与文档检查的目录：工具态数据、归档、构建产物。 */
const DOC_SKIP = ['.workbuddy/', '.agents/', 'node_modules/', 'dist/', 'reports/'];

function checkDocLinks(tracked) {
  const mdFiles = tracked.filter(
    (f) =>
      f.endsWith('.md') &&
      !DOC_SKIP.some((p) => f.startsWith(p)) &&
      fs.existsSync(path.join(ROOT, f)),
  );
  for (const f of mdFiles) {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const m of text.matchAll(LINK_RE)) {
      const target = m[1];
      if (/^(https?:|mailto:|#|<)/.test(target)) continue;
      const clean = decodeURI(target.split('#')[0]);
      if (!clean) continue;
      const abs = path.resolve(path.dirname(path.join(ROOT, f)), clean);
      if (!fs.existsSync(abs)) fail('DOC-02', `${f} 的链接悬空：${target}`);
    }
  }
  notes.push(`文档链接：检查 ${mdFiles.length} 份 Markdown`);
}

function checkEnvTracked(tracked) {
  const envs = tracked.filter((f) => /(^|\/)\.env(\.|$)/.test(f));
  for (const f of envs) {
    if (f.endsWith('.env.example')) continue;
    if (ENV_BASELINE.has(f)) continue;
    fail('SEC-01', `新增入库的环境变量文件：${f}`);
  }
  notes.push(`环境变量：已入库 ${envs.length} 个（基线 ${ENV_BASELINE.size} 个，冻结）`);
}

function checkClauseRefs(tracked) {
  const standards = tracked.filter((f) => f.startsWith('docs/standards/') && f.endsWith('.md'));
  const defined = new Set();
  for (const f of standards) {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const m of text.matchAll(/^\*\*([A-Z]+-\d{2})｜/gm)) defined.add(m[1]);
  }
  if (defined.size === 0) {
    fail('DOC-03', '未在 docs/standards/ 找到任何条款定义');
    return;
  }
  const refs = tracked.filter(
    (f) => (f === 'AGENTS.md' || f.endsWith('.md')) && fs.existsSync(path.join(ROOT, f)),
  );
  for (const f of refs) {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const m of text.matchAll(/`([A-Z]+-\d{2})`/g)) {
      if (!defined.has(m[1])) fail('DOC-03', `${f} 引用了不存在的条款：${m[1]}`);
    }
  }
  notes.push(`条款引用：定义 ${defined.size} 条，引用全部可解析`);
}

const tracked = listTracked();
checkDependencyBoundaries();
checkDocLinks(tracked);
checkEnvTracked(tracked);
checkClauseRefs(tracked);

if (notes.length) for (const n of notes) console.log(`· ${n}`);
if (failures.length) {
  console.error(`\n约束检查失败（${failures.length}）：`);
  for (const f of failures) console.error(`  ${f}`);
  process.exit(1);
}
console.log('\n约束检查通过');
