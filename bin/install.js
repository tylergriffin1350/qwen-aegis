#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const green = '\x1b[32m';
const cyan = '\x1b[36m';
const yellow = '\x1b[33m';
const red = '\x1b[31m';
const dim = '\x1b[2m';
const reset = '\x1b[0m';

const pkg = require('../package.json');

const banner = `
${cyan}  \u2588\u2588\u2588\u2588\u2588\u2557  \u2588\u2588\u2588\u2588\u2588\u2557 \u2588\u2588\u2588\u2588\u2588\u2588\u2557 \u2588\u2588\u2588\u2588\u2588\u2588\u2557
  \u2588\u2588\u2554\u2550\u2550\u2588\u2588\u2557\u2588\u2588\u2554\u2550\u2550\u2588\u2588\u2557\u2588\u2588\u2554\u2550\u2550\u2588\u2588\u2557\u2588\u2588\u2554\u2550\u2550\u2550\u255d
  \u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2551\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2551\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2551\u2588\u2588\u2588\u2588\u2588\u2557  
  \u2588\u2588\u2554\u2550\u2550\u2550\u2588\u2588\u2551\u2588\u2588\u2554\u2550\u2550\u2588\u2588\u2551\u2588\u2588\u2554\u2550\u2550\u2588\u2588\u2551\u2588\u2588\u2554\u2550\u2550\u255d  
  \u2588\u2588\u2588\u2588\u2588\u2588\u2554\u255d\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2551\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2551\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2557
  \u255a\u2550\u2550\u2550\u2550\u2550\u255d \u255a\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u255d\u255a\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u255d\u255a\u2550\u2550\u2550\u2550\u2550\u255d${reset}

  AEGIS ${dim}v${pkg.version}${reset}
  Automated Epistemic Governance & Intelligence System
  for Qwen Code
`;

const args = process.argv.slice(2);
const hasHelp = args.includes('--help') || args.includes('-h');
const hasLocal = args.includes('--local') || args.includes('-l');
const skipTools = args.includes('--skip-tools');

function parseConfigDirArg() {
  const idx = args.findIndex(arg => arg === '--config-dir' || arg === '-c');
  if (idx !== -1) {
    const nextArg = args[idx + 1];
    if (!nextArg || nextArg.startsWith('-')) {
      console.error(`  ${yellow}--config-dir requires a path argument${reset}`);
      process.exit(1);
    }
    return nextArg;
  }
  const configDirArg = args.find(arg => arg.startsWith('--config-dir=') || arg.startsWith('-c='));
  if (configDirArg) return configDirArg.split('=')[1];
  return null;
}

function expandTilde(filePath) {
  if (filePath && filePath.startsWith('~/')) return path.join(os.homedir(), filePath.slice(2));
  return filePath;
}

function copyDir(srcDir, destDir, skipDirs = []) {
  fs.mkdirSync(destDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    if (skipDirs.includes(entry.name)) continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) copyDir(srcPath, destPath, skipDirs);
    else fs.copyFileSync(srcPath, destPath);
  }
}

function countFiles(dir) {
  let count = 0;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) count += countFiles(fullPath);
    else count++;
  }
  return count;
}

function commandExists(cmd) {
  try {
    execSync(`where ${cmd} 2>nul || which ${cmd} 2>/dev/null`, { stdio: 'ignore' });
    return true;
  } catch (e) { return false; }
}

function runInstall(toolName, methods) {
  for (const method of methods) {
    const { check, install } = method;
    try {
      execSync(check, { stdio: 'ignore' });
      console.log(`  Installing ${toolName} via ${method.name}...`);
      execSync(install, { stdio: 'inherit' });
      if (commandExists(toolName)) return true;
    } catch (e) { /* try next method */ }
  }
  return false;
}

console.log(banner);

if (hasHelp) {
  console.log(`  ${yellow}Usage:${reset} npx qwen-aegis [options]

  ${yellow}Options:${reset}
    ${cyan}-l, --local${reset}              Install to ./.qwen/ instead of global
    ${cyan}-c, --config-dir <path>${reset}  Specify custom Qwen config directory
    ${cyan}--skip-tools${reset}             Skip OSS analysis tool installation
    ${cyan}-h, --help${reset}               Show this help message

  ${yellow}Examples:${reset}
    ${dim}# Install globally (default)${reset}
    npx qwen-aegis

    ${dim}# Install to current project only${reset}
    npx qwen-aegis --local

    ${dim}# Skip external tool installation${reset}
    npx qwen-aegis --skip-tools

  ${yellow}What gets installed:${reset}
    ${cyan}commands/qwen-aegis/${reset}       8 slash commands
    ${cyan}aegis/${reset}                    Framework (core, transform, domains, schemas, rules, tools)
`);
  process.exit(0);
}

const explicitConfigDir = parseConfigDirArg();
const configDir = expandTilde(explicitConfigDir) || expandTilde(process.env.QWEN_CONFIG_DIR);
const globalDir = configDir || path.join(os.homedir(), '.qwen');
const qwenDir = hasLocal ? path.join(process.cwd(), '.qwen') : globalDir;
const aegisDest = path.join(qwenDir, 'aegis');
const cmdsDest = path.join(qwenDir, 'commands', 'qwen-aegis');

const locationLabel = hasLocal
  ? qwenDir.replace(process.cwd(), '.')
  : qwenDir.replace(os.homedir(), '~');

