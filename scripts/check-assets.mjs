// src/ の画像参照と xrift.json のサムネイルが public/ の実在する PNG を指すか確かめる。
// 参照名の誤りや baseUrl の結合ミスはビルドで失敗せず、模様が出ないだけになるので、ここで検出する。
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
/** baseUrl の直後に余分なスラッシュを足す結合ミス。画像名が実在しても実行時に読めなくなる。 */
const EXTRA_SLASH_AFTER_BASE_URL = /\$\{\s*baseUrl\s*\}\s*\/|baseUrl\s*\+\s*['"]\/['"]/

/** dir 以下の .ts / .tsx を再帰的に集める。 */
function listSourceFiles(dir) {
  const files = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...listSourceFiles(path))
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      files.push(path)
    }
  }
  return files
}

/** PNG 署名と IHDR の幅・高さを確かめる。問題が無ければ null。 */
function checkPng(path) {
  const data = readFileSync(path)
  if (data.length < 24 || !data.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return 'not a PNG file'
  }
  if (data.subarray(12, 16).toString('ascii') !== 'IHDR') {
    return 'IHDR is not the first chunk'
  }
  const width = data.readUInt32BE(16)
  const height = data.readUInt32BE(20)
  if (width < 1 || height < 1) {
    return `invalid size ${width}x${height}`
  }
  return null
}

function collectProblemsFor(name, publicDir, origin) {
  const path = join(publicDir, name)
  if (!existsSync(path)) {
    return [`missing image: ${name} (${origin})`]
  }
  const problem = checkPng(path)
  return problem === null ? [] : [`${name}: ${problem} (${origin})`]
}

/**
 * src/ が参照する画像と xrift.json の thumbnailPath を検査する。
 * 問題が無ければ空配列を返す。
 */
export function findAssetProblems(srcDir, publicDir, xriftJsonPath) {
  const problems = []

  const names = new Set()
  for (const file of listSourceFiles(srcDir)) {
    const text = readFileSync(file, 'utf8')
    if (EXTRA_SLASH_AFTER_BASE_URL.test(text)) {
      problems.push(`extra slash after baseUrl in ${file}`)
    }
    for (const match of text.matchAll(/[A-Za-z0-9_-]+\.png/g)) {
      names.add(match[0])
    }
  }
  for (const name of [...names].sort()) {
    problems.push(...collectProblemsFor(name, publicDir, 'referenced by src/'))
  }

  let xrift
  try {
    xrift = JSON.parse(readFileSync(xriftJsonPath, 'utf8'))
  } catch (error) {
    problems.push(`cannot read xrift.json: ${error.message}`)
    return problems
  }
  const thumbnail = xrift?.world?.thumbnailPath
  if (typeof thumbnail !== 'string' || thumbnail.length === 0) {
    problems.push('xrift.json has no world.thumbnailPath')
  } else {
    problems.push(...collectProblemsFor(thumbnail, publicDir, 'xrift.json thumbnailPath'))
  }

  return problems
}

// 直接実行したときは、このリポジトリの実ツリーを検査する。
if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = fileURLToPath(new URL('..', import.meta.url))
  const problems = findAssetProblems(join(root, 'src'), join(root, 'public'), join(root, 'xrift.json'))
  if (problems.length > 0) {
    for (const problem of problems) console.error(problem)
    console.error(`asset check failed: ${problems.length} problem(s)`)
    process.exit(1)
  }
  console.log('asset check: all image references resolve')
}
