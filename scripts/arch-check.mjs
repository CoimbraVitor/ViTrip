import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "src");

const DOMAIN_FORBIDDEN = [
  /^next(\/|$)/,
  /^react(-dom)?(\/|$)/,
  /^@supabase\//,
  /^@google\//,
  /^leaflet(\/|$)/,
  /^@\/infrastructure(\/|$)/,
  /^@\/app(\/|$)/,
  /^@\/components(\/|$)/,
  /^\.\.\/(infrastructure|app|components)(\/|$)/,
];

const APPLICATION_FORBIDDEN = [
  /^next(\/|$)/,
  /^react(-dom)?(\/|$)/,
  /^@supabase\//,
  /^@google\//,
  /^leaflet(\/|$)/,
  /^@\/infrastructure(\/|$)/,
  /^@\/app(\/|$)/,
  /^@\/components(\/|$)/,
  /^\.\.\/(infrastructure|app|components)(\/|$)/,
];

const IMPORT_RE =
  /(?:import\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?|export\s+[\s\S]*?\s+from\s+|import\s*\()\s*["']([^"']+)["']/g;

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (/\.(ts|tsx|js|mjs)$/.test(entry.name)) files.push(full);
  }
  return files;
}

function checkLayer(layerName, forbiddenPatterns) {
  const layerDir = path.join(SRC, layerName);
  const violations = [];
  for (const file of walk(layerDir)) {
    const content = fs.readFileSync(file, "utf8");
    let match;
    while ((match = IMPORT_RE.exec(content)) !== null) {
      const specifier = match[1];
      if (forbiddenPatterns.some((re) => re.test(specifier))) {
        violations.push({
          file: path.relative(ROOT, file),
          specifier,
        });
      }
    }
  }
  return violations;
}

function checkNoClientSecrets() {
  const violations = [];
  const clientDirs = [path.join(SRC, "components"), path.join(SRC, "app")];
  for (const dir of clientDirs) {
    for (const file of walk(dir)) {
      const content = fs.readFileSync(file, "utf8");
      if (/NEXT_PUBLIC_(GEMINI|SUPABASE_SERVICE_ROLE|APP_ENCRYPTION)/i.test(content)) {
        violations.push({
          file: path.relative(ROOT, file),
          specifier: "Forbidden NEXT_PUBLIC_ secret reference",
        });
      }
      if (/getSession\s*\(/.test(content) && !content.includes("getUser(")) {
        violations.push({
          file: path.relative(ROOT, file),
          specifier: "Forbidden getSession() usage without getUser()",
        });
      }
    }
  }
  return violations;
}

function checkNoMojibake() {
  const violations = [];
  const mojibakeRe =
    /\u00C3[\u0080-\u00BF]|\u00C2[\u00A0-\u00BF]|\u00E2\u0080[\u0093\u0094\u0098\u0099\u009C\u009D\u00A2\u00A6]|\u00E2\u0082\u00AC|\u00E2\u0086\u0092|\u00E2\u0098\u0085|\u00E2\u0089\u0088/;
  for (const file of walk(SRC)) {
    const content = fs.readFileSync(file, "utf8");
    if (mojibakeRe.test(content)) {
      violations.push({
        file: path.relative(ROOT, file),
        specifier: "UTF-8 mojibake sequence detected (corrupted encoding)",
      });
    }
  }
  return violations;
}

const violations = [
  ...checkLayer("domain", DOMAIN_FORBIDDEN),
  ...checkLayer("application", APPLICATION_FORBIDDEN),
  ...checkNoClientSecrets(),
  ...checkNoMojibake(),
];

if (violations.length > 0) {
  console.error("Hexagonal architecture / security check FAILED:\n");
  for (const v of violations) {
    console.error(`  - ${v.file}: ${v.specifier}`);
  }
  process.exit(1);
}

console.log("arch:check passed — hexagonal boundaries and security invariants clean.");
