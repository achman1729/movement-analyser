import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { webkit } from '@playwright/test'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const b64 = readFileSync('playwright/drawn-squat-3s.mp4').toString('base64')
const choose = `const u=Uint8Array.from(atob(B64),c=>c.charCodeAt(0));const l=new DataTransfer();l.items.add(new File([u],'drawn-squat-3s.mp4',{type:'video/mp4'}));const e=document.querySelector('input[type=file]');e.files=l.files;e.dispatchEvent(new Event('change',{bubbles:true}));await new Promise(r=>setTimeout(r,2000));`
const replay = `const wait=ms=>new Promise(r=>setTimeout(r,ms));const v=document.querySelector('video');v.muted=true;const out=[];
const c=document.createElement('canvas');c.width=135;c.height=240;const x=c.getContext('2d',{willReadFrequently:true});
const grab=()=>{x.drawImage(v,0,0,135,240);return x.getImageData(0,0,135,240).data};
const diff=(a,b)=>{let s=0;for(let i=0;i<a.length;i+=4)s+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1]);return s/1000|0};
for(const len of [600,1000,1000,1300,800,1000]){v.currentTime=0;await wait(500);let last=null,go=true;const cb=(n,f)=>{last=f.mediaTime;go&&v.requestVideoFrameCallback(cb)};v.requestVideoFrameCallback(cb);await v.play();await wait(len);const before=v.currentTime;v.pause();const atPause=v.currentTime,lastAt=last;await wait(50);const soon=grab();const lastSoon=last;await wait(500);const shown=grab();go=false;const pageEnd=/Frame (\\d+) of/.exec(document.body.innerText)?.[1];const lastEnd=last,end=v.currentTime;const F=t=>Math.floor(t*30+0.01)+1;
const score=[];const m=F(Math.max(lastEnd,end));for(let f=Math.max(1,m-14);f<=m+4;f++){v.currentTime=(f-0.5)/30;await new Promise(r=>v.addEventListener('seeked',r,{once:true}));await wait(80);const g=grab();score.push([f,diff(soon,g),diff(shown,g)])}
const best=i=>{const m=Math.min(...score.map(q=>q[i]));return [score.filter(q=>q[i]===m).map(q=>q[0]).join('/'),m]};
out.push(JSON.stringify({len,before:F(before),atPause:F(atPause),end:F(end),rvfcAtPause:F(lastAt),rvfc50:F(lastSoon),rvfcEnd:F(lastEnd),pageEnd,pictureSoon:best(1),pictureEnd:best(2)}))}
return out.join('\\n')`
const patch = `const real=window.createImageBitmap.bind(window);window.createImageBitmap=async s=>{if(!(s instanceof HTMLCanvasElement||s instanceof OffscreenCanvas))return real(s);const o=new OffscreenCanvas(s.width,s.height);o.getContext('2d',{willReadFrequently:true}).drawImage(s,0,0);return o.transferToImageBitmap()};`
const analyse = `const wait=ms=>new Promise(r=>setTimeout(r,ms));[...document.querySelectorAll('button')].find(b=>b.textContent==='Analyse').click();for(let i=0;i<100;i++){await wait(1000);if(document.querySelector('table,[role=alert]'))break}const v=document.querySelector('video');const out=[document.body.innerText.slice(document.body.innerText.lastIndexOf('Analyse'))];for(const t of [0.01,0.8,1.51,2.2]){v.currentTime=t;await wait(700);out.push(t+' '+/Frame .*\\n.*/.exec(document.body.innerText)?.[0])}return out.join('\\n')`
const log = (n, v) => console.log('=====', n, '\n' + v)
if (process.argv[2] === 'webkit') {
  const b = await webkit.launch(); const p = await b.newPage(); await p.goto('http://localhost:4180/')
  const run = (s) => p.evaluate(`(async()=>{const B64=${JSON.stringify(b64)};${s}})()`).catch((e) => 'FAILED ' + e)
  await run(choose); log('webkit analyse', await run(analyse)); log('webkit replay', await run(replay)); await b.close(); process.exit()
}
spawn('safaridriver', ['-p', '4444'], { stdio: 'inherit' }); await sleep(3000)
const call = async (m, path, body) => { const r = await fetch('http://localhost:4444' + path, { method: m, body: body && JSON.stringify(body) }); const { value } = await r.json(); return value?.error ? 'FAILED ' + JSON.stringify(value).slice(0, 400) : value }
const s = await call('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } }); const S = '/session/' + s.sessionId
await call('POST', S + '/timeouts', { script: 130000 }); await call('POST', S + '/url', { url: 'http://localhost:4180/' }); await sleep(1500)
const run = (code) => call('POST', S + '/execute/async', { args: [b64], script: `const B64=arguments[0],done=arguments[1];(async()=>{${code}})().then(r=>done(r??''),e=>done('FAILED '+e))` })
await run(choose); log('safari replay', await run(replay));  await call('DELETE', S); process.exit()
