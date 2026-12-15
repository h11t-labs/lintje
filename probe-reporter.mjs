import { execSync } from 'node:child_process'
const last = new Map(); let beat = Date.now(); const open = new Set()
const LIMIT = Number(process.env.PROBE_LIMIT ?? 90) * 1000
export default class {
  onTestModuleStart(m) { open.add(m.relativeModuleId); beat = Date.now() }
  onTestModuleEnd(m) { open.delete(m.relativeModuleId); last.delete(m.relativeModuleId); beat = Date.now(); console.log('END', m.relativeModuleId, m.state(), Math.round(m.diagnostic().duration)) 
    for (const t of m.children.allTests('failed')) console.log('  FAIL', t.fullName, t.result().errors?.[0]?.message?.slice(0,300)) }
  onTestCaseReady(t) { last.set(t.module.relativeModuleId, t.fullName); beat = Date.now() }
  onTestCaseResult(t) { beat = Date.now(); if (process.env.PROBE_TIMES) console.log(t.module.relativeModuleId.slice(-18,-16), t.name, Math.round(t.diagnostic()?.duration ?? 0), t.result().state, t.result().errors?.[0]?.message?.slice(0,120) ?? "") }
  onTestRunStart() {
    setInterval(() => {
      if (Date.now() - beat < LIMIT) return
      console.log('HANG after', LIMIT / 1000, 's of silence'); for (const [k, v] of globalThis.__steps ?? []) if (!k.startsWith('- ')) console.log('  step', v)
      for (const [k, v] of [...(globalThis.__steps ?? [])].filter(([k]) => k.startsWith('- ')).slice(-8)) console.log('  park', v)
      for (const m of open) console.log('  ', m, '=>', last.get(m))
      try { console.log(execSync("for p in $(pgrep WPEWebProcess); do echo == $p; for t in /proc/$p/task/*; do echo $(cat $t/comm) $(cut -d' ' -f3,14,15 $t/stat) $(cat $t/wchan); done; done", { encoding: 'utf8', shell: '/bin/bash' })) } catch (e) { console.log(String(e)) }
      try { console.log(execSync('sleep 5; for p in $(pgrep WPEWebProcess); do echo $p $(cut -d" " -f3,14,15 /proc/$p/stat); done', { encoding: 'utf8', shell: '/bin/bash' })) } catch (e) { console.log(String(e)) }
      try { console.log(execSync('ps -eo pid,ppid,stat,pcpu,time,rss,wchan:30,args --sort=-pcpu | cut -c1-220 | head -40', { encoding: 'utf8' })) } catch (e) { console.log(String(e)) }
      if (!process.env.PROBE_HOLD) process.exit(99)
      beat = Infinity
    }, 5000).unref?.()
  }
  onTestRunEnd(m, e, r) { console.log('DONE', r, e.length, e.map((x) => x.message).join('|').slice(0, 400)) }
}