if (fs.existsSync(aegisDest) || fs.existsSync(cmdsDest)) {
  console.log(`  ${yellow}Existing installation found at ${locationLabel}${reset}`);
  console.log(`  Updating...`);
  if (fs.existsSync(aegisDest)) fs.rmSync(aegisDest, { recursive: true, force: true });
  if (fs.existsSync(cmdsDest)) fs.rmSync(cmdsDest, { recursive: true, force: true });
}

console.log(`  Installing to ${cyan}${locationLabel}${reset}\n`);

const src = path.join(__dirname, '..');

// Copy framework
copyDir(path.join(src, 'src'), aegisDest);
const fwCount = countFiles(aegisDest);
console.log(`  ${green}+${reset} aegis/ ${dim}(${fwCount} framework files)${reset}`);

// Copy commands
copyDir(path.join(src, 'commands'), cmdsDest);
const cmdCount = countFiles(cmdsDest);
console.log(`  ${green}+${reset} commands/qwen-aegis/ ${dim}(${cmdCount} commands)${reset}`);

// Tool installation
if (skipTools) {
  console.log(`  ${dim}--skip-tools: Skipping OSS analysis tool installation${reset}`);
} else {
  console.log(`\n  ${yellow}OSS Analysis Tools${reset}`);
  console.log(`  ${dim}Each tool is optional — install what you need now, add more later.${reset}\n`);

  const tools = [
    {
      name: 'semgrep',
      desc: 'Static analysis — security, correctness, code quality',
      check: () => commandExists('semgrep'),
      install: [
        { name: 'npm', install: () => execSync('npm install -g semgrep', { stdio: 'inherit' }) },
        { name: 'pip', install: () => execSync('pip install semgrep', { stdio: 'inherit' }) },
      ]
    },
    {
      name: 'trivy',
      desc: 'Vulnerability scanner — OS packages, dependencies, IaC',
      check: () => commandExists('trivy'),
      install: [
        {
          name: 'scoop',
          install: () => execSync('scoop install trivy', { stdio: 'inherit' })
        },
        {
          name: 'winget',
          install: () => execSync('winget install aquasecurity.trivy', { stdio: 'inherit' })
        },
      ]
    },
    {
      name: 'gitleaks',
      desc: 'Secrets detection — API keys, tokens, passwords',
      check: () => commandExists('gitleaks'),
      install: [
        {
          name: 'scoop',
          install: () => execSync('scoop install gitleaks', { stdio: 'inherit' })
        },
        {
          name: 'choco',
          install: () => execSync('choco install gitleaks', { stdio: 'inherit' })
        },
      ]
    },
    {
      name: 'checkov',
      desc: 'Infrastructure-as-Code scanner',
      check: () => commandExists('checkov'),
      install: [
        { name: 'pip', install: () => execSync('pip install checkov', { stdio: 'inherit' }) },
        { name: 'npm', install: () => execSync('npm install -g checkov', { stdio: 'inherit' }) },
      ]
    },
    {
      name: 'syft',
      desc: 'SBOM generator — software bill of materials',
      check: () => commandExists('syft'),
      install: [
        {
          name: 'scoop',
          install: () => execSync('scoop install syft', { stdio: 'inherit' })
        },
        {
          name: 'choco',
          install: () => execSync('choco install syft', { stdio: 'inherit' })
        },
      ]
    },
    {
      name: 'grype',
      desc: 'Vulnerability scanner — CVE matching against SBOM',
      check: () => commandExists('grype'),
      install: [
        {
          name: 'scoop',
          install: () => execSync('scoop install grype', { stdio: 'inherit' })
        },
        {
          name: 'choco',
          install: () => execSync('choco install grype', { stdio: 'inherit' })
        },
      ]
    },
  ];

  const readline = require('readline');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  function prompt(text) {
    return new Promise(resolve => rl.question(text, resolve));
  }

  async function installTools() {
    const installed = [];
    const skipped = [];

    for (const tool of tools) {
      if (tool.check()) {
        console.log(`  ${green}✓${reset} ${tool.name} — already installed`);
        installed.push(tool.name);
        continue;
      }

      console.log(`\n  ${cyan}${tool.name}${reset}`);
      console.log(`  ${dim}${tool.desc}${reset}`);
      const answer = await prompt(`  Install ${tool.name}? [Y/n] `);
      if (answer.trim().toLowerCase() === 'n') {
        skipped.push(tool.name);
        continue;
      }

      let success = false;
      for (const method of tool.install) {
        try {
          if (commandExists(method.name.split(' ')[0]) || method.name === 'pip' || method.name === 'npm') {
            console.log(`  Trying ${method.name}...`);
            method.install();
            if (tool.check()) { success = true; break; }
          }
        } catch (e) { /* try next */ }
      }

      if (success) {
        console.log(`  ${green}✓${reset} ${tool.name} installed`);
        installed.push(tool.name);
      } else {
        console.log(`  ${red}✗${reset} ${tool.name} install failed — you can install manually later`);
        skipped.push(tool.name);
      }
    }

    rl.close();

    console.log(`\n  ${green}Tools: ${installed.length}/${tools.length} installed, ${skipped.length} skipped${reset}`);
    if (skipped.length > 0) {
      console.log(`  ${dim}Skipped: ${skipped.join(', ')} — install manually later if needed${reset}`);
    }
  }

  installTools().catch(() => rl.close());
}

console.log(`
  ${green}Done!${reset} Open Qwen Code and type ${cyan}/aegis:audit${reset} to start.
`);
