// check-assets.mjs が画像の欠落を検出できることを、一時ディレクトリで確かめる。
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { findAssetProblems } from './check-assets.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

// 検査に必要な PNG 署名と IHDR の幅・高さだけを持つ最小の PNG。
function writeMinimalPng(path, width = 2, height = 2) {
  const ihdr = Buffer.alloc(25)
  ihdr.writeUInt32BE(13, 0)
  ihdr.write('IHDR', 4, 'ascii')
  ihdr.writeUInt32BE(width, 8)
  ihdr.writeUInt32BE(height, 12)
  writeFileSync(path, Buffer.concat([PNG_SIGNATURE, ihdr]))
}

// 一時ディレクトリに src/ と public/ と xrift.json を作り、検査の対象を渡す。
function withProject(run) {
  const dir = mkdtempSync(join(tmpdir(), 'check-assets-'))
  try {
    const src = join(dir, 'src')
    const pub = join(dir, 'public')
    mkdirSync(src)
    mkdirSync(pub)
    const xrift = join(dir, 'xrift.json')
    run({ src, pub, xrift })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

test('src が参照する画像が public に無ければ検出する', () => {
  withProject(({ src, pub, xrift }) => {
    writeFileSync(join(src, 'a.tsx'), 'const url = `${baseUrl}missing.png`;\n')
    writeMinimalPng(join(pub, 'thumbnail.png'))
    writeFileSync(xrift, JSON.stringify({ world: { thumbnailPath: 'thumbnail.png' } }))

    const problems = findAssetProblems(src, pub, xrift)
    assert.equal(problems.length, 1, problems.join('\n'))
    assert.match(problems[0], /missing\.png/)
  })
})

test('xrift.json の thumbnailPath の画像が無ければ検出する', () => {
  withProject(({ src, pub, xrift }) => {
    writeFileSync(join(src, 'a.tsx'), 'const url = `${baseUrl}existing.png`;\n')
    writeMinimalPng(join(pub, 'existing.png'))
    writeFileSync(xrift, JSON.stringify({ world: { thumbnailPath: 'missing-thumb.png' } }))

    const problems = findAssetProblems(src, pub, xrift)
    assert.equal(problems.length, 1, problems.join('\n'))
    assert.match(problems[0], /missing-thumb\.png/)
  })
})

test('baseUrl の直後の余分なスラッシュを検出する', () => {
  withProject(({ src, pub, xrift }) => {
    writeFileSync(join(src, 'a.tsx'), 'const url = `${baseUrl}/existing.png`;\n')
    writeMinimalPng(join(pub, 'existing.png'))
    writeFileSync(xrift, JSON.stringify({ world: { thumbnailPath: 'existing.png' } }))

    const problems = findAssetProblems(src, pub, xrift)
    assert.ok(
      problems.some((problem) => /extra slash after baseUrl/.test(problem)),
      problems.join('\n'),
    )
  })
})

test('実ツリーの画像参照が public の PNG にすべて解決する', () => {
  const problems = findAssetProblems(join(root, 'src'), join(root, 'public'), join(root, 'xrift.json'))
  assert.deepEqual(problems, [])
})
