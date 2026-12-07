import { execFileSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf-8'))
const enLocale = JSON.parse(fs.readFileSync(path.join(ROOT, 'locale', 'en.json'), 'utf-8'))
const zhLocale = JSON.parse(fs.readFileSync(path.join(ROOT, 'locale', 'zh.json'), 'utf-8'))
const iconBuf = fs.readFileSync(path.join(ROOT, 'assets', 'icon.svg'))

if (iconBuf.byteLength > 32 * 1024) {
  throw new Error(`assets/icon.svg exceeds 32 KiB market inline limit (${iconBuf.byteLength} bytes)`)
}

const repoUrl = 'https://github.com/crrisugi/dsh-plugin-study'
const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/

function compareSemverDesc(a, b) {
  const ma = SEMVER_RE.exec(a)
  const mb = SEMVER_RE.exec(b)
  if (!ma || !mb) return b.localeCompare(a)
  for (let i = 1; i <= 3; i += 1) {
    const diff = Number(mb[i]) - Number(ma[i])
    if (diff !== 0) return diff
  }
  const preA = ma[4] ?? ''
  const preB = mb[4] ?? ''
  if (!preA && preB) return -1
  if (preA && !preB) return 1
  return preB.localeCompare(preA)
}

function collectVersionEntries() {
  const byVersion = new Map()
  let headCommit = '0'.repeat(40)
  let headTimestamp = Math.floor(Date.now() / 1000)

  try {
    headCommit = execFileSync('git', ['-C', ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf-8' }).trim()
    const ts = execFileSync('git', ['-C', ROOT, 'show', '-s', '--format=%ct', 'HEAD'], {
      encoding: 'utf-8',
    }).trim()
    if (/^\d+$/.test(ts)) headTimestamp = Number(ts)

    const rawTags = execFileSync('git', ['-C', ROOT, 'tag', '-l', 'v*'], { encoding: 'utf-8' })
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)

    for (const tag of rawTags) {
      const tagVer = tag.replace(/^v/i, '')
      if (!SEMVER_RE.test(tagVer)) continue
      try {
        const commit = execFileSync('git', ['-C', ROOT, 'rev-list', '-n', '1', tag], {
          encoding: 'utf-8',
        }).trim()
        const tagTsRaw = execFileSync('git', ['-C', ROOT, 'show', '-s', '--format=%ct', commit], {
          encoding: 'utf-8',
        }).trim()
        const tagPkgRaw = execFileSync('git', ['-C', ROOT, 'show', `${commit}:package.json`], {
          encoding: 'utf-8',
        })
        const tagPkg = JSON.parse(tagPkgRaw)
        const version = typeof tagPkg.version === 'string' && SEMVER_RE.test(tagPkg.version)
          ? tagPkg.version
          : tagVer
        byVersion.set(version, {
          version,
          publishTimestamp: /^\d+$/.test(tagTsRaw) ? Number(tagTsRaw) : headTimestamp,
          source: {
            type: 'git',
            url: repoUrl,
            commit,
          },
          engines: {
            dsh: tagPkg.engines?.dsh ?? pkg.engines?.dsh ?? '*',
          },
        })
      } catch {
        // Ignore malformed historical tag
      }
    }
  } catch {
    // Fallback when run outside a git repository
  }

  // Fallback to current package.json version at HEAD only when no release tags exist (e.g., shallow/tagless clone)
  if (byVersion.size === 0) {
    byVersion.set(pkg.version, {
      version: pkg.version,
      publishTimestamp: headTimestamp,
      source: {
        type: 'git',
        url: repoUrl,
        commit: headCommit,
      },
      engines: {
        dsh: pkg.engines?.dsh ?? '*',
      },
    })
  }

  return [...byVersion.values()].sort((x, y) => compareSemverDesc(x.version, y.version))
}

const versions = collectVersionEntries()

const indexDoc = {
  format: 1,
  title: { en: 'dsh-plugin-study Feed', zh: 'dsh-plugin-study 伴学插件源' },
  description: {
    en: 'Official Format 1 market feed for dsh-plugin-study.',
    zh: 'dsh-plugin-study 官方 Format 1 市场索引源。',
  },
  metadata: {
    categories: {
      education: { title: { en: 'Education & STEM', zh: '理工伴学' } },
    },
  },
  plugins: [
    {
      name: pkg.name,
      title: { en: enLocale.meta.title, zh: zhLocale.meta.title },
      description: { en: enLocale.meta.description, zh: zhLocale.meta.description },
      icon: `data:image/svg+xml;base64,${iconBuf.toString('base64')}`,
      author: pkg.author,
      homepage: pkg.homepage,
      repository: { url: repoUrl },
      metadata: {
        category: 'education',
        keywords: pkg.keywords,
      },
      versions,
    },
  ],
}

process.stdout.write(`${JSON.stringify(indexDoc, null, 2)}\n`)
