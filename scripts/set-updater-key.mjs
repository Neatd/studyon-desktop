// 업데이트 서명용 "공개" 키를 src-tauri/tauri.release.conf.json 에 넣는다.
// 비밀 키(~/.tauri/studyon.key)는 절대 저장소에 넣지 말고 GitHub Secrets 에만 등록한다.
//
// 사용법: node scripts/set-updater-key.mjs [공개키 파일]   (기본 ~/.tauri/studyon.key.pub)
import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pubPath = process.argv[2] ?? join(homedir(), '.tauri', 'studyon.key.pub')
const confPath = join(root, 'src-tauri', 'tauri.release.conf.json')

const pubkey = readFileSync(pubPath, 'utf8').trim()
if (!pubkey || pubkey.includes('PRIVATE')) {
  console.error('공개 키 파일이 아닌 것 같아요. .pub 파일을 지정해 주세요.')
  process.exit(1)
}
const conf = JSON.parse(readFileSync(confPath, 'utf8'))
conf.plugins.updater.pubkey = pubkey
writeFileSync(confPath, JSON.stringify(conf, null, 2) + '\n')
console.log('공개 키를 넣었어요:', confPath)
